"""WeChat identity is verified only by the server. Never store the session_key."""
import hashlib
import json
import os
import re
import time
import secrets
from urllib.parse import urlencode
from urllib.request import build_opener, HTTPRedirectHandler

APP_ID = 'wx768aee6d63f8f3f8'
SESSION_TTL = 7 * 24 * 3600

class AuthError(Exception):
    def __init__(self, status, code, message):
        self.status, self.code, self.message = status, code, message

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args): return None

def exchange(body, fetch=None):
    if not isinstance(body,dict) or set(body)!={'code'} or not isinstance(body['code'],str) or not re.fullmatch(r'[A-Za-z0-9_-]{6,128}',body['code']):
        raise AuthError(400,'BAD_LOGIN','登录信息无效，请重试')
    secret=os.environ.get('CITYWALK_WECHAT_SECRET','').strip()
    if not secret: raise AuthError(503,'LOGIN_UNAVAILABLE','微信登录暂未开放，可以先逛逛')
    url='https://api.weixin.qq.com/sns/jscode2session?'+urlencode({'appid':APP_ID,'secret':secret,'js_code':body['code'],'grant_type':'authorization_code'})
    try:
        with (fetch or build_opener(NoRedirect()).open)(url,timeout=6) as f:
            raw=f.read(4097)
        if len(raw)>4096: raise ValueError()
        data=json.loads(raw)
        if not isinstance(data,dict): raise ValueError()
    except (ValueError,OSError):
        raise AuthError(503,'WECHAT_UNAVAILABLE','微信登录服务暂不可用，请稍后再试') from None
    if data.get('errcode') in (40029,40163):
        raise AuthError(401,'INVALID_CODE','登录凭证已失效，请重新登录')
    oid=data.get('openid')
    if data.get('errcode') or not isinstance(oid,str) or not re.fullmatch(r'[A-Za-z0-9_-]{12,128}',oid):
        raise AuthError(503,'WECHAT_UNAVAILABLE','微信登录服务暂不可用，请稍后再试')
    return 'wx:'+hashlib.sha256((APP_ID+'|'+oid).encode()).hexdigest()

def issue(store, owner):
    token='cw_'+secrets.token_urlsafe(32)
    now=int(time.time()); expires=now+SESSION_TTL
    with store.connect() as con:
        con.execute('DELETE FROM wx_sessions WHERE expires<=?',(now,))
        con.execute('INSERT INTO wx_sessions VALUES (?,?,?)',(store.digest(token),owner,expires))
    return {'token':token,'expiresAt':expires*1000}

def session(store, header):
    if not re.fullmatch(r'Bearer cw_[A-Za-z0-9_-]{43}',header):
        raise AuthError(401,'LOGIN_REQUIRED','请重新登录')
    digest=store.digest(header[7:])
    with store.connect() as con:
        row=con.execute('SELECT owner,expires FROM wx_sessions WHERE token_hash=? AND expires>?',(digest,int(time.time()))).fetchone()
    if not row: raise AuthError(401,'LOGIN_REQUIRED','请重新登录')
    return row,digest
