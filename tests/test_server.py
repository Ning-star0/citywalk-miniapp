import http.client
import io
import json
import tempfile
import threading
import unittest
import os
from unittest.mock import patch
from pathlib import Path

from PIL import Image
from server.app import ApiServer, Store, PREFIX, Problem


def image_bytes():
    out = io.BytesIO()
    image = Image.new('RGB', (40, 30), (30, 100, 70))
    exif = Image.Exif()
    exif[270] = 'private metadata'
    image.save(out, format='JPEG', exif=exif)
    return out.getvalue()


def multipart(file, route='gyr_001', point='gyp_001'):
    boundary = 'citywalk-test-boundary'
    parts = []
    for name, value in [('routeId', route.encode()), ('pointId', point.encode()), ('file', file)]:
        suffix = '; filename="photo.jpg"' if name == 'file' else ''
        parts.append(('--'+boundary+'\r\nContent-Disposition: form-data; name="'+name+'"'+suffix+'\r\n\r\n').encode()+value+b'\r\n')
    return b''.join(parts)+('--'+boundary+'--\r\n').encode(), 'multipart/form-data; boundary='+boundary


class ServerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        catalog = Path(self.tmp.name)/'catalog.json'
        catalog.write_bytes((Path(__file__).parent/'fixtures/catalog.json').read_bytes())
        self.store = Store(Path(self.tmp.name)/'private', catalog)
        self.server = ApiServer(('127.0.0.1', 0), self.store)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()
        self.tmp.cleanup()

    def call(self, method, path, data=None, token=None, headers=None):
        h = dict(headers or {})
        if token:
            h['Authorization'] = 'Bearer '+token
        con = http.client.HTTPConnection('127.0.0.1', self.server.server_port, timeout=5)
        con.request(method, PREFIX+path, body=data, headers=h)
        response = con.getresponse()
        status, fields, raw = response.status, dict(response.getheaders()), response.read()
        con.close()
        return status, fields, raw

    def session(self):
        status, _, body = self.call('POST', '/session', b'{}')
        self.assertEqual(status, 201)
        return json.loads(body)['data']['token']

    def upload(self, token, file=None, **kwargs):
        data, mime = multipart(file if file is not None else image_bytes(), **kwargs)
        status, _, body = self.call('POST', '/photos', data, token, {'Content-Type': mime})
        return status, json.loads(body)

    def test_wechat_login_session_logout_and_credential_separation(self):
        headers={'Content-Type':'application/json'}
        with patch('server.app.wechat_auth.exchange',return_value='wx:test'):
            st,_,raw=self.call('POST','/auth/wechat',b'{"code":"wxcode"}',headers=headers)
        self.assertEqual(st,201); session=json.loads(raw)['data']; t=session['token']
        self.assertEqual(set(session),{'token','expiresAt'})
        self.assertEqual(self.call('GET','/auth/session',token=t)[0],200)
        device=self.session()
        self.assertEqual(self.call('GET','/auth/session',token=device)[0],401)
        self.assertEqual(self.call('GET','/photos/photo_'+'0'*32,token=t)[0],401)
        with self.store.connect() as con:
            self.assertNotEqual(con.execute('SELECT token_hash FROM wx_sessions').fetchone()[0],t)
        with patch.dict(os.environ,CITYWALK_AGENT_KEY='test-only'),patch('server.app.guide_agent.plan',return_value={'intent':'identity'}):
            self.assertEqual(self.call('POST','/guide',b'{"question":"hi","previous":"","session":"walk-test"}',t,headers)[0],200)
        self.assertEqual(self.call('DELETE','/auth/session',token=t)[0],200)
        self.assertEqual(self.call('GET','/auth/session',token=t)[0],401)
        with patch('server.app.wechat_auth.exchange',return_value='wx:test'):
            st,_,raw=self.call('POST','/auth/wechat',b'{"code":"newcode"}',headers=headers)
        with self.store.connect() as con:con.execute('UPDATE wx_sessions SET expires=0')
        self.assertEqual(self.call('GET','/auth/session',token=json.loads(raw)['data']['token'])[0],401)

    def test_guide_http_privacy_auth_and_deferred_key(self):
        token=self.session()
        req={'session':'walk-session-1','question':'夜景','previous':''}
        def ask(body,who=token):
            return self.call('POST','/guide',json.dumps(body).encode(),who,{'Content-Type':'application/json'})[0]
        with patch.dict(os.environ,CITYWALK_AGENT_KEY=''):
            self.assertFalse(json.loads(self.call('GET','/guide/status')[2])['data']['available'])
            self.assertEqual(ask(req,None),401)
            self.assertEqual(ask({**req,'photoIds':[]}),400)
            self.assertEqual(ask(req),503)
        with patch.dict(os.environ,CITYWALK_AGENT_KEY='test-only'), patch('server.app.guide_agent.plan', return_value={'intent':'recommend'}) as plan:
            self.assertTrue(json.loads(self.call('GET','/guide/status')[2])['data']['available'])
            self.assertEqual(ask(req),200)
            plan.assert_called_once_with(req)

    def test_guide_daily_caps_persist_and_rollback(self):
        for _ in range(16): self.store.spend_guide_turn('testA')
        restored=Store(self.store.root,self.store.catalog_path)
        with self.assertRaises(Problem): restored.spend_guide_turn('testA')
        with restored.connect() as con:
            self.assertEqual(con.execute("SELECT n FROM guide_usage WHERE bucket='all'").fetchone()[0],16)
            con.execute("UPDATE guide_usage SET n=120 WHERE bucket='all'")
        with self.assertRaises(Problem): restored.spend_guide_turn('testB')

    def test_catalog_etag_health_and_unavailable(self):
        status, headers, raw = self.call('GET', '/catalog')
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(raw)['city'], '贵阳')
        status, _, raw = self.call('GET', '/catalog', headers={'If-None-Match': headers['ETag']})
        self.assertEqual((status, raw), (304, b''))
        self.assertEqual(self.call('HEAD', '/health')[0], 200)
        self.store.catalog_path.write_text('{}')
        self.assertEqual(self.call('GET', '/catalog')[0], 503)

    def test_real_multipart_private_download_and_delete(self):
        owner, stranger = self.session(), self.session()
        status, result = self.upload(owner)
        self.assertEqual(status, 201)
        photo = result['data']
        self.assertEqual((photo['width'], photo['height']), (40, 30))
        url = '/photos/'+photo['photoId']
        self.assertEqual(self.call('GET', url)[0], 401)
        self.assertEqual(self.call('GET', url, token=stranger)[0], 404)
        self.assertEqual(self.call('DELETE', url, token=stranger)[0], 404)
        status, fields, raw = self.call('GET', url, token=owner)
        self.assertEqual(status, 200)
        self.assertEqual(fields['Content-Type'], 'image/jpeg')
        with Image.open(io.BytesIO(raw)) as image:
            self.assertEqual(len(image.getexif()), 0)
        self.assertEqual(self.call('HEAD', url, token=owner)[2], b'')
        self.assertEqual(self.call('DELETE', url, token=owner)[0], 200)
        self.assertEqual(self.call('GET', url, token=owner)[0], 404)
        self.assertFalse(list(self.store.photos.iterdir()))
        with self.store.connect() as con:
            hashes = [r[0] for r in con.execute('SELECT token_hash FROM devices')]
        self.assertNotIn(owner, hashes)

    def test_invalid_image_and_route_never_create_files(self):
        token = self.session()
        self.assertEqual(self.upload(token, file=b'<script>bad</script>')[0], 415)
        self.assertEqual(self.upload(token, point='gyp_003')[0], 400)
        self.assertEqual(self.upload(token, route='../../etc/passwd')[0], 400)
        self.assertEqual(self.call('GET', '/photos/../../passwd', token=token)[0], 404)
        self.assertFalse(list(self.store.photos.iterdir()))

    def test_upload_size_and_storage_limit_are_enforced(self):
        token = self.session()
        data = b'x'*(5*1024*1024+1)
        self.assertEqual(self.upload(token, file=data)[0], 413)
        self.store.global_quota = 1
        self.assertEqual(self.upload(token)[0], 507)
        self.assertFalse(list(self.store.photos.iterdir()))
        with self.store.connect() as con:
            self.assertEqual(con.execute('SELECT COUNT(*) FROM photos').fetchone()[0], 0)

    def test_multipart_duplicates_and_session_rate(self):
        token = self.session()
        self.assertEqual(self.call('POST', '/photos', b'bad', token, {'Content-Type':'multipart/form-data; boundary=x'})[0], 400)
        for _ in range(5):
            self.session()
        self.assertEqual(self.call('POST', '/session', b'{}')[0], 429)


if __name__ == '__main__':
    unittest.main()
