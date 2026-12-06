"""真实HTTPS冒烟：测试照片仅在内存生成，最后删除；不打印设备凭证。"""
import argparse
import io
import json
import urllib.error
import urllib.request

from PIL import Image


def run(base):
    def request(method, path, data=None, token=None, headers=None):
        fields = dict(headers or {})
        if token:
            fields['Authorization'] = 'Bearer '+token
        req = urllib.request.Request(base+path, data=data, headers=fields, method=method)
        try:
            response = urllib.request.urlopen(req, timeout=25)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            return response.status, dict(response.headers), response.read()

    def session():
        status, _, raw = request('POST', '/session', b'{}', headers={'Content-Type':'application/json'})
        assert status == 201, ('session', status)
        return json.loads(raw)['data']['token']

    def upload(token, file, route, point):
        boundary = 'citywalk-smoke-test-boundary'
        body = b''
        for name, value in [('routeId',route.encode()),('pointId',point.encode()),('file',file)]:
            extra = '; filename="smoke.png"' if name == 'file' else ''
            body += ('--'+boundary+'\r\nContent-Disposition: form-data; name="'+name+'"'+extra+'\r\n\r\n').encode()+value+b'\r\n'
        body += ('--'+boundary+'--\r\n').encode()
        return request('POST', '/photos', body, token, {'Content-Type':'multipart/form-data; boundary='+boundary})

    assert request('GET','/health')[0] == 200
    status, headers, raw = request('GET','/catalog')
    assert status == 200
    catalog = json.loads(raw)
    etag = headers.get('ETag') or headers.get('Etag')
    assert etag and request('GET','/catalog',headers={'If-None-Match':etag})[0] == 304
    route = catalog['routes'][0]
    point = route['stops'][0]['pointId']
    owner, other = session(), session()
    out = io.BytesIO()
    Image.new('RGB',(40,30),(30,100,70)).save(out,format='PNG')
    photo = None
    try:
        status, _, raw = upload(owner,out.getvalue(),route['id'],point)
        assert status == 201, ('upload',status)
        photo = json.loads(raw)['data']['photoId']
        path = '/photos/'+photo
        assert request('GET',path)[0] == 401
        assert request('GET',path,token=other)[0] == 404
        assert request('DELETE',path,token=other)[0] == 404
        status, _, raw = request('GET',path,token=owner)
        assert status == 200
        with Image.open(io.BytesIO(raw)) as image:
            assert image.format == 'JPEG' and image.size == (40,30) and not image.getexif()
        assert upload(owner,b'not an image',route['id'],point)[0] == 415
        assert upload(owner,b'x'*(5*1024*1024+1),route['id'],point)[0] == 413
        assert request('DELETE',path,token=owner)[0] == 200
        photo = None
        assert request('GET',path,token=owner)[0] == 404
    finally:
        if photo:
            request('DELETE','/photos/'+photo,token=owner)
    print(json.dumps({'ok':True,'https':base.startswith('https://'),'catalogVersion':catalog['datasetVersion'],
        'routes':len(catalog['routes']),'points':len(catalog['points']),
        'verifiedProviderLabels':sum(p['status']=='verified' for p in catalog['points']),
        'checks':['health','catalog','etag304','multipart','privateDownload','crossDeviceDenied','jpegReencode','invalidImage415','oversize413','delete404'],
        'testPhotosRemaining':0},ensure_ascii=False))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:8793/citywalk/api/v1')
    run(parser.parse_args().base.rstrip('/'))
