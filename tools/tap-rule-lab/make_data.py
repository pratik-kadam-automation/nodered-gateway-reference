"""Build data.json for the tap rule lab from furnace gateway CSVs and a book-taps file.

Usage: python3 make_data.py book_taps.json out.json first_day csv1 csv2 ...
  book_taps.json : {"F1": ["2026-12-18 08:00", ...], "F2": [...]}  (taps written in the log book, 24 h)
  first_day      : the day the data starts, e.g. 2026-12-18 (the page expects 6 days; change N in index.html for other lengths)
  csv            : gateway CSV rows: furnace,time,tk,kw_total,kw_m1,kw_m2,kwh_m1,kwh_m2,i_total,machine_on,batch_run,batch_kwh,batches_done
Output per furnace: kw (one value per 30 s, -1 = meters silent) and acc (energy counted since start, kWh;
a counter jump over 100 kWh or a decrease is ignored, same guard as the CALC node).
"""
import sys, json, csv
from datetime import datetime
book = json.load(open(sys.argv[1])); out_path = sys.argv[2]; day0 = sys.argv[3]; files = sys.argv[4:]
t0 = datetime.strptime(day0 + ' 00:00:00', '%Y-%m-%d %H:%M:%S'); DAYS = 6; N = DAYS * 2880
rows = {}
for fn in files:
    for r in csv.DictReader(open(fn)):
        rows.setdefault(r['furnace'], []).append(r)
out = {'t0': day0 + ' 00:00', 'step': 30, 'F': {}, 'book': book}
for F, R in rows.items():
    kw = [-1] * N; ac = [0] * N; slot = {}
    for r in R:
        s = int((datetime.strptime(r['time'], '%Y-%m-%d %H:%M:%S') - t0).total_seconds() // 30)
        if 0 <= s < N: slot[s] = r
    acc = 0.0; last = None; held = 0
    for s in range(N):
        r = slot.get(s)
        if r is None or r['kw_total'] == '':
            ac[s] = held; continue
        kw[s] = int(round(float(r['kw_total'])))
        if r['kwh_m1'] != '' and r['kwh_m2'] != '':
            k = float(r['kwh_m1']) + float(r['kwh_m2'])
            if last is not None and 0 < k - last <= 100: acc += k - last
            last = k
        held = int(round(acc)); ac[s] = held
    out['F'][F] = {'kw': kw, 'acc': ac}
json.dump(out, open(out_path, 'w'), separators=(',', ':'))
