import io,json,os,time,unittest
from unittest.mock import patch
from server import wechat_auth as auth
from urllib.parse import parse_qs,urlsplit

class WechatAuthTests(unittest.TestCase):
    def test_exchange_only_verified_wechat_identity(self):
        def upstream(url,timeout):
            parsed=urlsplit(url)
            self.assertEqual(parsed.hostname,'api.weixin.qq.com')
            self.assertEqual(parse_qs(parsed.query)['appid'],[auth.APP_ID])
            return io.BytesIO(b'{"openid":"test-wechat-open-id","session_key":"never exposed"}')
        with patch.dict(os.environ,CITYWALK_WECHAT_SECRET='test'):
            owner=auth.exchange({'code':'wechat123'},upstream)
            self.assertRegex(owner,r'^wx:[a-f0-9]{64}$')
            self.assertNotIn('open-id',owner)

    def test_requires_key_rejects_forged_body_and_invalid_code(self):
        with patch.dict(os.environ,CITYWALK_WECHAT_SECRET=''):
            with self.assertRaises(auth.AuthError) as cm:auth.exchange({'code':'wechat123'})
            self.assertEqual(cm.exception.status,503)
            with self.assertRaises(auth.AuthError) as cm:auth.exchange({'openid':'wrong','code':'wechat123'})
            self.assertEqual(cm.exception.status,400)
        with patch.dict(os.environ,CITYWALK_WECHAT_SECRET='example'):
            for response in [b'{"errcode":40029}',b'{"errcode":40163}',b'{}',b'[]',b'broken']:
                with self.assertRaises(auth.AuthError):
                    auth.exchange({'code':'wechat123'},lambda url,timeout:io.BytesIO(response))
