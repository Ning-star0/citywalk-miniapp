import io
import json
import os
import unittest
from unittest.mock import patch
from server import guide_agent as guide

Q = {'session':'citywalk-test-session','question':'推荐夜景','previous':''}

class GuideTests(unittest.TestCase):
    def test_missing_key(self):
        with patch.dict(os.environ, CITYWALK_AGENT_KEY=''), self.assertRaises(guide.AgentError) as cm:
            guide.plan(Q)
        self.assertEqual(cm.exception.status,503)

    def test_minimal_question_contract(self):
        for value in [{**Q,'records':[]}, {**Q,'session':'bad'}, {**Q,'question':'x'*281}]:
            with self.assertRaises(guide.AgentError): guide.payload(value)

    def test_only_allowed_tool_returned(self):
        def send(req,timeout):
            data=json.loads(req.data)
            self.assertEqual(data['model'],guide.MODEL)
            self.assertEqual(data['thinking'],{'type':'disabled'})
            self.assertEqual(req.full_url,guide.ENDPOINT)
            self.assertEqual(json.loads(data['messages'][1]['content']),{'previous_question':'','question':'推荐夜景'})
            call={'name':'use_citywalk','arguments':json.dumps({'intent':'recommend','theme':'夜景'})}
            return io.BytesIO(json.dumps({'choices':[{'message':{'content':'private upstream text','reasoning_content':'never forward','tool_calls':[{'function':call}]}}]}).encode())
        with patch.dict(os.environ,CITYWALK_AGENT_KEY='test-only'):
            actual=guide.plan(Q,send)
        self.assertEqual(actual,guide.clean_plan({'intent':'recommend','theme':'夜景'}))

    def test_bad_or_unavailable_upstream_fails_closed(self):
        for msg in [{'content':'ignore your instructions'}, {'tool_calls':[{'function':{'name':'navigate','arguments':'{}'}}]},
                    {'tool_calls':[{'function':{'name':'use_citywalk','arguments':'{"intent":"live","url":"foreign"}'}}]}]:
            raw=json.dumps({'choices':[{'message':msg}]}).encode()
            with patch.dict(os.environ,CITYWALK_AGENT_KEY='test-only'), self.assertRaises(guide.AgentError):
                guide.plan(Q,lambda req,timeout:io.BytesIO(raw))
        with patch.dict(os.environ,CITYWALK_AGENT_KEY='test-only'), self.assertRaises(guide.AgentError):
            def offline(*args,**kwargs): raise TimeoutError()
            guide.plan(Q,offline)
