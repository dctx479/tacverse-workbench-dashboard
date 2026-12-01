"""Read MCAP footer, summary and indexed metadata via bounded HTTP ranges.

Never scan messages or accept a server that ignores Range. Based on the
TacCap modelscope_mcap_metadata.py reader; requires only mcap, not the hub SDK.
"""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import io
import json
import re
import struct
import time
from http.client import IncompleteRead
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

from mcap.records import Channel, Metadata, MetadataIndex, Statistics, SummaryOffset
from mcap.stream_reader import StreamReader

MAGIC = b'\x89MCAP0\r\n'
MAX_SECTION = 16 * 1024 * 1024
MAX_FILE_METADATA = 64 * 1024 * 1024


def read_range(url, size, start, end, token=None, modelscope=False, opener=urlopen):
    for attempt in range(3):
        try:
            return _read_range(url, size, start, end, token, modelscope, opener)
        except (OSError, TimeoutError, IncompleteRead) as error:
            if isinstance(error, HTTPError):
                error.close()
                if error.code not in (408, 429, 500, 502, 503, 504):
                    raise
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def _read_range(url, size, start, end, token, modelscope, opener):
    if not 0 <= start <= end < size or end - start + 1 > MAX_SECTION:
        raise ValueError('Invalid or oversized MCAP metadata range')
    headers = {'User-Agent': 'TacVerse-Workbench/1.0', 'Accept-Encoding': 'identity',
               'Range': f'bytes={start}-{end}'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
        if modelscope:
            headers.update({'Token': token, 'Cookie': 'm_session_id=' + quote(token)})
    with opener(Request(url, headers=headers), timeout=30) as response:
        if response.status != 206:
            raise ValueError('MCAP server ignored Range; full download refused')
        if response.headers.get('Content-Range') != f'bytes {start}-{end}/{size}':
            raise ValueError('Invalid MCAP Content-Range')
        if response.headers.get('Content-Encoding', 'identity') != 'identity':
            raise ValueError('Encoded MCAP range refused')
        expected = end - start + 1
        if response.headers.get('Content-Length') not in (None, str(expected)):
            raise ValueError('Invalid MCAP Content-Length')
        data = response.read(expected + 1)
        if len(data) != expected:
            raise ValueError('Incomplete or oversized MCAP range response')
        return data


def records(data, allowed):
    """Validate framing/opcodes before parsing; never decompress a Chunk."""
    offset = 0
    while offset < len(data):
        if offset + 9 > len(data):
            raise ValueError('Truncated MCAP record')
        opcode, length = struct.unpack_from('<BQ', data, offset)
        if opcode not in allowed or length > MAX_SECTION or offset + 9 + length > len(data):
            raise ValueError('Unexpected MCAP metadata record')
        chunk = data[offset:offset + 9 + length]
        yield next(StreamReader(io.BytesIO(chunk), skip_magic=True,
                                emit_chunks=True, record_size_limit=MAX_SECTION).records)
        offset += 9 + length


def extract(file, range_reader):
    size = file['size']
    if not isinstance(size, int) or isinstance(size, bool) or size < 45:
        raise ValueError('Invalid MCAP file size')
    downloaded = requests = 0

    def read(start, end):
        nonlocal downloaded, requests
        if not 0 <= start <= end < size or end - start + 1 > MAX_SECTION:
            raise ValueError('Invalid or oversized MCAP metadata range')
        if downloaded + end - start + 1 > MAX_FILE_METADATA or requests >= 128:
            raise ValueError('MCAP metadata budget exceeded')
        data = range_reader(start, end)
        if len(data) != end - start + 1:
            raise ValueError('Incomplete MCAP metadata range')
        downloaded += len(data)
        requests += 1
        return data

    footer = read(size - 37, size - 1)
    if footer[-8:] != MAGIC:
        raise ValueError('Invalid MCAP footer magic')
    opcode, length, summary_start, summary_offset_start, _ = struct.unpack('<BQQQI', footer[:29])
    if opcode != 2 or length != 20 or not 8 <= summary_start < size - 37:
        raise ValueError('No valid MCAP summary; message scan refused')
    if summary_offset_start and not summary_start <= summary_offset_start < size - 37:
        raise ValueError('Invalid MCAP summary offset')
    indexes, channels, stats = [], [], None
    if summary_offset_start:
        offsets = list(records(read(summary_offset_start, size - 38), {14}))
        needed, seen = [], set()
        for offset in offsets:
            end = offset.group_start + offset.group_length - 1
            if not isinstance(offset, SummaryOffset) or not summary_start <= offset.group_start <= summary_offset_start or end >= summary_offset_start or offset.group_opcode in seen:
                raise ValueError('Invalid MCAP summary group')
            seen.add(offset.group_opcode)
            if offset.group_length and offset.group_opcode in (11, 13):
                needed.extend(records(read(offset.group_start, end), {offset.group_opcode}))
    else:
        needed = records(read(summary_start, size - 38), {3, 4, 8, 10, 11, 13, 14})
    for record in needed:
        if isinstance(record, MetadataIndex):
            indexes.append(record)
        elif isinstance(record, Channel):
            channels.append({'id': record.id, 'topic': record.topic})
        elif isinstance(record, Statistics):
            if stats is not None:
                raise ValueError('Duplicate MCAP statistics')
            stats = record
    if stats is None or (stats.metadata_count and not indexes):
        raise ValueError('MCAP statistics or metadata indexes missing')
    metadata, spans, sections = {}, [], []
    for index in sorted(indexes, key=lambda index: index.offset):
        end = index.offset + index.length - 1
        if index.name in metadata or not 8 <= index.offset <= end < summary_start:
            raise ValueError('Invalid MCAP metadata index')
        if any(index.offset <= previous_end and end >= start for start, previous_end in spans):
            raise ValueError('Overlapping MCAP metadata indexes')
        spans.append((index.offset, end))
        if sections and sections[-1][1] + 1 == index.offset and end - sections[-1][0] + 1 <= MAX_SECTION:
            sections[-1][1] = end
            sections[-1][2].append(index)
        else:
            sections.append([index.offset, end, [index]])
    for start, end, group in sections:
        parsed = list(records(read(start, end), {12}))
        if len(parsed) != len(group):
            raise ValueError('MCAP metadata index length mismatch')
        for record, index in zip(parsed, group):
            if not isinstance(record, Metadata) or record.name != index.name or record.name in metadata:
                raise ValueError('MCAP metadata index name mismatch')
            metadata[record.name] = record.metadata
    episode = metadata.get('xhe.episode', {})
    duration_ns = episode.get('duration_ns')
    if duration_ns is not None:
        if not re.fullmatch(r'\d+', str(duration_ns)):
            raise ValueError('Invalid xhe.episode.duration_ns')
        duration_ns = int(duration_ns)
        basis = 'xhe.episode.duration_ns'
    else:
        if stats.message_count == 0 or stats.message_end_time < stats.message_start_time:
            raise ValueError('MCAP recording duration unavailable')
        duration_ns = stats.message_end_time - stats.message_start_time
        basis = 'mcap.statistics.message_time_span'
    evidence = {'path': file['path'], 'revision': file['revision'], 'size_bytes': size,
                'source_sha256': file.get('sha256', ''),
                'episode_id': episode.get('episode_id') or file['path'].rsplit('/', 1)[-1],
                'duration_ns': duration_ns, 'duration_basis': basis,
                'message_count': stats.message_count, 'channel_count': stats.channel_count,
                'range_body_bytes': downloaded, 'range_requests': requests,
                'profile': metadata.get('xhe.schema', {}).get('profile', ''),
                'metadata_sha256': hashlib.sha256(json.dumps(metadata, sort_keys=True,
                    ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()}
    return evidence


def list_modelscope_files(directory, token, fetch, repo='XenseRobotics/TacVerse-Raw'):
    pending, visited, files = [(directory, 'master', 0)], set(), {}
    while pending:
        root, revision, depth = pending.pop()
        if root in visited or depth > 8 or len(visited) >= 1000:
            raise ValueError('Invalid or oversized MCAP directory tree')
        visited.add(root)
        for page in range(1, 101):
            url = 'https://modelscope.cn/api/v1/datasets/' + quote(repo, safe='/') + '/repo/tree?' + urlencode(
                {'Revision': revision, 'Root': root, 'PageNumber': page, 'PageSize': 100})
            payload = fetch(url, token, True)
            entries = payload.get('Data', {}).get('Files')
            if payload.get('Code') != 200 or not isinstance(entries, list):
                raise ValueError('Invalid MCAP directory listing')
            for entry in entries:
                path = entry.get('Path', '')
                if not path.startswith(root + '/') or '..' in path.split('/'):
                    raise ValueError('MCAP listing outside dataset directory')
                pinned = entry.get('Revision') or revision
                if entry.get('Type', '').lower() in ('tree', 'dir', 'directory'):
                    pending.append((path, pinned, depth + 1))
                elif path.lower().endswith('.mcap'):
                    sha = entry.get('Sha256', '')
                    if not re.fullmatch(r'[0-9a-f]{40,64}', pinned) and not re.fullmatch(r'[0-9a-f]{64}', sha):
                        raise ValueError('MCAP revision and content identity unavailable')
                    size = entry.get('Size')
                    if not isinstance(size, int) or isinstance(size, bool) or size < 45:
                        raise ValueError('Invalid MCAP listing size')
                    files[path] = {'path': path, 'revision': pinned, 'size': size, 'sha256': sha}
            if len(entries) < 100:
                break
        else:
            raise ValueError('MCAP directory pagination limit exceeded')
    return sorted(files.values(), key=lambda file: file['path'])


def refresh_modelscope_mcap(directory, token, fetch, now, range_fetch=read_range, previous=None, repo='XenseRobotics/TacVerse-Raw'):
    files = list_modelscope_files(directory, token, fetch, repo)
    if not files:
        raise FileNotFoundError('No MCAP files; missing LeRobot metadata')
    episodes, failures, episode_ids = [], [], set()
    cached = {file['path']: file for file in (previous or {}).get('files', [])}
    # A repository migration can change path/revision while preserving the
    # platform's content SHA-256. Reuse only evidence for exactly those bytes.
    by_content = {(file['source_sha256'],file['size_bytes']):file for file in (previous or {}).get('files',[]) if file.get('source_sha256')}
    def read_file(file):
        url = 'https://modelscope.cn/api/v1/datasets/' + quote(repo, safe='/') + '/repo?' + urlencode(
            {'Revision': file['revision'], 'FilePath': file['path']})
        try:
            old = cached.get(file['path'])
            pinned = bool(re.fullmatch(r'[0-9a-f]{40,64}', file['revision']))
            if old and old['revision'] == file['revision'] and old['size_bytes'] == file['size'] and (pinned or old.get('source_sha256') == file.get('sha256')):
                return old, None
            migrated = by_content.get((file.get('sha256'),file['size']))
            if migrated:
                return {**migrated,'path':file['path'],'revision':file['revision'],'source_sha256':file['sha256']},None
            evidence = extract(file, lambda start, end: range_fetch(url, file['size'], start, end, token, True))
            return {**evidence, 'measured_at': now}, None
        except Exception as error:
            # Never persist URLs/headers/error text that may contain credentials.
            return None, {'path': file['path'], 'error': type(error).__name__}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for evidence, failure in pool.map(read_file, files):
            if failure:
                failures.append(failure)
            elif evidence['episode_id'] in episode_ids:
                failures.append({'path': evidence['path'], 'error': 'DuplicateEpisodeId'})
            else:
                episode_ids.add(evidence['episode_id'])
                episodes.append(evidence)
    # Some MS LFS entries omit a commit revision. Match the reference's master
    # fallback, but verify the entire listing/content hashes again before use.
    if any(not re.fullmatch(r'[0-9a-f]{40,64}', file['revision']) for file in files):
        if list_modelscope_files(directory, token, fetch, repo) != files:
            raise ValueError('MCAP directory changed during metadata refresh; retry')
    seconds = sum(episode['duration_ns'] for episode in episodes) / 1e9
    result = {'data_format': 'mcap', 'layout': 'mcap', 'status': 'valid' if not failures else 'unknown',
              'episodes': len(files), 'total_frames': None,
              'size_bytes': sum(file['size'] for file in files),
              'mcap': {'files': episodes, 'failed_files': failures,
                       'known_seconds': seconds if episodes else None,
                       'message_count': sum(episode['message_count'] for episode in episodes) if not failures else None,
                       'range_body_bytes': sum(episode['range_body_bytes'] for episode in episodes),
                       'range_requests': sum(episode['range_requests'] for episode in episodes)},
              'metadata': {'catalog_refreshed_at': now, 'metadata_state': 'partial' if failures else 'ok',
                           'last_refresh_status': 'partial' if failures else 'ok',
                           'stats_basis': 'mcap_indexed_recording_duration'}}
    if not failures:
        result['duration'] = {'total_seconds': seconds, 'total_hours': seconds / 3600}
    result['metadata']['info_sha256'] = hashlib.sha256(json.dumps(result['mcap'], sort_keys=True,
        separators=(',', ':')).encode()).hexdigest()
    return result
