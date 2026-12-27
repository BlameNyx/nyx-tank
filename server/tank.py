#!/usr/bin/env python3
"""Tells Nyx Tank who lives on this Docker host: names, memory, and who is asleep or crashed. Nothing else.
Open it in a browser and it shows them swimming.

It needs no packages. It only looks when someone asks, so with nobody watching it does nothing.
"""
import http.client
import http.server
import ipaddress
import json
import os
import re
import socket
import threading
import time
from concurrent.futures import ThreadPoolExecutor

SOCKET = os.environ.get('DOCKER_SOCKET', '/run/tank/docker.sock')
PORT = int(os.environ.get('PORT', '4747'))
FRESH = 4  # seconds
WEB = os.environ.get('WEB', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web'))
# Names of your own for this machine, such as tank.example.com behind a proxy. Commas between them.
HOSTS = {h.strip().lower() for h in os.environ.get('TANK_HOSTS', '').split(',') if h.strip()}
HOME = ('.local', '.lan', '.home', '.internal', '.home.arpa', '.localhost')
KINDS = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml'}


def pages():
    """The page and its parts, read once. Nothing else in the folder can be asked for."""
    found = {}
    if os.path.isdir(WEB):
        for name in os.listdir(WEB):
            kind = KINDS.get(os.path.splitext(name)[1])
            if kind:
                with open(os.path.join(WEB, name), 'rb') as f:
                    found['/' + name] = (kind, f.read())
    if '/index.html' in found:
        found['/'] = found['/index.html']
    return found


PAGES = pages()


class Docker(http.client.HTTPConnection):
    def __init__(self):
        super().__init__('docker', timeout=6)

    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.settimeout(self.timeout)
        self.sock.connect(SOCKET)


def docker(path):
    line = Docker()
    try:
        line.request('GET', path)
        reply = line.getresponse()
        body = reply.read()
        if reply.status != 200:
            raise OSError(f'Docker answered {reply.status} to {path.split("?")[0]}')
        return json.loads(body)
    finally:
        line.close()


def fate(state, status):
    """Stopped on purpose is asleep. Everything that stopped by itself has crashed."""
    if state == 'running':
        return 'running'
    if state in ('restarting', 'dead'):
        return 'crashed'
    if state == 'exited':
        code = re.search(r'\((\d+)\)', status)
        # 137 and 143 are what `docker stop` leaves behind.
        return 'asleep' if code is None or int(code[1]) in (0, 137, 143) else 'crashed'
    return 'asleep'


def memory(container):
    """MB in use without the file cache, the way `docker stats` counts."""
    try:
        m = docker(f'/containers/{container}/stats?stream=false&one-shot=true')['memory_stats']
        details = m.get('stats', {})
        return max(0, m.get('usage', 0) - details.get('inactive_file', details.get('total_inactive_file', 0))) / 1048576
    except (OSError, KeyError, ValueError, http.client.HTTPException):
        return 0  # it stopped a moment ago


def everyone(pool):
    seen = {'running': {}, 'asleep': [], 'crashed': []}
    awake = []
    for c in docker('/containers/json?all=true'):
        name = c['Names'][0].lstrip('/')
        how = fate(c['State'], c.get('Status', ''))
        if how == 'running':
            awake.append((name, c['Id']))
        else:
            seen[how].append(name)
    for (name, _), mb in zip(awake, pool.map(memory, [i for _, i in awake])):
        seen['running'][name] = round(mb, 2 if mb < 10 else 1)
    return {'at': round(time.time()), **seen}


class Look:
    """One look at Docker serves everyone who asks within the next few seconds."""

    def __init__(self):
        self.lock, self.pool = threading.Lock(), ThreadPoolExecutor(8)
        self.at, self.body = 0.0, b''

    def __call__(self):
        with self.lock:
            if time.monotonic() - self.at > FRESH or not self.body:
                self.body = json.dumps(everyone(self.pool), separators=(',', ':')).encode()
                self.at = time.monotonic()
            return self.body


look = Look()


def at_home(host):
    """Only someone who asks for this machine by a name from home, not a web page that points its own name here."""
    host = re.sub(r':\d+$', '', host.strip().lower()).strip('[]').rstrip('.')
    if not host:
        return False
    try:
        ipaddress.ip_address(host)
        return True
    except ValueError:
        return '.' not in host or host.endswith(HOME) or host in HOSTS


class Door(http.server.BaseHTTPRequestHandler):
    timeout = 5
    server_version, sys_version = 'tank', ''

    def do_GET(self):
        path = self.path.split('?')[0]
        if not at_home(self.headers.get('Host', '')):
            return self.say(403, b'The tank does not know this name. Put it in TANK_HOSTS, or use the address of the machine.\n', 'text/plain; charset=utf-8')
        if path in PAGES:
            kind, body = PAGES[path]
            return self.say(200, body, kind)
        if path != '/tank.json':
            return self.say(404, b'{}')
        try:
            self.say(200, look())
        except (OSError, ValueError, KeyError, http.client.HTTPException) as e:
            print('no answer from Docker:', e, flush=True)
            self.say(503, b'{}')

    def say(self, code, body, kind='application/json'):
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'")
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


if __name__ == '__main__':
    print(f'the tank listens on {PORT}', flush=True)
    http.server.ThreadingHTTPServer(('0.0.0.0', PORT), Door).serve_forever()
