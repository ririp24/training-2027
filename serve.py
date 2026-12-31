"""Optional static launcher for the 2027 fitness tracker. No workout data is sent to it."""
from argparse import ArgumentParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import socket
import webbrowser

PAGE = Path(__file__).resolve().with_name("index.html")
SCRIPT = Path(__file__).resolve().with_name("sync.js")


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.respond(True)

    def do_HEAD(self):
        self.respond(False)

    def respond(self, body):
        path = urlsplit(self.path).path
        if path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        if path not in ("/", "/index.html", "/sync.js"):
            self.send_error(404)
            return
        try:
            file = SCRIPT if path == "/sync.js" else PAGE
            html = file.read_bytes()
        except OSError:
            self.send_error(503, "index.html is unavailable")
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript; charset=utf-8" if path == "/sync.js" else "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(html)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if body:
            self.wfile.write(html)

    def log_message(self, format, *args):
        pass


def local_ips():
    ips = set()
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(("192.0.2.1", 80))
            ips.add(sock.getsockname()[0])
    except OSError:
        pass
    try:
        ips.update(socket.gethostbyname_ex(socket.gethostname())[2])
    except OSError:
        pass
    return sorted(ip for ip in ips if not ip.startswith("127."))


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--lan", action="store_true", help="Allow access from other devices on your trusted Wi-Fi.")
    parser.add_argument("--open", action="store_true", help="Open the tracker in the laptop browser.")
    args = parser.parse_args()
    if not PAGE.is_file():
        parser.exit(1, "Missing index.html next to serve.py.\n")
    host = "0.0.0.0" if args.lan else "127.0.0.1"
    try:
        server = ThreadingHTTPServer((host, args.port), Handler)
    except OSError as error:
        parser.exit(1, f"Unable to start server: {error}\n")
    port = server.server_address[1]
    address = f"http://localhost:{port}/"
    print(f"Laptop: {address}", flush=True)
    if args.lan:
        print("Phone on trusted Wi-Fi (choose the reachable address):", flush=True)
        for ip in local_ips():
            print(f"  http://{ip}:{port}/", flush=True)
        print("Only the app files are served; data syncs directly to GitHub if configured.", flush=True)
    print("Press Ctrl+C to stop. Use the same browser address each time.", flush=True)
    if args.open:
        webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
