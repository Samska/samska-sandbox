#!/usr/bin/env python3
"""Print a Markdown coverage summary for the backend and the web app (SS-143, information only).

Usage: coverage-summary.py [--backend backend/target/site/jacoco/jacoco.csv] [--web web/coverage/coverage-summary.json]
Either input may be missing; the section is then skipped. There is no threshold: the script never fails
because of a low number.
"""
import argparse
import csv
import json
import os
from collections import defaultdict

BACKEND_ROOT = "io.github.samska.sandbox"


def percent(covered: int, missed: int) -> str:
    total = covered + missed
    return "n/a" if total == 0 else f"{100 * covered / total:.1f}%"


def backend(path: str) -> list[str]:
    if not os.path.exists(path):
        return []
    modules = defaultdict(lambda: [0, 0, 0, 0])  # line covered, line missed, branch covered, branch missed
    with open(path, newline="") as handle:
        for row in csv.DictReader(handle):
            package = row["PACKAGE"]
            rest = package[len(BACKEND_ROOT) + 1 :] if package.startswith(BACKEND_ROOT + ".") else ""
            module = rest.split(".")[0] if rest else "(root)"
            counts = modules[module]
            counts[0] += int(row["LINE_COVERED"])
            counts[1] += int(row["LINE_MISSED"])
            counts[2] += int(row["BRANCH_COVERED"])
            counts[3] += int(row["BRANCH_MISSED"])
    lines = ["### Backend (JaCoCo)", "", "| Module | Lines | Branches |", "| --- | --- | --- |"]
    total = [0, 0, 0, 0]
    for module in sorted(modules):
        counts = modules[module]
        total = [a + b for a, b in zip(total, counts)]
        lines.append(f"| {module} | {percent(counts[0], counts[1])} | {percent(counts[2], counts[3])} |")
    lines.append(f"| **All** | **{percent(total[0], total[1])}** | **{percent(total[2], total[3])}** |")
    return lines + [""]


def web(path: str) -> list[str]:
    if not os.path.exists(path):
        return []
    with open(path) as handle:
        data = json.load(handle)
    folders = defaultdict(lambda: {"lines": [0, 0], "branches": [0, 0]})
    for name, entry in data.items():
        if name == "total":
            continue
        marker = "/src/"
        relative = name.split(marker, 1)[1] if marker in name else name
        folder = relative.split("/")[0] if "/" in relative else "(src)"
        for kind in ("lines", "branches"):
            folders[folder][kind][0] += entry[kind]["covered"]
            folders[folder][kind][1] += entry[kind]["total"] - entry[kind]["covered"]
    lines = ["### Web (Vitest, v8)", "", "| Folder | Lines | Branches |", "| --- | --- | --- |"]
    for folder in sorted(folders):
        counts = folders[folder]
        lines.append(
            f"| {folder} | {percent(*counts['lines'])} | {percent(*counts['branches'])} |"
        )
    total = data.get("total")
    if total:
        lines.append(f"| **All** | **{total['lines']['pct']}%** | **{total['branches']['pct']}%** |")
    return lines + [""]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--backend", default="backend/target/site/jacoco/jacoco.csv")
    parser.add_argument("--web", default="web/coverage/coverage-summary.json")
    args = parser.parse_args()
    output = ["## Coverage (information only, no threshold)", ""] + backend(args.backend) + web(args.web)
    print("\n".join(output))
