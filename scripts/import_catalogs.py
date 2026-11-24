"""Normalize offline viewer catalogs without network requests or credentials.

Folder rows are containers and are deliberately omitted from this repository
inventory. Their child metadata is not added to the same total: the source can
contain published copies of those children as separate dataset repositories.
Missing values remain unknown instead of becoming zero.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
from urllib.parse import quote, urlencode

VIEWER_STATE = Path(r'\\wsl.localhost\Ubuntu-24.04\home\ubuntu\.cache\huggingface\lerobot\.xense-viewer')


def number(value):
    """Accept JSON numbers only; booleans, negatives and nonfinite values fail."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if value < 0 or not math.isfinite(value):
        return None
    return value


def text(value):
    return value.strip() if isinstance(value, str) else ''


def normalize_entry(entry, platform, source_file, row, refreshed_at):
    repo_id = text(entry.get('repoId'))
    if not repo_id or repo_id.count('/') != 1:
        raise ValueError(f'{source_file}:{row}: expected owner/repository identity')
    metadata_state = text(entry.get('metadataState')) or 'unknown'
    episodes = number(entry.get('totalEpisodes'))
    frames = number(entry.get('totalFrames'))
    hours = number(entry.get('durationHours'))
    size = number(entry.get('storageBytes'))
    cache_metadata = {
        'created_at': text(entry.get('createdAt')),
        'last_modified': text(entry.get('lastModified')) or refreshed_at,
        'catalog_refreshed_at': refreshed_at,
        'metadata_state': metadata_state,
    }
    uploader = text(entry.get('uploader'))
    if uploader:
        cache_metadata['uploader'] = uploader
    if metadata_state in ('error', 'partial'):
        cache_metadata['metadata_error'] = text(entry.get('metadataError'))
    if platform == 'huggingface':
        hub = 'https://huggingface.co/datasets/' + quote(repo_id, safe='/')
    elif platform == 'modelscope':
        hub_repo = text(entry.get('hubRepoId')) or repo_id
        hub = 'https://modelscope.cn/datasets/' + quote(hub_repo, safe='/')
        hub_path = text(entry.get('hubPath'))
        if hub_path:
            hub += '/files?' + urlencode({'path': hub_path})
        cache_metadata['hub_repo_id'] = hub_repo
        cache_metadata['hub_path'] = hub_path
    else:
        raise ValueError(f'Unsupported catalog platform: {platform}')
    identifier = platform + '-' + hashlib.sha256(repo_id.encode('utf-8')).hexdigest()[:16]
    result = {
        'id': identifier, 'repo_id': repo_id,
        'name': text(entry.get('name')) or repo_id.rsplit('/', 1)[-1],
        'platform': platform, 'layout': text(entry.get('layout')) or 'dataset',
        'status': 'valid' if metadata_state == 'ok' else 'error' if metadata_state == 'error' else 'unknown',
        'episodes': episodes, 'size_bytes': size,
        'tags': {'scene': [], 'capability': [], 'object': [], 'custom': []},
        'related_tasks': [], 'metadata': cache_metadata, 'urls': {'hub': hub},
        'provenance': [{'file': source_file, 'sheet': 'datasets', 'row': row,
                        'refreshed_at': refreshed_at, 'repo_id': repo_id}],
    }
    if frames is not None:
        result['total_frames'] = frames
    if hours is not None:
        result['duration'] = {'total_hours': hours, 'total_seconds': hours * 3600}
    if size is not None:
        result['size_gb'] = size / (1024 ** 3)
    fps = number(entry.get('fps'))
    if fps is not None and fps > 0:
        result['config'] = {'robot': text(entry.get('robotType')), 'fps': fps, 'cameras': []}
    return result


def import_catalogs(hf_path, ms_path):
    datasets = []
    seen = set()
    sources = []
    excluded_folders = []
    warnings = []
    for path, platform in [(Path(hf_path), 'huggingface'), (Path(ms_path), 'modelscope')]:
        raw = path.read_bytes()
        document = json.loads(raw.decode('utf-8'))
        if not isinstance(document.get('datasets'), list):
            raise ValueError(f'{path}: catalog has no datasets array')
        refreshed_at = text(document.get('refreshedAt'))
        if not refreshed_at:
            raise ValueError(f'{path}: source cache has no refreshedAt timestamp')
        source_file = ('hf-catalog/' if platform == 'huggingface' else 'modelscope-catalog/') + path.name
        included = 0
        for index, entry in enumerate(document['datasets'], 1):
            if entry.get('layout') == 'folder':
                excluded_folders.append({'repo_id': entry.get('repoId'), 'platform': platform,
                                         'child_count': len(entry.get('children') or []),
                                         'reason': '文件夹容器及子集未计入仓库统计，避免与独立发布仓库重复汇总。'})
                continue
            result = normalize_entry(entry, platform, source_file, index, refreshed_at)
            if result['id'] in seen:
                raise ValueError(f'Duplicate repository in source catalog: {result["repo_id"]}')
            seen.add(result['id'])
            datasets.append(result)
            included += 1
        sources.append({'file': source_file, 'sha256': hashlib.sha256(raw).hexdigest(),
                        'platform': platform, 'refreshed_at': refreshed_at,
                        'source_records': len(document['datasets']), 'included_repositories': included,
                        'failure_count': len(document.get('failures') or [])})
        if document.get('failures'):
            warnings.append(f'{platform} 原统计缓存包含 {len(document["failures"])} 项失败；保留未知/错误状态。')
    return {'schema_version': 1, 'datasets': datasets,
            'metadata': {'generated_at': datetime.now(timezone.utc).isoformat(),
                         'sources': sources, 'excluded_folders': excluded_folders,
                         'warnings': warnings + ['HF/MS 使用各自缓存快照，跨平台数据可能为镜像，时长应分别展示。']}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--hf', type=Path, default=VIEWER_STATE / 'hf-catalog/TacVerse.json')
    parser.add_argument('--ms', type=Path, default=VIEWER_STATE / 'modelscope-catalog/TacVerse.json')
    parser.add_argument('--output', type=Path, default=Path('data/catalogs/viewer.json'))
    args = parser.parse_args()
    result = import_catalogs(args.hf, args.ms)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    temporary = args.output.with_suffix('.tmp')
    temporary.write_text(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False), encoding='utf-8')
    temporary.replace(args.output)
    for platform in ('huggingface', 'modelscope'):
        entries = [d for d in result['datasets'] if d['platform'] == platform]
        print(json.dumps({'platform': platform, 'repositories': len(entries),
                          'known_hours': round(sum(d.get('duration', {}).get('total_hours', 0) for d in entries), 6),
                          'missing_duration': sum('duration' not in d for d in entries),
                          'missing_size': sum(d['size_bytes'] is None for d in entries)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
