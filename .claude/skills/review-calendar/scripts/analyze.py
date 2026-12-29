#!/usr/bin/env python3
"""Automatic review of a year's JSON calendars.

Usage: python3 -I analyze.py <year-folder> [year]

Read-only; changes nothing. Prints:
  1. every event, with the weekday of each date;
  2. structural problems (fields, dates outside the year, end before start, repeated IDs);
  3. files that look like copies of each other;
  4. text with leading or trailing whitespace;
  5. the same location spelled in different ways;
  6. services "from the 1st to the 4th week" that should be weekly;
  7. real conflicts: two one-off events at the same location, day and time.
     A one-off event on top of a fixed service is NOT a conflict (the event replaces the service).
"""
import datetime as dt
import glob
import json
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict

WD = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
DEPARTMENTS = {'MIS', 'JOV', 'SEN', 'INF', 'EBD', 'FAM', 'ASO', 'VAR'}
# Service names (Portuguese, accent-free) that always happen every week.
WEEKLY_NAMES = ('culto evangelistico', 'circulo de oracao')


def strip_accents(s):
    return unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()


def location_key(loc):
    if not loc:
        return '(no location)'
    s = strip_accents(loc).strip()
    s = s.replace('cede', 'sede').replace('conj.', 'conjunto').replace('conj;', 'conjunto')
    # Drop "congregação" and Portuguese prepositions so variants compare equal.
    s = re.sub(r'\b(congregacao|do|da|de|dos|das)\b', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def parse_date(s):
    return dt.date.fromisoformat(s[:10])


def wd(s):
    try:
        return WD[parse_date(s).weekday()]
    except Exception:
        return '??'


def recurring_occurrences(e, year):
    r = e.get('recurrence') or {}
    days = r.get('daysOfWeek') or []
    weeks = r.get('weekOfMonth') or []
    for m in range(1, 13):
        d = dt.date(year, m, 1)
        while d.month == m:
            js = (d.weekday() + 1) % 7  # 0 = Sunday, as in the app
            n = (d.day - 1) // 7 + 1     # n-th time this weekday appears in the month
            if js in days and (r.get('type') == 'weekly' or n in weeks
                              or (5 in weeks and (d + dt.timedelta(7)).month != d.month)):  # 5 = last
                yield d
            d += dt.timedelta(1)


def main():
    folder = sys.argv[1]
    year = int(sys.argv[2]) if len(sys.argv) > 2 else int(os.path.basename(os.path.normpath(folder)))
    files = sorted(glob.glob(os.path.join(folder, '*.json')))
    data = {}
    for f in files:
        name = os.path.basename(f)
        try:
            data[name] = json.load(open(f, encoding='utf-8'))
        except Exception as ex:
            print(f'!! {name}: invalid JSON: {ex}')

    print('=' * 70, '\n1. EVENTS\n' + '=' * 70)
    for name, d in data.items():
        print(f'\n== {name}  (exported {d.get("exportDate")}, metadata.year={(d.get("metadata") or {}).get("year")})')
        for e in d.get('events', []):
            if e.get('eventType') == 'meeting-event':
                s, en = e.get('startDate'), e.get('endDate')
                end = f' -> {en}({wd(en)})' if en and en != s else ''
                print(f'  ONE-OFF {s}({wd(s) if s else "-"}){end} h={e.get("hour")} '
                      f'loc={e.get("location")!r} dep={e.get("department")} name={e.get("name")!r}')
            else:
                print(f'  FIXED   {json.dumps(e.get("recurrence"), ensure_ascii=False)} h={e.get("time")} '
                      f'loc={e.get("location")!r} dep={e.get("department")} name={e.get("name")!r}')

    print('\n' + '=' * 70, '\n2. STRUCTURE\n' + '=' * 70)
    ids = Counter()
    for name, d in data.items():
        for k in ('version', 'exportDate', 'events', 'metadata'):
            if k not in d:
                print(f'  {name}: missing field {k}')
        if (d.get('metadata') or {}).get('year') not in (None, year):
            print(f'  {name}: metadata.year = {d["metadata"]["year"]}, expected {year}')
        for e in d.get('events', []):
            ids[e.get('id')] += 1
            label = f'{name}: {e.get("name")!r}'
            if not (e.get('name') or '').strip():
                print(f'  {label}: no name')
            dep = e.get('department')
            if dep and dep not in DEPARTMENTS:
                print(f'  {label}: unknown department {dep!r}')
            if e.get('eventType') == 'meeting-event':
                try:
                    s = parse_date(e['startDate'])
                    en = parse_date(e.get('endDate') or e['startDate'])
                    if s.year != year or en.year != year:
                        print(f'  {label}: date outside {year} ({e.get("startDate")} to {e.get("endDate")})')
                    if en < s:
                        print(f'  {label}: end date before start date')
                except Exception:
                    print(f'  {label}: invalid date ({e.get("startDate")!r}, {e.get("endDate")!r})')
                if not e.get('hour'):
                    print(f'  {label}: NO TIME')
                if not e.get('location'):
                    print(f'  {label}: NO LOCATION')
            elif e.get('eventType') == 'recurrent-worship':
                r = e.get('recurrence') or {}
                if not r.get('daysOfWeek'):
                    print(f'  {label}: recurrence without weekday')
                if r.get('type') == 'monthly' and not r.get('weekOfMonth'):
                    print(f'  {label}: monthly recurrence without week of month')
                if not e.get('location'):
                    print(f'  {label}: NO LOCATION')
                if not e.get('time'):
                    print(f'  {label}: NO TIME')
            else:
                print(f'  {label}: unknown eventType {e.get("eventType")!r}')
    for i, c in ids.items():
        if c > 1:
            print(f'  repeated ID {i} ({c} times)')

    print('\n' + '=' * 70, '\n3. SIMILAR FILES (possible copy)\n' + '=' * 70)
    sigs = {n: sorted((e.get('startDate') or json.dumps(e.get('recurrence'), sort_keys=True),
                       strip_accents(e.get('name') or '').strip()) for e in d.get('events', []))
            for n, d in data.items()}
    names = list(sigs)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            if sigs[a] and sigs[a] == sigs[b]:
                print(f'  {a} and {b} have the same events')

    print('\n' + '=' * 70, '\n4. EXTRA WHITESPACE\n' + '=' * 70)
    for name, d in data.items():
        n = sum(1 for e in d.get('events', []) for k in ('name', 'location')
                if isinstance(e.get(k), str) and e[k] != e[k].strip())
        if n:
            print(f'  {name}: {n} strings')

    print('\n' + '=' * 70, '\n5. SAME LOCATION SPELLED DIFFERENTLY\n' + '=' * 70)
    spellings = defaultdict(Counter)
    for name, d in data.items():
        for e in d.get('events', []):
            if e.get('location'):
                spellings[location_key(e['location'])][e['location']] += 1
    for k, v in sorted(spellings.items()):
        if len(v) > 1:
            print(f'  {k}: ' + ' / '.join(f'{g!r} ({c}x)' for g, c in v.items()))

    print('\n' + '=' * 70, '\n6. SERVICES THAT SHOULD BE WEEKLY\n' + '=' * 70)
    for name, d in data.items():
        for e in d.get('events', []):
            r = e.get('recurrence') or {}
            if (r.get('type') == 'monthly' and sorted(r.get('weekOfMonth') or []) == [1, 2, 3, 4]
                    and any(x in strip_accents(e.get('name') or '') for x in WEEKLY_NAMES)):
                print(f'  {name}: {e["name"].strip()} @ {e.get("location", "").strip()} '
                      f'(1st to 4th week -> change to weekly)')

    print('\n' + '=' * 70, '\n7. CONFLICTS BETWEEN ONE-OFF EVENTS (same location, day and time)\n' + '=' * 70)
    busy = defaultdict(list)
    for name, d in data.items():
        for e in d.get('events', []):
            if e.get('eventType') != 'meeting-event':
                continue
            try:
                s = parse_date(e['startDate'])
                en = parse_date(e.get('endDate') or e['startDate'])
            except Exception:
                continue
            x = s
            while x <= en:
                busy[(x, location_key(e.get('location')))].append((name, (e.get('name') or '').strip(), e.get('hour')))
                x += dt.timedelta(1)
    for (x, loc), v in sorted(busy.items()):
        if loc == '(no location)' or len(v) < 2:
            continue
        hours = Counter(h for _, _, h in v)
        if any(c > 1 for c in hours.values()):
            print(f'  {x.strftime("%d/%m")} ({WD[x.weekday()]}) {loc}: '
                  + ' ; '.join(f'{n} {h} [{f}]' for f, n, h in v))


if __name__ == '__main__':
    main()
