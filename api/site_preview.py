"""/preview/...: a page of the saved draft, made with the same code as the live site (_build/build.py).
Opened from the website editor with a link that api/admin-content.js signs and that stops working after an hour."""
import hashlib, hmac, json, os, sys, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "_build"))
import build

ENV = os.environ.get("VERCEL_ENV", "development")
making = threading.Lock()  # build.py keeps the page content in module variables

def allowed(token):
    until, _, mac = token.partition(".")
    if not until.isdigit() or int(until) < time.time() * 1000: return False
    want = hmac.new(os.environ["ADMIN_SESSION_SECRET"].encode(), f"preview:{ENV}:{until}".encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(want, mac)

def draft():
    req = urllib.request.Request(os.environ["SUPABASE_URL"] + "/functions/v1/site-api", json.dumps({"action": "content_state", "environment": ENV}).encode(),
                                 {"content-type": "application/json", "x-site-key": os.environ["SITE_API_KEY"]})
    return (json.load(urllib.request.urlopen(req, timeout=15))["draft"] or {}).get("content") or {}

class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        q = parse_qs(urlsplit(self.path).query)
        token, page = q.get("t", [""])[0], q.get("page", [""])[0].strip("/")
        try:
            if not os.environ.get("ADMIN_SESSION_SECRET") or not allowed(token):
                return self.reply(403, "This preview has ended. Go back to the editor and open it again.", "text/plain")
            with making:
                doc = build.preview(draft(), page if page == "config.js" else (page or "index") + ".html", "t=" + token)
            if doc is None: return self.reply(404, "This page is not on the website.", "text/plain")
            self.reply(200, doc, "text/javascript" if page == "config.js" else "text/html")
        except Exception as e:
            print("Preview:", repr(e), file=sys.stderr)
            self.reply(502, "The preview could not be made. Please try again.", "text/plain")

    def reply(self, status, text, kind):
        body = text.encode()
        self.send_response(status)
        for k, v in {"content-type": kind + "; charset=utf-8", "cache-control": "private, no-store", "x-robots-tag": "noindex, nofollow", "content-length": str(len(body))}.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)
