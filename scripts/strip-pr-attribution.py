#!/usr/bin/env python3
"""Remove tool attribution lines from a pull request body (SS-109).

Reads the body on stdin and writes the cleaned body to stdout.
"""
import re
import sys

PATTERNS = [
    re.compile(r"<!--\s*claude-projects-attribution.*?-->", re.I),
    re.compile(r"^_?Requested by\b.*$", re.I),
    re.compile(r"^.*Generated (by|with) .*Claude Code.*$", re.I),
    re.compile(r"^\s*https?://claude\.ai/code\S*\s*$", re.I),
]


def clean(body: str) -> str:
    body = body.replace("\r\n", "\n")
    for pattern in PATTERNS[:1]:
        body = pattern.sub("", body)
    lines = [line for line in body.split("\n") if not any(p.search(line) for p in PATTERNS[1:])]
    # Drop trailing blank lines and a dangling horizontal rule left by the footer.
    while lines and lines[-1].strip() in ("", "---"):
        lines.pop()
    while lines and lines[0].strip() == "":
        lines.pop(0)
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    sys.stdout.write(clean(sys.stdin.read()))
