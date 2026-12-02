# Refresh marker: ensure the recovery workflow runs from the current main branch.
import re, sys, time, urllib.parse, urllib.request
from pathlib import Path

BASE = "https://rim-social-mauritania.vercel.app"
ROOT = Path(__file__).resolve().parents[1]
UA = "Otlaaly-Published-Site-Recovery/1.0"

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=35) as r:
        return r.read(), r.headers.get("Content-Type", "")

def local(raw, current):
    raw = raw.strip()
    if not raw or raw.startswith(("data:", "mailto:", "tel:", "javascript:", "#")):
        return None
    u = urllib.parse.urljoin(current, raw)
    p, b = urllib.parse.urlparse(u), urllib.parse.urlparse(BASE)
    if p.scheme not in ("http", "https") or p.netloc != b.netloc:
        return None
    return urllib.parse.urlunparse((p.scheme, p.netloc, p.path, "", "", ""))

def target(url):
    name = urllib.parse.unquote(urllib.parse.urlparse(url).path).lstrip("/") or "index.html"
    out = (ROOT / name).resolve()
    if ROOT not in out.parents and out != ROOT:
        raise ValueError("Path escaped repository")
    return out

def patch_html(raw):
    s = raw.decode("utf-8")
    s = re.sub(r'(<meta\s+name=["\']app-version["\']\s+content=["\'])\d+(["\'])',
               r'\g<1>67\2', s, count=1)
    link = '<link rel="stylesheet" href="/otlaaly-v67-mobile-header.css">'
    if link not in s:
        s = s.replace("</head>", link + "\n</head>", 1)
    return re.sub(r"(/sw\.js\?v=)\d+", r"\g<1>67", s).encode()

def patch_sw(raw):
    s = re.sub(r"otlaaly-shell-v\d+", "otlaaly-shell-v67", raw.decode(), count=1)
    marker = "'/index.html'"
    if marker in s and "/otlaaly-v67-mobile-header.css" not in s:
        s = s.replace(marker, marker + ",'/otlaaly-v67-mobile-header.css'", 1)
    return s.encode()

def main():
    queue = [BASE + x for x in (
        "/", "/sw.js", "/manifest.webmanifest", "/otlaaly-icon.svg",
        "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png",
        "/privacy.html", "/terms.html", "/RIM-PRODUCT-DICTIONARY.md",
        "/data/nouakchott-map-v2.geojson.gz")]
    seen, count, failures = set(), 0, []
    while queue and count < 400:
        url = queue.pop(0)
        if url in seen: continue
        seen.add(url)
        try:
            content, mime = get(url)
        except Exception as e:
            failures.append(f"{url}: {e}")
            continue
        path = target(url)
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.name == "index.html": content = patch_html(content)
        if path.name == "sw.js": content = patch_sw(content)
        path.write_bytes(content)
        count += 1
        text = content.decode("utf-8", "ignore") if (
            "text/css" in mime or path.suffix.lower() in (".css", ".html")
            or path.name in ("index.html", "sw.js")) else ""
        if text:
            refs = re.findall(r"""(?:src|href)\s*=\s*["']([^"']+)["']""", text, re.I)
            if path.suffix.lower() == ".css":
                refs += re.findall(r"""url\(\s*["']?([^)'"]+)""", text, re.I)
            if path.name == "sw.js":
                refs += re.findall(r"""['"](/[^'"]+)['"]""", text)
            for ref in refs:
                u = local(ref, url)
                if u and u not in seen: queue.append(u)
        time.sleep(.02)
    patch = ROOT / "patches" / "otlaaly-v67-mobile-header.css"
    if patch.exists():
        (ROOT / "otlaaly-v67-mobile-header.css").write_bytes(patch.read_bytes())
    if not (ROOT / "index.html").exists() or not (ROOT / "sw.js").exists():
        print("Recovery failed: production page or service worker missing.", file=sys.stderr)
        return 1
    print(f"Downloaded {count} public files. Applied v67 mobile-header patch.")
    if failures:
        print("Optional assets unavailable:")
        for x in failures[:15]: print(" - " + x)
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
