// Reads the seq file, then yesterday's and today's journal, then hands the result to MQTT QUEUE.
// Output 1 -> file in (read).  Output 2 -> MQTT QUEUE.
var VQ = flow.get('VQ');
if (!VQ) { node.warn('MQTT CHECK: config not loaded'); return null; }
function ymd(t) { return new Date(t + VQ.tz_min * 60000).toISOString().slice(0,10).replace(/-/g,''); }
function jfile(d) { return VQ.dir + 'mqtt-' + VQ.name + '-' + d + '.csv'; }
var now = Date.now();
var steps = [
  {k:'seqfile', f: VQ.dir + 'mqtt-' + VQ.name + '-seq.txt'},
  {k:'yday',    f: jfile(ymd(now - 86400000))},
  {k:'today',   f: jfile(ymd(now))}
];
if (msg.topic === '__vq_restore_start__') {
  context.set('R', {i:0, txt:{}});
  return [{filename: steps[0].f, vq_restore: steps[0].k}, null];
}
var R = context.get('R');
if (!R || msg.vq_restore === undefined) { return null; }
// file in sends the text; the catch node sends the same msg with msg.error when the file is missing
R.txt[msg.vq_restore] = (msg.error || typeof msg.payload !== 'string') ? '' : msg.payload;
R.i++;
if (R.i < steps.length) { context.set('R', R); return [{filename: steps[R.i].f, vq_restore: steps[R.i].k}, null]; }
context.set('R', null);

// ---- rebuild state from the journal ----
var lastSeq = parseInt(String(R.txt.seqfile).trim(), 10);
if (!isFinite(lastSeq)) { lastSeq = 0; }
var built = {}, done = {}, tries = {}, order = [];
function parse(text) {
  var lines = text.split('\n');
  for (var i = 0; i < lines.length; i++) {
    var L = lines[i]; if (!L || L.indexOf('time,') === 0) { continue; }
    var c = [], pos = 0;
    for (var k = 0; k < 6; k++) { var j = L.indexOf(',', pos); if (j < 0) { break; } c.push(L.slice(pos, j)); pos = j + 1; }
    if (c.length < 6) { continue; }
    var seq = parseInt(c[1], 10), ev = c[2], tr = parseInt(c[3], 10);
    if (!isFinite(seq)) { continue; }
    if (seq > lastSeq) { lastSeq = seq; }
    if (ev === 'BUILT') {
      var raw = L.slice(pos);
      if (raw.charAt(0) === '"') { raw = raw.slice(1, raw.length - 1).replace(/""/g, '"'); }
      var p = raw; try { p = JSON.parse(raw); } catch (e) {}
      var topic = c[5];
      if (!built[seq]) { order.push(seq); }
      built[seq] = {p: p, topic: topic, built: c[0]};
    } else if (ev === 'ACK' || ev === 'LOST') { done[seq] = true; }
    else if (ev === 'SENT' && isFinite(tr)) { if (!tries[seq] || tr > tries[seq]) { tries[seq] = tr; } }
  }
}
parse(R.txt.yday); parse(R.txt.today);
var pending = [];
order.sort(function (a, b) { return a - b; });
for (var n = 0; n < order.length; n++) {
  var s = order[n];
  if (!done[s] && built[s].topic) { pending.push({seq: s, topic: built[s].topic, p: built[s].p, tries: tries[s] || 0, built: built[s].built, sentAt: 0}); }
}
node.status({fill:'green', shape:'dot', text:'restored: next seq ' + (lastSeq + 1) + ', pending ' + pending.length});
return [null, {topic:'__vq_restore__', payload:{lastSeq: lastSeq, pending: pending}}];
