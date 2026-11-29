"""Serve a static export with the same repository subpath as GitHub Pages."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

class PagesHandler(SimpleHTTPRequestHandler):
    base_path=''
    def send_header(self,keyword,value):
        if keyword.lower()=='location' and self.base_path and value.startswith('/') and not value.startswith(self.base_path+'/'):
            value=self.base_path+value
        super().send_header(keyword,value)
    def strip_base(self):
        path=urlsplit(self.path).path
        if self.base_path and not (path==self.base_path or path.startswith(self.base_path+'/')):
            self.send_error(404);return False
        if self.base_path:self.path=self.path[len(self.base_path):] or '/'
        return True
    def do_GET(self):
        if self.strip_base(): super().do_GET()
    def do_HEAD(self):
        if self.strip_base(): super().do_HEAD()
    def log_message(self,format,*args): pass

parser=argparse.ArgumentParser()
parser.add_argument('--directory',type=Path,default=Path('out'))
parser.add_argument('--port',type=int,default=4173)
parser.add_argument('--host',default='127.0.0.1',help='Use 0.0.0.0 to allow LAN access')
parser.add_argument('--base-path',default='')
args=parser.parse_args()
PagesHandler.base_path=args.base_path.rstrip('/')
print(f'Static preview: http://localhost:{args.port}{PagesHandler.base_path}/',flush=True)
print(f'Listening on {args.host}:{args.port}',flush=True)
ThreadingHTTPServer((args.host,args.port),partial(PagesHandler,directory=str(args.directory.resolve()))).serve_forever()
