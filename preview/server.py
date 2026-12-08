#!/usr/bin/env python3
"""Local review surface for native WXML/WXSS and actual page/service JavaScript.
This is a review adapter, not a replacement for WeChat developer tools.
"""
import argparse,json,mimetypes
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
ROOT=Path(__file__).resolve().parents[1]
MINI=ROOT/'miniprogram'
class Handler(SimpleHTTPRequestHandler):
 def do_GET(self):
  path=self.path.split('?',1)[0]
  if path=='/api/bootstrap':
   files={str(p.relative_to(MINI)):p.read_text() for p in MINI.rglob('*') if p.suffix in ['.js','.json','.wxml','.wxss']}
   body=json.dumps(files,ensure_ascii=False).encode()
   self.send_response(200);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body);return
  from urllib.parse import unquote
  relative='preview/index.html' if path=='/' else ('miniprogram'+unquote(path) if path.startswith('/assets/') else unquote(path).lstrip('/'))
  file=(ROOT/relative).resolve()
  if ROOT not in file.parents or not file.is_file():self.send_error(404);return
  if not (file.is_relative_to(ROOT/'preview') or file.is_relative_to(MINI/'assets')):self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',mimetypes.guess_type(file.name)[0] or 'application/octet-stream');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(file.read_bytes())
 def log_message(self,*args):pass
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8789);args=parser.parse_args()
 print('Citywalk UI review: http://127.0.0.1:'+str(args.port),flush=True)
 ThreadingHTTPServer(('127.0.0.1',args.port),Handler).serve_forever()
