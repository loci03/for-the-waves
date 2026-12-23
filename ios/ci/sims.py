#!/usr/bin/env python3
"""Pick simulators from simctl's own lists. Reads the JSON on standard input.

  xcrun simctl list devices available -j | sims.py device "iPhone 18 Pro" "iPhone 17"
      the id of the first named phone that exists, on the newest iOS it is installed for
  xcrun simctl list runtimes -j | sims.py runtime
      the build number of the newest iOS installed
"""
import json
import re
import sys


def version(text):
    return [int(part) for part in re.findall(r'\d+', text)]


def device(lists, names):
    for name in names:
        found = [
            (version(runtime.rsplit('.', 1)[-1]), item['udid'])
            for runtime, items in lists['devices'].items() if '.iOS-' in runtime
            for item in items if item['name'] == name and item.get('isAvailable', True)
        ]
        if found:
            return max(found)[1]
    return None


def newest_runtime(lists):
    # The iPhone Duo has its own iOS build, ending in "s". Every other phone, and the build tools, use the plain one.
    found = [
        (version(item['version']), not item['buildversion'].endswith('s'), item['buildversion'])
        for item in lists['runtimes'] if '.iOS-' in item['identifier'] and item.get('isAvailable', True)
    ]
    return max(found)[2] if found else None


if __name__ == '__main__':
    lists = json.load(sys.stdin)
    answer = newest_runtime(lists) if sys.argv[1] == 'runtime' else device(lists, sys.argv[2:])
    if not answer:
        sys.exit('No simulator found for: ' + ' '.join(sys.argv[1:]))
    print(answer)
