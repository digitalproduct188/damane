#!/usr/bin/env python3
"""Split sql/schema.sql into runnable parts (see the -- @part:N markers).

Writes:
  sql/01-tables.sql
  sql/02-functions.sql
  sql/03-security.sql

The full file stays canonical; the parts are generated from it so they can
never drift. Run after editing sql/schema.sql.
"""
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sql', 'schema.sql')

TITLES = {
    1: ('01-tables.sql', 'Part 1/3 - Types, tables, indexes'),
    2: ('02-functions.sql', 'Part 2/3 - Functions (orders, delivery, tracking)'),
    3: ('03-security.sql', 'Part 3/3 - Security (RLS) and storage'),
}


def main():
    text = open(SRC, encoding='utf-8').read()
    chunks = re.split(r'^-- @part:(\d+)\s*$', text, flags=re.M)
    # chunks = [header, '1', body1, '2', body2, '3', body3]
    parts = {}
    for i in range(1, len(chunks), 2):
        parts[int(chunks[i])] = chunks[i + 1].lstrip('\n')

    for n in sorted(parts):
        name, title = TITLES[n]
        body = parts[n].rstrip() + '\n'
        header = (
            '-- ============================================================\n'
            f'--  DAMANE | {title}\n'
            f'--  Generated from sql/schema.sql - do not edit by hand.\n'
            '-- ============================================================\n\n'
        )
        path = os.path.join(ROOT, 'sql', name)
        open(path, 'w', encoding='utf-8').write(header + body)
        lines = (header + body).count('\n')
        print(f'{name}: {lines} lines')


if __name__ == '__main__':
    main()
