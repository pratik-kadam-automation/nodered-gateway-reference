# Tap rule lab

A single-page viewer to test furnace tap rules against gateway data and the handwritten log book. Open `index.html` through any web server (it loads `data.json` with fetch, so opening the file directly from disk will not work), for example `python3 -m http.server` in this folder.

What it does
- Plots furnace power (30 s samples) with the log-book taps and the taps the rule counted.
- Re-counts all four furnaces when a rule number changes, and scores count vs book (matched within 20 min, missed, extra, mistimed).
- Rules are a JavaScript port of the heat engine in the furnace CALC node (rule 3 + 4: power off after enough heat energy is a tap, withdrawn if power returns near full within the return window). Ideas A to D (failed restart, power cut while tapping, skip first restart sample, minimum gap) are switches that are NOT in the deployed CALC.

What was checked (PC only, not on a gateway)
- The deployed settings on this page give 124 counted for 122 book taps over 18 to 23 Dec 2026 (F4 to 21 Dec). The gateway counts on its own 30 s timing, so a result near the 0.90 return ratio can differ by one tap.
- Settings chosen while looking at these days are not an independent test. Only data the rule was never tuned on is.

Data
- `data.json` holds, per furnace, kW per 30 s (-1 = meters silent), the energy counted since start, and the book taps. `make_data.py` rebuilds it from gateway CSVs and a book-taps file.
- The book taps are the operators' handwritten times, read from photos of the log sheets; the sheet times can be a few minutes off the real tap.
