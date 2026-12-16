#!/usr/bin/env python3
"""Generate responsive WebP derivatives; never modify the source photographs."""
import hashlib
import html
import io
import json
import re
from pathlib import Path
from urllib.parse import quote, unquote
from PIL import Image, ImageOps, ImageCms

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
OUT = ASSETS / "optimized"
WIDTHS = (240, 480, 800, 1200, 1920, 2560)
QUALITY = 88
VERSION = "v1-q88"
URL = re.compile(r"""(/assets/[^"'<>\\\r\n]+?\.(?:jpeg|jpg|png|webp))(?=["'])""", re.I)
IMG = re.compile(r"<img\b[^>]*>", re.I)
SRC = re.compile(r"""\bsrc\s*=\s*(["'])(.*?)\1""", re.I)
GENERATED = re.compile(r'\s+data-pp-responsive="1"\s+srcset="[^"]*"\s+sizes="[^"]*"')
HERO = "/assets/05-fire-pit-at-night.webp"
pages = sorted(p for p in ROOT.rglob("*.html") if not any(part.startswith(".") for part in p.relative_to(ROOT).parts))
page_text = {p: p.read_text(encoding="utf-8") for p in pages}
paths = {HERO}
for s in page_text.values():
    paths.update(html.unescape(m.group(1)) for m in URL.finditer(s) if not m.group(1).startswith("/assets/optimized/"))
OUT.mkdir(parents=True, exist_ok=True)
manifest = {}
keep = set()
source_bytes = 0
variant_bytes = 0
for url in sorted(paths):
    rel = unquote(url.removeprefix("/assets/"))
    src = ASSETS / rel
    if not src.is_file():
        print(f"Skipping missing/nonlocal asset: {url}")
        continue
    raw = src.read_bytes()
    digest = hashlib.sha256(raw + VERSION.encode()).hexdigest()[:12]
    with Image.open(io.BytesIO(raw)) as opened:
        if opened.format == "MPO":
            # Use the primary still from multi-picture JPEGs (for example, HDR photos).
            opened.seek(0)
        elif getattr(opened, "is_animated", False):
            continue
        im = ImageOps.exif_transpose(opened)
        icc = im.info.get("icc_profile")
        alpha = im.mode in ("RGBA", "LA") or "transparency" in im.info
        a = im.convert("RGBA").getchannel("A") if alpha else None
        rgb = im.convert("RGB")
        if icc:
            try:
                rgb = ImageCms.profileToProfile(im.convert("CMYK") if im.mode == "CMYK" else rgb, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile("sRGB"), outputMode="RGB")
            except Exception as exc:
                print(f"ICC conversion skipped for {rel}: {exc}")
                # Avoid altering appearance if a supplied color profile cannot be interpreted.
                continue
        if a is not None:
            rgb.putalpha(a)
        w, h = rgb.size
        if not w or not h:
            continue
        sizes = sorted({min(w, x) for x in WIDTHS})
        entries = []
        source_bytes += len(raw)
        for width in sizes:
            height = max(1, round(h * width / w))
            name = f"{rel}.{digest}.w{width}.webp"
            dest = OUT / name
            if not dest.exists():
                dest.parent.mkdir(parents=True, exist_ok=True)
                resized = rgb if width == w else rgb.resize((width, height), Image.Resampling.LANCZOS)
                resized.save(dest, "WEBP", quality=QUALITY, method=6, exact=True)
            with Image.open(dest) as check:
                if check.size != (width, height):
                    raise RuntimeError(f"Invalid derivative: {dest}")
            n = dest.stat().st_size
            if width == w and n >= len(raw) and opened.format in ("JPEG", "PNG", "WEBP") and opened.getexif().get(274, 1) == 1:
                entries.append([width, url])
                continue
            keep.add(dest)
            variant_bytes += n
            entries.append([width, "/assets/optimized/" + quote(name, safe="/")])
        manifest[url] = entries

# Only remove obsolete derivatives created by this script.
for p in OUT.rglob("*.webp"):
    if re.search(r"\.[0-9a-f]{12}\.w\d+\.webp$", p.name) and p not in keep:
        p.unlink()

def pick(url, width):
    entries = manifest.get(url, [])
    return next((u for w, u in entries if w >= width), entries[-1][1] if entries else url)

def responsive(match, sizes):
    tag = GENERATED.sub("", match.group(0))
    src_match = SRC.search(tag)
    if not src_match or re.search(r"\bsrcset\s*=", tag, re.I):
        return tag
    url = html.unescape(src_match.group(2))
    entries = manifest.get(url)
    if not entries:
        return tag
    candidates = [x for x in entries if x[0] >= 480] or entries[-1:]
    srcset = ", ".join(f"{u} {w}w" for w, u in candidates)
    attr = f' data-pp-responsive="1" srcset="{html.escape(srcset, quote=True)}" sizes="{sizes}"'
    at = tag.rfind("/>") if tag.endswith("/>") else len(tag) - 1
    return tag[:at] + attr + tag[at:]

def image_tags(s, path):
    # Match actual CSS layout widths, not the entire viewport for small cards.
    page = path.relative_to(ROOT).as_posix()
    count = 0
    default = "(max-width: 760px) 100vw, (max-width: 1200px) 75vw, 1000px"
    def one(im):
        nonlocal count
        tag = im.group(0)
        source = SRC.search(tag)
        if not source or html.unescape(source.group(2)) not in manifest:
            return responsive(im, default)
        i = count
        count += 1
        sizes = default
        if page == "index.html":
            if i < 3:
                sizes = "(max-width: 900px) 92vw, (max-width: 1283px) 30vw, 382px"
            elif i < 7:
                sizes = "(max-width: 370px) 92vw, (max-width: 1050px) 45vw, (max-width: 1283px) 22vw, 285px"
            else:
                sizes = "(max-width: 900px) 92vw, (max-width: 1283px) 44vw, 565px"
        elif page == "stay/index.html":
            sizes = "(max-width: 900px) calc(51vw - 24px), (max-width: 1283px) calc(31vw - 25px), 370px" if i % 3 == 0 else "(max-width: 900px) calc(41vw - 20px), (max-width: 1283px) calc(25vw - 22px), 295px"
        elif page == "experiences/index.html":
            sizes = "(max-width: 760px) 92vw, (max-width: 1283px) calc(46vw - 12px), 578px"
        elif page == "explore/index.html":
            if i == 0:
                sizes = "(max-width: 900px) 92vw, (max-width: 1283px) calc(46vw - 25px), 565px"
            elif i in (1, 4):
                sizes = "(max-width: 900px) 92vw, (max-width: 1283px) 46vw, 590px"
            elif i < 5:
                sizes = "(max-width: 900px) 45vw, (max-width: 1283px) 23vw, 295px"
            elif i == 5:
                sizes = "(max-width: 900px) 92vw, (max-width: 1283px) 37vw, 465px"
            else:
                sizes = "(max-width: 900px) 92vw, (max-width: 1283px) 28vw, 345px"
        elif page == "book/index.html":
            sizes = "(max-width: 900px) 92vw, (max-width: 1283px) 36vw, 460px"
        return responsive(im, sizes)
    return IMG.sub(one, s)

for path, s in page_text.items():
    updated = image_tags(s, path)
    if path == ROOT / "stay" / "index.html":
        # Load the tiny mapping before the existing inline gallery controller.
        updated = re.sub(r'<script src="/assets/optimized/manifest\.js\?v=[^"]+"></script>', "", updated)
        marker = "<script>\n(function(){\nconst data="
        if marker not in updated:
            raise RuntimeError("Gallery controller marker missing")
        version = hashlib.sha256(json.dumps(manifest, sort_keys=True).encode()).hexdigest()[:12]
        updated = updated.replace(marker, f'<script src="/assets/optimized/manifest.js?v={version}"></script>' + marker, 1)
    if path == ROOT / "index.html":
        updated = re.sub(r"<!-- pp-hero-optimization:start -->.*?<!-- pp-hero-optimization:end -->", "", updated, flags=re.S)
        small, mobile, desktop, large = (pick(HERO, x) for x in (800, 1200, 1920, 2560))
        compact = "(max-width: 480px) and (max-resolution: 2dppx)"
        mobile_hd = "(max-width: 480px) and (resolution > 2dppx), (480px < width <= 760px)"
        hero = (
            '<!-- pp-hero-optimization:start -->'
            f'<link rel="preload" as="image" href="{small}" media="{compact}" fetchpriority="high">'
            f'<link rel="preload" as="image" href="{mobile}" media="{mobile_hd}" fetchpriority="high">'
            f'<link rel="preload" as="image" href="{desktop}" media="(760px < width <= 1600px)" fetchpriority="high">'
            f'<link rel="preload" as="image" href="{large}" media="(width > 1600px)" fetchpriority="high">'
            '<style>'
            f'#home .heroImage{{background-image:linear-gradient(90deg,rgba(9,28,23,.88),rgba(9,28,23,.57) 48%,rgba(9,28,23,.09)),url("{desktop}")}}'
            f'@media(max-width:760px){{#home .heroImage{{background-image:url("{mobile}")}}}}'
            f'@media {compact}{{#home .heroImage{{background-image:url("{small}")}}}}'
            f'@media(min-width:1601px){{#home .heroImage{{background-image:linear-gradient(90deg,rgba(9,28,23,.88),rgba(9,28,23,.57) 48%,rgba(9,28,23,.09)),url("{large}")}}}}'
            '</style><!-- pp-hero-optimization:end -->'
        )
        updated = updated.replace("</head>", hero + "</head>", 1)
    if updated != s:
        path.write_text(updated, encoding="utf-8")
(OUT / "manifest.js").write_text("window.ppImageVariants=" + json.dumps(manifest, separators=(",", ":"), ensure_ascii=True) + ";\n", encoding="utf-8")
print(f"Optimized {len(manifest)} original images; {len(keep)} derivatives; source {source_bytes:,} bytes; variants {variant_bytes:,} bytes (all resolutions combined).")
