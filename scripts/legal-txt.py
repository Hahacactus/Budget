"""Testo semplice di un documento legale, per il revisore e per l'archivio dei
Termini (docs/termini-archivio/). Legge una pagina del sito costruito
(`npm run build:site` → .site-out/it/termini.html) o un indirizzo https.

uso: python3 scripts/legal-txt.py <file.html | url> <file.txt>

Titoli e paragrafi separati da una riga vuota, voci con «- », tabelle in
Markdown (con la riga di separazione dopo l'intestazione)."""
import sys, urllib.request
from html.parser import HTMLParser

src, out = sys.argv[1:3]
if src.startswith("http"):
    req = urllib.request.Request(src, headers={"User-Agent": "Mozilla/5.0"})
    html = urllib.request.urlopen(req).read().decode("utf-8")
else:
    html = open(src, encoding="utf-8").read()

BLOCK = {"h1", "h2", "h3", "p", "li"}


class P(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = 0  # dentro <article>
        self.blocks = []
        self.cur = None
        self.cells = None
        self.head = False  # la riga ha celle <th>
        self.rows = 0  # righe della tabella in corso
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag == "article":
            self.depth += 1
            return
        if not self.depth:
            return
        if tag in ("script", "style"):
            self.skip += 1
        if tag == "table":
            self.rows = 0
        elif tag == "tr":
            self.cells, self.head = [], False
        elif tag in ("td", "th") and self.cells is not None:
            self.cells.append("")
            self.head = self.head or tag == "th"
        elif tag in BLOCK:
            self.cur = {"tag": tag, "text": ""}
        elif tag == "br" and self.cur is not None:
            self.cur["text"] += " "

    def handle_endtag(self, tag):
        if tag == "article":
            self.depth -= 1
            return
        if not self.depth:
            return
        if tag in ("script", "style"):
            self.skip -= 1
        if tag == "tr" and self.cells is not None:
            row = "| " + " | ".join(" ".join(c.split()) for c in self.cells) + " |"
            if self.rows and self.blocks:
                self.blocks[-1] += "\n" + row  # le righe di una tabella stanno unite
            else:
                self.blocks.append(row)
            if self.head and not self.rows:
                self.blocks[-1] += "\n|" + "---|" * len(self.cells)
            self.rows += 1
            self.cells = None
        elif tag in BLOCK and self.cur is not None and self.cur["tag"] == tag:
            t = " ".join(self.cur["text"].split())
            if t:
                self.blocks.append(("- " if tag == "li" else "") + t)
            self.cur = None

    def handle_data(self, data):
        if not self.depth or self.skip:
            return
        if self.cells is not None and self.cells:
            self.cells[-1] += data
        elif self.cur is not None:
            self.cur["text"] += data


p = P()
p.feed(html)
if not p.blocks:
    sys.exit(f"nessun <article> in {src}")
open(out, "w", encoding="utf-8").write("\n\n".join(p.blocks) + "\n")
