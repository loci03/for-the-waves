#!/usr/bin/env python3
"""Give the pictures out of a test result readable names.

  xcrun xcresulttool export attachments --path duo.xcresult --output-path raw/duo
  name-shots.py raw/duo shots duo      ->  shots/duo-play-01-shut-upright-466x678.png
"""
import json
import pathlib
import re
import shutil
import sys


def attachments(node):
    if isinstance(node, dict):
        if 'exportedFileName' in node:
            yield node
        for value in node.values():
            yield from attachments(value)
    elif isinstance(node, list):
        for value in node:
            yield from attachments(value)


def main(source, target, prefix):
    source, target = pathlib.Path(source), pathlib.Path(target)
    target.mkdir(parents=True, exist_ok=True)
    count = 0
    for item in attachments(json.loads((source / 'manifest.json').read_text())):
        exported = source / item['exportedFileName']
        name = pathlib.Path(item.get('suggestedHumanReadableName') or exported.name)
        # Xcode adds "_0_" and a long id to the name that the test chose.
        stem = re.sub(r'_\d+_[0-9A-Fa-f-]{36}$', '', name.stem)
        stem = re.sub(r'[^\w.-]+', '-', stem)
        new = target / f'{prefix}-{stem}{name.suffix or exported.suffix}'
        if new.exists():
            new = target / f'{prefix}-{stem}-{exported.stem[:8]}{new.suffix}'
        shutil.copyfile(exported, new)
        count += 1
    print(f'{count} files in {target}')


if __name__ == '__main__':
    main(*sys.argv[1:4])
