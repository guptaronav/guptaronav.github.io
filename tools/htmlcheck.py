#!/usr/bin/env python3
"""Structural check over the built HTML.

This is not a conformance validator: it checks tag balance and nesting, duplicate
ids, heading order, and the attributes the site relies on. Run the W3C Nu
validator as well (see README) for full HTML conformance.

Run from the repo root:  python3 tools/htmlcheck.py
"""
from html.parser import HTMLParser
from pathlib import Path
import sys

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input",
        "link", "meta", "param", "source", "track", "wbr"}


class Checker(HTMLParser):
    def __init__(self, path: str) -> None:
        super().__init__(convert_charrefs=True)
        self.path = path
        self.stack: list[tuple[str, int]] = []
        self.ids: dict[str, int] = {}
        self.headings: list[tuple[int, int]] = []
        self.problems: list[str] = []
        self.in_script = False

    def fail(self, msg: str) -> None:
        self.problems.append(f"{self.path}:{self.getpos()[0]}: {msg}")

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        a = dict(attrs)
        if tag == "script":
            self.in_script = True
        if (el_id := a.get("id")):
            if el_id in self.ids:
                self.fail(f"duplicate id {el_id!r} (first at line {self.ids[el_id]})")
            self.ids[el_id] = self.getpos()[0]
        if tag == "img":
            for attr in ("alt", "width", "height"):
                if attr not in a:
                    self.fail(f"<img> without {attr}: {a.get('src')}")
        if tag == "a" and not a.get("href"):
            self.fail("<a> without href")
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self.headings.append((int(tag[1]), self.getpos()[0]))
        if tag not in VOID:
            self.stack.append((tag, self.getpos()[0]))

    def handle_endtag(self, tag: str) -> None:
        if tag == "script":
            self.in_script = False
        if tag in VOID:
            return
        if not self.stack:
            self.fail(f"</{tag}> with nothing open")
        elif self.stack[-1][0] != tag:
            open_tag, line = self.stack[-1]
            self.fail(f"</{tag}> closes <{open_tag}> opened at line {line}")
            self.stack.pop()
        else:
            self.stack.pop()

    def finish(self) -> list[str]:
        for tag, line in self.stack:
            self.fail(f"<{tag}> opened at line {line} never closed")
        levels = [lvl for lvl, _ in self.headings]
        if levels.count(1) != 1:
            self.fail(f"expected exactly one h1, found {levels.count(1)}")
        for (prev, _), (lvl, line) in zip(self.headings, self.headings[1:]):
            if lvl > prev + 1:
                self.problems.append(f"{self.path}:{line}: heading jumps h{prev} to h{lvl}")
        return self.problems


def main() -> int:
    files = sorted(Path("_site").rglob("*.html"))
    if not files:
        print("no built HTML found; run `node build.mjs` first")
        return 1
    problems: list[str] = []
    for f in files:
        c = Checker(str(f))
        c.feed(f.read_text(encoding="utf-8"))
        problems += c.finish()
    for p in problems:
        print(p)
    print(f"{len(files)} files checked, {len(problems)} problems")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
