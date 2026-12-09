#!/usr/bin/env bash
# 仅用于已授权的me.aurorastar.cn服务器；不修改首页/诗词/其他项目。
set -euo pipefail
test "$(id -u)" = 0
staging=$(cd "${1:?需要包含server/和data/generated/catalog.json的发布目录}" && pwd)
site=/etc/nginx/sites-available/me.aurorastar.cn
test -f "$site"
test -f "$staging/server/app.py"
test -f "$staging/data/generated/catalog.json"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
release=/opt/citywalk/releases/$stamp
backup=$site.citywalk-backup-$stamp
previous=$(readlink -f /opt/citywalk/current || true)
was_active=$(systemctl is-active citywalk 2>/dev/null || true)
changed=0
cp -p "$site" "$backup"
rollback() {
  code=$?
  if test "$code" != 0; then
    cp -p "$backup" "$site"
    nginx -t && systemctl reload nginx || true
    if test "$changed" = 1; then
      if test -f "$staging/previous-catalog.json"; then
        install -o citywalk -g citywalk -m 600 "$staging/previous-catalog.json" /var/lib/citywalk/catalog.json
      fi
      if test -n "$previous" && test -d "$previous"; then
        ln -sfn "$previous" /opt/citywalk/current
      fi
      if test "$was_active" = active; then systemctl restart citywalk || true; else systemctl stop citywalk || true; fi
    fi
  fi
  exit "$code"
}
trap rollback EXIT
id -u citywalk >/dev/null 2>&1 || useradd --system --home-dir /var/lib/citywalk --shell /usr/sbin/nologin citywalk
install -d -m 755 /opt/citywalk/releases "$release"
install -d -o citywalk -g citywalk -m 700 /var/lib/citywalk
if ! test -x /opt/citywalk/venv/bin/python; then python3 -m venv --without-pip /opt/citywalk/venv; fi
if ! /opt/citywalk/venv/bin/python -m pip --version >/dev/null 2>&1; then
  # Ubuntu精简镜像可能不含ensurepip；只引导独立venv，不升级系统Python。
  python3 - "$staging" <<'PY'
import hashlib, json, os, subprocess, sys, urllib.request
from pathlib import Path
with urllib.request.urlopen('https://pypi.org/pypi/pip/25.3/json',timeout=25) as response:
    metadata=json.load(response)
wheel=next(f for f in metadata['urls'] if f['filename']=='pip-25.3-py3-none-any.whl')
if not wheel['url'].startswith('https://files.pythonhosted.org/'):
    raise SystemExit('不支持的pip下载地址')
with urllib.request.urlopen(wheel['url'],timeout=25) as response:
    raw=response.read(4*1024*1024)
if hashlib.sha256(raw).hexdigest()!=wheel['digests']['sha256']:
    raise SystemExit('pip校验失败')
file=Path(sys.argv[1])/wheel['filename'];file.write_bytes(raw)
subprocess.run(['/opt/citywalk/venv/bin/python','-m','pip','install','--no-index',str(file)],
               env={**os.environ,'PYTHONPATH':str(file)},check=True)
PY
fi
/opt/citywalk/venv/bin/python -m pip install --disable-pip-version-check --no-cache-dir --index-url https://pypi.org/simple -r "$staging/server/requirements.txt"
install -m 644 "$staging/server/app.py" "$staging/server/guide_agent.py" "$staging/server/wechat_auth.py" "$staging/server/guide-prompt.txt" "$release/"
install -m 750 "$staging/server/configure-wechat-login" "$release/configure-wechat-login"
install -m 750 "$staging/server/configure-guide-key" "$release/configure-guide-key"
install -m 644 "$staging/server/requirements.txt" "$release/requirements.txt"
test ! -f /var/lib/citywalk/catalog.json || cp -p /var/lib/citywalk/catalog.json "$staging/previous-catalog.json"
install -o citywalk -g citywalk -m 600 "$staging/data/generated/catalog.json" /var/lib/citywalk/catalog.json.next
changed=1
mv /var/lib/citywalk/catalog.json.next /var/lib/citywalk/catalog.json
ln -sfn "$release" /opt/citywalk/current
install -m 644 "$staging/server/citywalk.service" /etc/systemd/system/citywalk.service
systemctl daemon-reload
systemctl restart citywalk
for attempt in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:8793/citywalk/api/v1/health >/dev/null; then break; fi
  sleep 0.5
done
curl -fsS http://127.0.0.1:8793/citywalk/api/v1/catalog >/dev/null
python3 - "$site" <<'PY'
import sys
from pathlib import Path
file = Path(sys.argv[1]); text = file.read_text()
location = '''    location ^~ /citywalk/api/v1/ {
        client_max_body_size 6m;
        proxy_pass http://127.0.0.1:8793;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 25s;
    }
'''
marker='location ^~ /citywalk/api/v1/'
if marker in text:
    if 'proxy_pass http://127.0.0.1:8793;' not in text:
        raise SystemExit('已有不同Citywalk配置，请先人工核对')
else:
    start=text.index('listen 443 ssl;')
    position=text.index('    location / {',start)
    file.write_text(text[:position]+location+text[position:])
PY
nginx -t
systemctl reload nginx
systemctl enable citywalk
curl -fsS https://me.aurorastar.cn/citywalk/api/v1/health
echo
echo "Citywalk服务已启动，Nginx备份：$backup"
