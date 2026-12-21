#!/usr/bin/env python3
"""Checks dates written in a draft ("2ª quarta de maio dia 05" = 2nd Wednesday of May, day 05).

Usage: python3 -I check_dates.py <year> <month> <ordinal> <weekday> <day>
  weekday: mon tue wed thu fri sat sun  (Portuguese also works: seg ter qua qui sex sab dom)
  ordinal: 1-5, or 0 if the draft did not say which week

Example: python3 -I check_dates.py 2027 5 2 wed 5

Shows, for the requested year and the previous year:
  - which weekday the written day falls on and which occurrence it is in the month;
  - which calendar grid row (weeks starting on Sunday) it sits in;
  - what the date would be if the written ordinal were right.
Used to find out whether the draft was written while looking at the wrong year's calendar.
"""
import calendar
import datetime as dt
import sys

WD = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
WD_PT = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']


def ordinal(n):
    return str(n) + {1: 'st', 2: 'nd', 3: 'rd'}.get(n, 'th')


def grid_row(d):
    first = d.replace(day=1)
    offset = (first.weekday() + 1) % 7  # empty cells before day 1 (grid starts on Sunday)
    return (d.day + offset - 1) // 7 + 1


def nth(year, month, wd, n):
    days = [d for d in range(1, calendar.monthrange(year, month)[1] + 1)
            if dt.date(year, month, d).weekday() == wd]
    return days[n - 1] if 0 < n <= len(days) else None


def parse_weekday(s):
    s = s.lower().replace('á', 'a')[:3]
    if s in WD:
        return WD.index(s)
    if s in WD_PT:
        return WD_PT.index(s)
    sys.exit(f'unknown weekday {s!r}; use {" ".join(WD)} or {" ".join(WD_PT)}')


def main():
    if len(sys.argv) < 6:
        sys.exit(__doc__)
    year, month, ord_n, weekday, day = sys.argv[1:6]
    year, month, ord_n, day = int(year), int(month), int(ord_n), int(day)
    wd = parse_weekday(weekday)
    for y in (year, year - 1):
        try:
            d = dt.date(y, month, day)
        except ValueError:
            print(f'{y}: day {day}/{month} does not exist')
            continue
        ok = 'OK' if d.weekday() == wd else 'WRONG WEEKDAY'
        if ord_n:
            target = nth(y, month, wd, ord_n)
            print(f'{y}: {day:02}/{month:02} is {WD[d.weekday()]} ({ok}); '
                  f'{ordinal((day - 1) // 7 + 1)} occurrence; {ordinal(grid_row(d))} calendar grid row; '
                  f'{ordinal(ord_n)} {WD[wd]} of the month = {target if target else "does not exist"}')
        else:
            print(f'{y}: {day:02}/{month:02} is {WD[d.weekday()]} ({ok})')


if __name__ == '__main__':
    main()
