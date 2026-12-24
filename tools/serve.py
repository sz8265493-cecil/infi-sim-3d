"""Serve only the self-contained game on this Mac, including from Finder."""
import argparse
import http.client
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HTML = Path(__file__).resolve().parents[1] / 'index.html'
HOST = '127.0.0.1'
PORT = 8714
URL = f'http://{HOST}:{PORT}/'


class GamePage(BaseHTTPRequestHandler):
    def do_HEAD(self):
        self.serve(False)

    def do_GET(self):
        self.serve(True)

    def serve(self, body):
        if self.headers.get('Host') != f'{HOST}:{PORT}':
            return self.send_error(403)
        if self.path.partition('?')[0] not in ('/', '/index.html'):
            return self.send_error(404)
        try:
            page = HTML.read_bytes()
        except OSError:
            return self.send_error(503, 'Game index.html missing')
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(page)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'SAMEORIGIN')
        self.end_headers()
        if body:
            self.wfile.write(page)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--open', action='store_true')
    args = parser.parse_args()
    if not HTML.is_file():
        sys.exit('未找到 index.html，请完整解压游戏包。')
    try:
        server = ThreadingHTTPServer((HOST, PORT), GamePage)
    except OSError as err:
        if args.open:
            try:
                conn = http.client.HTTPConnection(HOST, PORT, timeout=2)
                conn.request('GET', '/')
                response = conn.getresponse()
                if response.status == 200 and response.read(HTML.stat().st_size + 1) == HTML.read_bytes():
                    webbrowser.open(URL)
                    return
            except (OSError, http.client.HTTPException):
                pass
        sys.exit(f'本机网页启动失败 {err}')
    with server:
        print(f'潮汐中继站　{URL}　保留此窗口，按 Ctrl+C 停止。', flush=True)
        if args.open:
            webbrowser.open(URL)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
