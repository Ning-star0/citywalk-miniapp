"""轻量Citywalk API：目录更新、匿名设备授权与私有照片。"""
import argparse
import hashlib
import io
import json
import os
import re
import secrets
import sqlite3
import threading
import time
import warnings
from collections import defaultdict, deque
from datetime import datetime, timezone
from email import policy
from email.parser import BytesParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

if __package__:
    from . import guide_agent, wechat_auth
else:
    import guide_agent, wechat_auth

from PIL import Image, ImageOps, UnidentifiedImageError

PREFIX = '/citywalk/api/v1'
PHOTO_ID = re.compile(r'^photo_[0-9a-f]{32}$')
MAX_FILE = 5 * 1024 * 1024
MAX_BODY = MAX_FILE + 256 * 1024
Image.MAX_IMAGE_PIXELS = 16_000_000


class Problem(Exception):
    def __init__(self, status, code, message):
        self.status, self.code, self.message = status, code, message


class Store:
    def __init__(self, root, catalog, global_quota=256*1024*1024, owner_quota=32*1024*1024):
        self.root, self.catalog_path = Path(root), Path(catalog)
        self.photos = self.root / 'photos'
        self.photos.mkdir(parents=True, exist_ok=True)
        os.chmod(self.root, 0o700)
        os.chmod(self.photos, 0o700)
        self.db = self.root / 'citywalk.sqlite3'
        self.global_quota, self.owner_quota = global_quota, owner_quota
        self.guide_slots = threading.BoundedSemaphore(2)
        self.upload_slots = threading.BoundedSemaphore(1)
        self.rate_lock = threading.Lock()
        self.rates = defaultdict(deque)
        with self.connect() as con:
            con.executescript('''
            CREATE TABLE IF NOT EXISTS devices (owner TEXT PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, owner TEXT NOT NULL, route_id TEXT NOT NULL,
              point_id TEXT NOT NULL, size INTEGER NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL,
              created_at TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS wx_sessions(token_hash TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL);
            CREATE INDEX IF NOT EXISTS wx_sessions_expiry ON wx_sessions(expires);
            CREATE TABLE IF NOT EXISTS guide_usage(day TEXT NOT NULL, bucket TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(day,bucket));
            CREATE INDEX IF NOT EXISTS photos_owner ON photos(owner);
            ''')
        os.chmod(self.db, 0o600)

    def connect(self):
        con = sqlite3.connect(self.db, timeout=10)
        con.row_factory = sqlite3.Row
        return con

    def rate(self, key, limit):
        now = time.monotonic()
        with self.rate_lock:
            # IP桶按窗口清理，避免匿名请求不断制造常驻内存。
            for old in list(self.rates):
                while self.rates[old] and self.rates[old][0] < now-60:
                    self.rates[old].popleft()
                if not self.rates[old]:
                    del self.rates[old]
            q = self.rates[key]
            if len(q) >= limit:
                raise Problem(429, 'RATE_LIMITED', '请求较频繁，请稍后重试')
            q.append(now)

    def spend_guide_turn(self, owner):
        # Persist UTC-day quotas across restarts. Store counters, never prompts.
        day = self.now()[:10]
        with self.connect() as con:
            con.execute('BEGIN IMMEDIATE')
            con.execute('DELETE FROM guide_usage WHERE day < ?', (day,))
            for bucket,limit in [('all',120),(owner,16)]:
                row = con.execute('SELECT n FROM guide_usage WHERE day=? AND bucket=?',(day,bucket)).fetchone()
                if row and row['n'] >= limit:
                    raise Problem(429,'AGENT_LIMIT','今日在线推荐次数已用完')
                con.execute('INSERT INTO guide_usage VALUES(?,?,1) ON CONFLICT(day,bucket) DO UPDATE SET n=n+1',(day,bucket))

    def catalog(self):
        try:
            raw = self.catalog_path.read_bytes()
            if len(raw) > 2*1024*1024:
                raise ValueError('too large')
            data = json.loads(raw)
            if (data.get('schemaVersion') != 1 or data.get('city') != '贵阳' or
                not isinstance(data.get('points'), list) or not data['points'] or
                not isinstance(data.get('routes'), list) or not data['routes'] or
                any(not isinstance(r,dict) or not isinstance(r.get('id'),str) or not isinstance(r.get('stops'),list) or
                    any(not isinstance(s,dict) or not isinstance(s.get('pointId'),str) for s in r['stops'])
                    for r in data['routes'])):
                raise ValueError('invalid')
            return raw, data, '"'+hashlib.sha256(raw).hexdigest()+'"'
        except (OSError, ValueError, TypeError, AttributeError):
            raise Problem(503, 'CATALOG_UNAVAILABLE', '路线数据暂不可用')

    def session(self):
        owner, token = secrets.token_hex(16), secrets.token_urlsafe(32)
        with self.connect() as con:
            con.execute('INSERT INTO devices VALUES (?,?,?)', (owner, self.digest(token), self.now()))
        return {'token': token}

    @staticmethod
    def digest(token):
        return hashlib.sha256(token.encode()).hexdigest()

    @staticmethod
    def now():
        return datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')

    def owner(self, authorization):
        if not authorization.startswith('Bearer ') or len(authorization) > 200:
            raise Problem(401, 'AUTH_REQUIRED', '照片服务授权无效')
        with self.connect() as con:
            row = con.execute('SELECT owner FROM devices WHERE token_hash=?', (self.digest(authorization[7:]),)).fetchone()
        if not row:
            raise Problem(401, 'AUTH_REQUIRED', '照片服务授权无效')
        return row['owner']

    def encode_image(self, body):
        if not body or len(body) > MAX_FILE:
            raise Problem(413, 'FILE_TOO_LARGE', '照片不能超过5MB')
        try:
            with warnings.catch_warnings():
                warnings.simplefilter('error', Image.DecompressionBombWarning)
                with Image.open(io.BytesIO(body)) as probe:
                    if probe.format not in ('JPEG', 'PNG'):
                        raise Problem(415, 'INVALID_IMAGE', '仅支持JPEG或PNG照片')
                    probe.verify()
                with Image.open(io.BytesIO(body)) as opened:
                    if opened.width*opened.height > Image.MAX_IMAGE_PIXELS:
                        raise Problem(413, 'IMAGE_TOO_LARGE', '照片像素过大，请压缩后重试')
                    image = ImageOps.exif_transpose(opened).convert('RGB')
                    image.thumbnail((2400, 2400))
                    result = io.BytesIO()
                    image.save(result, format='JPEG', quality=85, optimize=True)
                    return result.getvalue(), image.width, image.height
        except Problem:
            raise
        except (UnidentifiedImageError, OSError, ValueError, SyntaxError, Image.DecompressionBombError, Image.DecompressionBombWarning):
            raise Problem(415, 'INVALID_IMAGE', '照片文件无效或像素过大')

    def save(self, owner, route_id, point_id, original):
        _, data, _ = self.catalog()
        route = next((r for r in data['routes'] if r['id'] == route_id), None)
        if not route or not any(s['pointId'] == point_id for s in route['stops']):
            raise Problem(400, 'INVALID_POINT', '照片点位不属于这条路线')
        encoded, width, height = self.encode_image(original)
        pid, created = 'photo_'+secrets.token_hex(16), self.now()
        file = self.photos / (pid+'.jpg')
        try:
            with self.connect() as con:
                con.execute('BEGIN IMMEDIATE')
                total = con.execute('SELECT COALESCE(SUM(size),0) FROM photos').fetchone()[0]
                used = con.execute('SELECT COALESCE(SUM(size),0) FROM photos WHERE owner=?', (owner,)).fetchone()[0]
                if total+len(encoded) > self.global_quota or used+len(encoded) > self.owner_quota:
                    raise Problem(507, 'STORAGE_LIMIT', '照片空间已满，请先删除部分照片')
                with file.open('xb') as handle:
                    os.chmod(file, 0o600)
                    handle.write(encoded)
                con.execute('INSERT INTO photos VALUES (?,?,?,?,?,?,?,?)',
                    (pid, owner, route_id, point_id, len(encoded), width, height, created))
        except Exception:
            file.unlink(missing_ok=True)
            raise
        return {'photoId': pid, 'mimeType': 'image/jpeg', 'width': width, 'height': height, 'createdAt': created}

    def photo(self, owner, pid):
        if not PHOTO_ID.fullmatch(pid):
            raise Problem(404, 'NOT_FOUND', '照片不存在')
        with self.connect() as con:
            row = con.execute('SELECT * FROM photos WHERE id=? AND owner=?', (pid, owner)).fetchone()
        if not row:
            raise Problem(404, 'NOT_FOUND', '照片不存在')
        return row, self.photos / (pid+'.jpg')

    def delete(self, owner, pid):
        _, file = self.photo(owner, pid)
        file.unlink(missing_ok=True)
        with self.connect() as con:
            con.execute('DELETE FROM photos WHERE id=? AND owner=?', (pid, owner))


class ApiServer(ThreadingHTTPServer):
    daemon_threads = True
    def __init__(self, address, store):
        self.store = store
        super().__init__(address, Handler)


class Handler(BaseHTTPRequestHandler):
    server_version = 'Citywalk/1'
    def setup(self):
        super().setup()
        self.connection.settimeout(20)

    def log_message(self, fmt, *args):
        # 不记录授权头、正文或查询字符串。
        print(self.command, urlsplit(self.path).path, args[1] if len(args)>1 else '', flush=True)

    def send(self, status, body=b'', mime='application/json; charset=utf-8', extra=None):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cache-Control', 'no-store')
        for key, value in (extra or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def result(self, status, data=None, code='OK', message=''):
        self.send(status, json.dumps({'ok':status<400, 'code':code, 'message':message, 'data':data}, ensure_ascii=False).encode())

    def read(self, limit):
        try:
            size = int(self.headers.get('Content-Length', '-1'))
        except ValueError:
            size = -1
        if size < 0 or self.headers.get('Transfer-Encoding'):
            raise Problem(411, 'LENGTH_REQUIRED', '缺少有效文件长度')
        if size > limit:
            self.close_connection = True
            raise Problem(413, 'FILE_TOO_LARGE', '上传文件过大')
        body = self.rfile.read(size)
        if len(body) != size:
            raise Problem(400, 'INVALID_BODY', '请求内容不完整')
        return body

    def multipart(self):
        mime = self.headers.get('Content-Type', '')
        if '\r' in mime or '\n' in mime or not mime.lower().startswith('multipart/form-data;'):
            raise Problem(415, 'INVALID_BODY', '需要multipart照片请求')
        msg = BytesParser(policy=policy.default).parsebytes(('Content-Type: '+mime+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+self.read(MAX_BODY))
        if not msg.is_multipart():
            raise Problem(400, 'INVALID_BODY', '照片请求格式不正确')
        parts = list(msg.iter_parts())
        if len(parts) != 3:
            raise Problem(400, 'INVALID_BODY', '需要一张照片和路线、点位编号')
        values = {}
        for part in parts:
            name = part.get_param('name', header='content-disposition')
            if name not in ('file','routeId','pointId') or name in values:
                raise Problem(400, 'INVALID_BODY', '照片字段重复或不支持')
            raw = part.get_payload(decode=True) or b''
            if name != 'file' and len(raw)>100:
                raise Problem(400, 'INVALID_BODY', '路线或点位编号无效')
            values[name] = raw if name == 'file' else raw.decode('utf-8')
        if set(values) != {'file','routeId','pointId'}:
            raise Problem(400, 'INVALID_BODY', '照片字段不完整')
        return values

    def dispatch(self):
        store, path = self.server.store, urlsplit(self.path).path
        try:
            if self.command in ('GET','HEAD') and path == PREFIX+'/health':
                return self.result(200, {'service':'citywalk','version':1})
            if self.command in ('GET','HEAD') and path == PREFIX+'/catalog':
                raw, _, etag = store.catalog()
                if self.headers.get('If-None-Match') == etag:
                    return self.send(304, extra={'ETag':etag})
                return self.send(200, raw, extra={'ETag':etag})
            if self.command == 'POST' and path == PREFIX+'/session':
                address = self.headers.get('X-Real-IP') if self.client_address[0] in ('127.0.0.1','::1') else None
                store.rate('session:'+(address or self.client_address[0]), 6)
                self.read(1024)
                return self.result(201, store.session())
            if path == PREFIX+'/auth/wechat' and self.command == 'POST':
                if self.headers.get_content_type() != 'application/json':
                    raise Problem(415,'BAD_LOGIN','登录请求格式无效')
                address = self.headers.get('X-Real-IP') if self.client_address[0] in ('127.0.0.1','::1') else None
                store.rate('wxlogin:'+(address or self.client_address[0]),12)
                store.rate('wxlogin:global',100)
                owner=wechat_auth.exchange(json.loads(self.read(1024)))
                return self.result(201,wechat_auth.issue(store,owner))
            if path == PREFIX+'/auth/session' and self.command in ('GET','DELETE'):
                row,digest=wechat_auth.session(store,self.headers.get('Authorization',''))
                if self.command == 'DELETE':
                    with store.connect() as con:
                        con.execute('DELETE FROM wx_sessions WHERE token_hash=?',(digest,))
                    return self.result(200,{'loggedOut':True})
                return self.result(200,{'expiresAt':row['expires']*1000})
            if path == PREFIX+'/guide/status' and self.command in ('GET','HEAD'):
                return self.result(200, {'available':bool(os.environ.get('CITYWALK_AGENT_KEY','').strip())})
            if path == PREFIX+'/guide' and self.command == 'POST':
                header = self.headers.get('Authorization','')
                owner = wechat_auth.session(store,header)[0]['owner'] if header.startswith('Bearer cw_') else store.owner(header)
                if self.headers.get_content_type() != 'application/json':
                    raise Problem(415,'BAD_QUESTION','需要 JSON 问题')
                body = json.loads(self.read(4096))
                guide_agent.payload(body)
                if not os.environ.get('CITYWALK_AGENT_KEY','').strip():
                    raise Problem(503,'AGENT_UNAVAILABLE','在线助手暂不可用')
                store.rate('guide:'+owner, 8)
                store.rate('guide:global', 30)
                if not store.guide_slots.acquire(blocking=False):
                    raise Problem(429,'AGENT_LIMIT','精灵正在接待其他人，请稍后再试')
                try:
                    store.spend_guide_turn(owner)
                    return self.result(200, guide_agent.plan(body))
                finally:
                    store.guide_slots.release()
            if path == PREFIX+'/photos' and self.command == 'POST':
                owner = store.owner(self.headers.get('Authorization',''))
                store.rate('upload:'+owner, 12)
                if not store.upload_slots.acquire(blocking=False):
                    raise Problem(503, 'BUSY', '照片服务繁忙，请稍后重试')
                try:
                    fields = self.multipart()
                    photo = store.save(owner,fields['routeId'],fields['pointId'],fields['file'])
                finally:
                    store.upload_slots.release()
                return self.result(201, photo)
            if path.startswith(PREFIX+'/photos/') and self.command in ('GET','HEAD','DELETE'):
                owner = store.owner(self.headers.get('Authorization',''))
                pid = path[len(PREFIX+'/photos/'):]
                if self.command == 'DELETE':
                    store.delete(owner,pid)
                    return self.result(200, {'photoId':pid})
                _, file = store.photo(owner,pid)
                try:
                    return self.send(200,file.read_bytes(),'image/jpeg')
                except FileNotFoundError:
                    raise Problem(404,'NOT_FOUND','照片不存在')
            raise Problem(404,'NOT_FOUND','接口不存在')
        except wechat_auth.AuthError as e:
            self.result(e.status,code=e.code,message=e.message)
        except guide_agent.AgentError as e:
            self.result(e.status,code=e.code,message='在线助手暂不可用')
        except Problem as e:
            self.result(e.status,code=e.code,message=e.message)
        except (UnicodeError,ValueError):
            self.result(400,code='INVALID_BODY',message='请求内容无效')
        except (OSError,sqlite3.Error):
            self.result(503,code='STORAGE_ERROR',message='服务暂不可用，请稍后重试')

    do_GET = dispatch
    do_HEAD = dispatch
    do_POST = dispatch
    do_DELETE = dispatch


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--host',default='127.0.0.1')
    parser.add_argument('--port',type=int,default=8793)
    parser.add_argument('--data-dir',required=True)
    parser.add_argument('--catalog',required=True)
    args=parser.parse_args()
    ApiServer((args.host,args.port),Store(args.data_dir,args.catalog)).serve_forever()
