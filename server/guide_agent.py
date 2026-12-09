"""Typed, read-only tool selection. Actual records and rendering stay on the phone."""
import json
import os
import re
import urllib.request
import urllib.error
import socket
from pathlib import Path

MODEL = 'deepseek-v4.1-flash'
ENDPOINT = 'https://opencode.ai/inference/go/openai/v1/chat/completions'
PROMPT = Path(__file__).with_name('guide-prompt.txt').read_text(encoding='utf8')
INTENTS = ['recommend', 'route', 'resume', 'records', 'live', 'help', 'identity', 'outside']
THEMES = ['', '饮食', '观光', '夜景', '亲子', '文艺', '滨河']
SCOPES = ['all', 'favorites', 'visited', 'browsed', 'unvisited']
PARAMS = {
 'type':'object','additionalProperties':False,'required':['intent'],
 'properties':{
  'intent':{'type':'string','enum':INTENTS},
  'theme':{'type':'string','enum':THEMES},
  'keyword':{'type':'string','description':'用户提到的真实地点、路线或地铁站短语，未指定留空'},
  'minutes':{'type':'integer','minimum':0,'maximum':1440,'description':'可用的总游览分钟数，未指定为0'},
  'pick':{'type':'integer','minimum':0,'maximum':3,'description':'上次结果第几条，未指代为0'},
  'scope':{'type':'string','enum':SCOPES},
  'personal':{'type':'boolean','description':'明确希望根据本机记录个性化或询问自己的记录'}
 }}
TOOL = {'type':'function','function':{'name':'use_citywalk','description':'选择本机只读查询及条件', 'parameters':PARAMS}}

class AgentError(Exception):
    def __init__(self,status,code):
        self.status,self.code=status,code

def clean_plan(obj):
    if not isinstance(obj,dict) or set(obj)-set(PARAMS['properties']) or obj.get('intent') not in INTENTS:
        raise ValueError('invalid intent')
    theme,scope=obj.get('theme',''),obj.get('scope','all')
    minutes,pick=obj.get('minutes',0),obj.get('pick',0)
    kw,personal=obj.get('keyword',''),obj.get('personal',False)
    if (theme not in THEMES or scope not in SCOPES or type(minutes) is not int or not 0<=minutes<=1440 or
        type(pick) is not int or not 0<=pick<=3 or not isinstance(kw,str) or len(kw)>40 or type(personal) is not bool):
        raise ValueError('invalid arguments')
    return dict(intent=obj['intent'],theme=theme,scope=scope,minutes=minutes,pick=pick,keyword=kw.strip(),personal=personal)

def payload(body):
    if not isinstance(body,dict) or set(body)-{'question','previous','session'}: raise AgentError(400,'BAD_QUESTION')
    q,prev,sid=body.get('question'),body.get('previous',''),body.get('session')
    if (not isinstance(q,str) or not 1<=len(q.strip())<=280 or not isinstance(prev,str) or len(prev)>280 or
        not isinstance(sid,str) or not re.fullmatch(r'[a-zA-Z0-9-]{8,64}',sid)):
        raise AgentError(400,'BAD_QUESTION')
    return q.strip(),prev.strip(),sid

def plan(body, opener=None):
    q,prev,sid=payload(body)
    key=os.environ.get('CITYWALK_AGENT_KEY','').strip()
    if not key: raise AgentError(503,'AGENT_UNAVAILABLE')
    request={'model':MODEL,'messages':[{'role':'system','content':PROMPT},
      {'role':'user','content':json.dumps({'previous_question':prev,'question':q},ensure_ascii=False)}],
      'tools':[TOOL],'tool_choice':{'type':'function','function':{'name':'use_citywalk'}},
      'max_tokens':480,'stream':False,'thinking':{'type':'disabled'}}
    req=urllib.request.Request(ENDPOINT,data=json.dumps(request).encode(),headers={
       'Authorization':'Bearer '+key,'Content-Type':'application/json','User-Agent':'Citywalk-Guide/1.0',
       'x-opencode-session':sid})
    # Never follow a provider redirect carrying the subscription key.
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,*_args): return None
    send=opener or urllib.request.build_opener(NoRedirect()).open
    try:
        with send(req,timeout=13) as response:
            raw=response.read(65537)
        if len(raw)>65536: raise ValueError('large')
        calls=json.loads(raw)['choices'][0]['message']['tool_calls']
        if len(calls)!=1 or calls[0]['function']['name']!='use_citywalk': raise ValueError('tool')
        return clean_plan(json.loads(calls[0]['function']['arguments']))
    except urllib.error.HTTPError as e:
        raise AgentError(429 if e.code==429 else 503,'AGENT_LIMIT' if e.code==429 else 'AGENT_UNAVAILABLE') from None
    except (ValueError,TypeError,KeyError,IndexError,OSError,socket.timeout):
        raise AgentError(503,'AGENT_UNAVAILABLE') from None
