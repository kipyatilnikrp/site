"""Забирает посты из публичного канала Telegram в news.json и папку news/.
Список каждый раз строится заново, поэтому удалённое в канале пропадает и с сайта."""
import json, os, re, time, html, urllib.request
from html.parser import HTMLParser

CHANNEL = "dlasyta"
VOID = {"br", "img", "meta", "link", "input", "hr", "source", "wbr"}


class Node:
    def __init__(self, tag, attrs=None, parent=None):
        self.tag, self.attrs, self.parent, self.kids = tag, dict(attrs or []), parent, []

    def cls(self):
        return (self.attrs.get("class") or "").split()

    def walk(self):
        for k in self.kids:
            if isinstance(k, Node):
                yield k
                yield from k.walk()

    def find(self, name):
        return [n for n in self.walk() if name in n.cls()]


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = self.cur = Node("root")

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.cur)
        self.cur.kids.append(node)
        if tag not in VOID:
            self.cur = node

    def handle_startendtag(self, tag, attrs):
        self.cur.kids.append(Node(tag, attrs, self.cur))

    def handle_endtag(self, tag):
        node = self.cur
        while node is not self.root and node.tag != tag:
            node = node.parent
        if node is not self.root:
            self.cur = node.parent

    def handle_data(self, data):
        self.cur.kids.append(data)


def clean(node):
    """Текст поста: всё экранируется, остаются только простые теги и ссылки."""
    out = []
    for k in node.kids:
        if isinstance(k, str):
            out.append(html.escape(k))
        elif "emoji" in k.cls():
            out.append(re.sub(r"</?b>", "", clean(k)))
        elif k.tag == "br":
            out.append("<br>")
        elif k.tag == "a" and k.attrs.get("href", "").startswith(("http://", "https://")):
            out.append('<a href="%s" target="_blank" rel="noopener">%s</a>' % (html.escape(k.attrs["href"]), clean(k)))
        elif k.tag in ("b", "i", "u", "s", "code", "pre"):
            out.append("<%s>%s</%s>" % (k.tag, clean(k), k.tag))
        else:
            out.append(clean(k))
    return "".join(out)


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except Exception:
            if attempt == 2:
                raise
            time.sleep(3)


def parse(page):
    tree = Tree()
    tree.feed(page)
    if not tree.root.find("tgme_channel_info") and not tree.root.find("tgme_channel_history"):
        raise SystemExit("Telegram не отдал страницу канала, сайт не меняю")
    posts, ids = [], []
    for msg in tree.root.find("tgme_widget_message"):
        ref = msg.attrs.get("data-post", "")
        if "/" not in ref:
            continue
        pid = int(ref.split("/")[-1])
        ids.append(pid)
        if "service_message" in msg.cls():
            continue
        texts = msg.find("js-message_text")
        images = []
        for n in msg.find("tgme_widget_message_photo_wrap") + msg.find("tgme_widget_message_video_thumb"):
            m = re.search(r"background-image:url\('([^']+)'\)", n.attrs.get("style", ""))
            if m:
                images.append("https:" + m[1] if m[1].startswith("//") else m[1])
        date = next((n.attrs["datetime"] for n in msg.walk() if n.tag == "time" and "datetime" in n.attrs), None)
        video = bool(msg.find("tgme_widget_message_video_player"))
        if date and (texts or images or video):
            posts.append({"id": pid, "date": date, "html": clean(texts[0]) if texts else "",
                          "images": images, "video": video, "url": "https://t.me/" + ref})
    return posts, ids


def collect():
    all_posts, before = {}, None
    for _ in range(30):  # примерно 600 последних постов
        url = "https://t.me/s/" + CHANNEL + ("?before=%d" % before if before else "")
        posts, ids = parse(fetch(url).decode("utf-8", "replace"))
        all_posts.update({p["id"]: p for p in posts})
        if not ids or min(ids) <= 1 or (before and min(ids) >= before):
            break
        before = min(ids)
    return sorted(all_posts.values(), key=lambda p: p["id"], reverse=True)


def main():
    posts = collect()
    os.makedirs("news", exist_ok=True)
    for p in posts:
        local = []
        for i, url in enumerate(p["images"]):
            name = "news/%d_%d.jpg" % (p["id"], i)
            try:
                data = fetch(url)  # сначала качаем: иначе при ошибке останется пустой файл
                with open(name, "wb") as f:
                    f.write(data)
                local.append(name)
            except Exception as e:
                print("картинка не скачалась:", p["id"], e)
        p["images"] = local
    keep = {os.path.basename(name) for p in posts for name in p["images"]}
    for name in os.listdir("news"):  # папка приходит из кеша CI, убираем лишнее
        if name not in keep:
            os.remove(os.path.join("news", name))
    with open("news.json", "w", encoding="utf-8") as f:
        json.dump(posts, f, ensure_ascii=False)
    print("постов:", len(posts))


if __name__ == "__main__":
    main()
