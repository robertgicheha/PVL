#!/usr/bin/env python3
"""Migrate posts, projects, reviews and images from the live WordPress site.

Usage (from the repo root):  python scripts/migrate_wordpress.py
Needs Pillow:                pip install pillow
Output: api/seed/wordpress.json and optimised WebP images in api/uploads/wp/
Safe to re-run: images already on disk are not downloaded again.
"""
import hashlib, html, io, json, re, sys, urllib.parse, urllib.request
from html.parser import HTMLParser
from pathlib import Path

from PIL import Image, ImageOps

SITE = "https://pawilventures.com"
ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "api" / "seed" / "wordpress.json"
IMG_DIR = ROOT / "api" / "uploads" / "wp"
WIDTHS = (640, 1280)


def fetch(url):
    parts = urllib.parse.urlsplit(url)
    url = urllib.parse.urlunsplit(parts._replace(path=urllib.parse.quote(parts.path, safe="/%")))
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (content-migration)"})
    with urllib.request.urlopen(req, timeout=90) as res:
        return res.read(), res.headers


def api_all(kind):
    items, page = [], 1
    while True:
        body, headers = fetch(f"{SITE}/wp-json/wp/v2/{kind}?per_page=100&page={page}")
        items += json.loads(body)
        if page >= int(headers.get("X-WP-TotalPages", 1)):
            return items
        page += 1


def local_image(url):
    """Download a site image, save 640px and 1280px WebP copies, return the 1280 path."""
    if not url or not url.startswith(SITE + "/wp-content/uploads/"):
        return None
    if not re.search(r"\.(jpe?g|png|webp)$", url, re.I):
        return None
    stem = re.sub(r"[^a-z0-9]+", "-", Path(url).stem.lower()).strip("-")[:60]
    name = f"{stem}-{hashlib.sha1(url.encode()).hexdigest()[:8]}"
    if not (IMG_DIR / f"{name}-1280.webp").exists():
        try:
            body, _ = fetch(url)
            im = ImageOps.exif_transpose(Image.open(io.BytesIO(body))).convert("RGB")
        except Exception as exc:  # keep going; report at the end
            print(f"  ! image failed {url}: {exc}", file=sys.stderr)
            return None
        for width in WIDTHS:
            copy = im.copy()
            copy.thumbnail((width, width * 2))
            copy.save(IMG_DIR / f"{name}-{width}.webp", "WEBP", quality=76, method=6)
    return f"/uploads/wp/{name}-1280.webp"


class Cleaner(HTMLParser):
    """Whitelist HTML: drops Elementor wrappers, demotes H1, localises images."""
    KEEP = {"h2", "h3", "h4", "p", "ul", "ol", "li", "a", "strong", "em", "b", "i",
            "blockquote", "table", "thead", "tbody", "tr", "th", "td", "br", "img"}
    SKIP = {"style", "script", "noscript", "svg", "form", "iframe", "video", "button"}

    def __init__(self, title, slug_map):
        super().__init__(convert_charrefs=True)
        self.out, self.skip, self.title, self.slug_map = [], 0, title, slug_map
        self.images = []

    def handle_starttag(self, tag, attrs):
        if tag in self.SKIP:
            self.skip += 1
            return
        if self.skip:
            return
        tag = "h2" if tag == "h1" else tag
        if tag not in self.KEEP:
            return
        a = dict(attrs)
        if tag == "img":
            src = a.get("data-src") or a.get("data-lazy-src") or a.get("src")
            local = local_image(src)
            if local:
                self.images.append(local)
                alt = a.get("alt") or self.title
                self.out.append(f'<img src="{local}" alt="{html.escape(alt, quote=True)}" loading="lazy">')
        elif tag == "a":
            href = rewrite_link(a.get("href", ""), self.slug_map)
            self.out.append(f'<a href="{html.escape(href, quote=True)}">' if href else "<a>")
        else:
            self.out.append(f"<{tag}>")

    def handle_endtag(self, tag):
        if tag in self.SKIP:
            self.skip = max(0, self.skip - 1)
            return
        tag = "h2" if tag == "h1" else tag
        if not self.skip and tag in self.KEEP and tag not in ("br", "img"):
            self.out.append(f"</{tag}>")

    def handle_data(self, data):
        if not self.skip:
            self.out.append(html.escape(data, quote=False))


def rewrite_link(href, slug_map):
    if not href or href == "#":
        return ""
    if href.startswith(("mailto:", "tel:")):
        return href
    if href.startswith(SITE) or href.startswith("/"):
        path = urllib.parse.urlsplit(href).path.rstrip("/") or "/"
        return slug_map.get(path, path)
    return href if href.startswith("http") else ""


def clean(raw, title, slug_map):
    cleaner = Cleaner(title, slug_map)
    cleaner.feed(raw)
    text = "".join(cleaner.out)
    text = re.sub(r"[ \t\r\f\v]+", " ", text)
    text = re.sub(r"<a(?: [^>]*)?>\s*</a>", "", text)
    for _ in range(3):
        text = re.sub(r"<(p|h2|h3|h4|li|ul|ol|strong|b|em)>\s*(<br>\s*)*</\1>", "", text)
    text = re.sub(r"\s*\n\s*", "\n", text).strip()
    text = re.sub(r"[Ww]ater [Pp]roofing", lambda m: "Waterproofing" if m[0][0] == "W" else "waterproofing", text)
    return text, cleaner.images


def plain(markup):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", markup))).strip()


def excerpt(markup, limit=180):
    paragraphs = re.findall(r"<p>(.*?)</p>", markup, re.S)
    text = plain(next((p for p in paragraphs if len(plain(p)) > 60), markup))
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0].rstrip(",.;:") + "…"


SERVICE_RULES = [
    ("waterproofing", r"waterproof|roof|leak|basement|gutter"),
    ("interior-design", r"interior|showroom|fit-?out|smart home"),
    ("renovations-alterations", r"renovat|maintenance|godown"),
    ("civil-engineering", r"civil|steel"),
    ("construction-management", r"management|procurement|permit|regulation|bill of quantities|boq"),
    ("land-development", r"land"),
]


def service_for(title):
    for slug, pattern in SERVICE_RULES:
        if re.search(pattern, title, re.I):
            return slug
    return "building-contractor"


def category_for(title):
    for label, pattern in [
        ("Costs & Budgeting", r"cost|afford|procurement|quantities|boq"),
        ("Waterproofing", r"waterproof"),
        ("Interior Design", r"interior|showroom|fit-?out|smart home"),
        ("Permits & Compliance", r"permit|regulation|compliance"),
        ("Renovation & Maintenance", r"renovat|maintenance"),
    ]:
        if re.search(pattern, title, re.I):
            return label
    return "Construction Guides"


# Taken from each project's title. Left blank where the title names no place.
COUNTIES = [("Nairobi", r"nairobi|kasarani|muumbi"), ("Kajiado", r"kitengela|kajiado|bilsil"),
            ("Kiambu", r"thika|tatu city"), ("Machakos", r"mitaboni"),
            ("Trans Nzoia", r"kitale|trans nzoia"), ("Nakuru", r"naivasha"), ("Nyamira", r"nyamira")]


# Only stages the project page itself states. Never assume a project is completed:
# Pawil confirms the rest in the dashboard.
STATED_STAGES = {"retail-shop-renovation-hazina-trade-centre-nairobi": "ongoing",
                 "homelux-lifestyle-shop-fit-out-nairobi": "proposed"}


def project_stage(slug, proposed):
    return STATED_STAGES.get(slug) or ("proposed" if proposed else "unconfirmed")


def meta(item):
    y = item.get("yoast_head_json") or {}
    return html.unescape(y.get("description") or "")


def trim(text, limit):
    return text if len(text) <= limit else text[:limit - 1].rsplit(" ", 1)[0].rstrip(" ,|-–—:") + "…"


def main():
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    print("Reading WordPress API…")
    posts, projects, media, pages = (api_all(k) for k in ("posts", "projects", "media", "pages"))
    try:
        terms = {t["id"]: html.unescape(t["name"]) for t in api_all("project-category")}
    except Exception:
        terms = {}
    media_by_id = {m["id"]: m for m in media}

    slug_map = {"/about-us": "/about", "/contact-us": "/contact", "/all-projects": "/projects",
                "/our-services": "/services", "/our-team": "/team", "/faq": "/faq"}
    service_paths = {"building-contractor": "building-contractor", "civil-engineering": "civil-engineering",
                     "construction-management": "construction-management",
                     "interior-design-nairobi": "interior-design", "land-development-kenya": "land-development",
                     "renovations-alterations-nairobi": "renovations-alterations",
                     "waterproofing-solutions-kenya": "waterproofing"}
    for old, new in service_paths.items():
        slug_map[f"/our-services/{old}"] = f"/services/{new}"
    for p in posts:
        slug_map[f"/{p['slug']}"] = f"/blog/{p['slug']}"

    def featured(item):
        m = media_by_id.get(item.get("featured_media"))
        return local_image(m["source_url"]) if m else None

    out_posts, out_projects = [], []
    for p in posts:
        title = html.unescape(p["title"]["rendered"])
        title = re.sub(r"[Ww]ater [Pp]roofing", "Waterproofing", title)
        print(" post:", p["slug"])
        body, images = clean(p["content"]["rendered"], title, slug_map)
        image = featured(p) or (images[0] if images else None)
        out_posts.append({
            "slug": p["slug"], "title": title, "body": body, "excerpt": excerpt(body),
            "image": image, "image_alt": title, "category": category_for(title),
            "tags": [], "service_slug": service_for(title),
            "publish_at": p["date_gmt"].replace("T", " "),
            "seo_title": trim(title, 60), "seo_description": trim(meta(p) or excerpt(body), 155),
        })

    for p in projects:
        title = html.unescape(p["title"]["rendered"])
        print(" project:", p["slug"])
        body, images = clean(p["content"]["rendered"], title, slug_map)
        image = featured(p)
        gallery = [local_image(m["source_url"]) for m in media
                   if m.get("post") == p["id"] and m.get("media_type") == "image"][:8]
        gallery = [g for g in dict.fromkeys(gallery + images) if g and g != image]
        if not image and gallery:
            image = gallery.pop(0)
        cats = [terms.get(i) for i in p.get("project-category", []) if terms.get(i)]
        proposed = re.search(r"propos|design", title, re.I) or "Designs" in cats
        out_projects.append({
            "slug": p["slug"], "title": title, "body": body, "excerpt": excerpt(body),
            "image": image, "image_alt": title, "gallery": gallery,
            "category": cats[0] if cats else "Building Construction",
            "county": next((c for c, rx in COUNTIES if re.search(rx, title, re.I)), None),
            "project_status": project_stage(p["slug"], proposed),
            "publish_at": p["date_gmt"].replace("T", " "),
            "seo_title": trim(title, 60), "seo_description": trim(meta(p) or excerpt(body) or title, 155),
        })

    old_urls = [urllib.parse.urlsplit(x["link"]).path for x in posts + projects + pages]
    OUT_JSON.write_text(json.dumps({"posts": out_posts, "projects": out_projects, "old_urls": old_urls},
                                   ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Done: {len(out_posts)} posts, {len(out_projects)} projects, "
          f"{len(list(IMG_DIR.glob('*-1280.webp')))} images -> {OUT_JSON}")


if __name__ == "__main__":
    main()
