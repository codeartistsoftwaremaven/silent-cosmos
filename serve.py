"""Loopback-only static server for the built game (Python 3.6+)."""
import os
from http.server import HTTPServer, SimpleHTTPRequestHandler
from socketserver import ThreadingMixIn

class GameServer(ThreadingMixIn, HTTPServer):
    daemon_threads = True
    request_queue_size = 32

class Static(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache' if self.path in ('/', '/index.html') else 'public, max-age=3600')
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)

if __name__ == '__main__':
    os.chdir(os.path.join(os.path.dirname(os.path.realpath(__file__)), 'dist'))
    GameServer(('127.0.0.1', 4186), Static).serve_forever()
