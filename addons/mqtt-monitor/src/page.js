// Builds the MQTT monitor page from one day's journal (+ live state).
var MON = flow.get('MON'), live = flow.get('mon_live') || {};
var d = msg.mon_day, q = (msg.req && msg.req.query) || {};
var text = (msg.error || typeof msg.payload !== 'string') ? '' : msg.payload;
if (q.csv) {
  msg.headers = {'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="mqtt-' + MON.name + '-' + d + '.csv"'};
  msg.payload = text || 'time_ist,seq,event,ack_ms,note,payload\n';
  return msg;
}
var S = {acked_late:0, built:0, acked:0, acked_after_reconnect:0, not_acked:0, built_while_down:0, errors:0, starts:0, down_count:0, down_s:0, first_seq:null, last_seq:null, slowest_ack_ms:0};
var builtAt = {}, builtIdx = {}, builtDown = {}, acked = {}, noack = {}, downs = [], downStart = null, seqs = [], lastStart = -1;
function sec(t) { return Date.parse(t.replace(' ', 'T') + 'Z') / 1000; }
var lines = text.split('\n');
for (var i = 0; i < lines.length; i++) {
  var L = lines[i]; if (!L || L.indexOf('time') === 0) { continue; }
  var c = L.split(',', 5); if (c.length < 5) { continue; }
  var t = c[0], seq = parseInt(c[1], 10), ev = c[2], ms = parseInt(c[3], 10), note = c[4];
  if (ev === 'BUILT') { S.built++; builtAt[seq] = t; builtIdx[seq] = i; seqs.push(seq); if (note.indexOf('MQTT down') === 0) { S.built_while_down++; builtDown[seq] = true; }
    if (S.first_seq === null || seq < S.first_seq) { S.first_seq = seq; } if (S.last_seq === null || seq > S.last_seq) { S.last_seq = seq; } }
  else if (ev === 'ACK' && isFinite(seq)) { if (!acked[seq]) { S.acked++; if (note.indexOf('reconnect') >= 0) { S.acked_after_reconnect++; } if (note.indexOf('late ack') === 0) { S.acked_late++; } } acked[seq] = t; if (ms > S.slowest_ack_ms) { S.slowest_ack_ms = ms; } }
  else if (ev === 'NOACK') { noack[seq] = note; }
  else if (ev === 'ERROR') { S.errors++; }
  else if (ev === 'START') { S.starts++; lastStart = i; }
  else if (ev === 'MQTT_DOWN') { S.down_count++; downStart = t; }
  else if (ev === 'MQTT_UP' && downStart) { var ds = sec(t) - sec(downStart); S.down_s += ds; downs.push([downStart, t, ds]); downStart = null; }
}
if (downStart) { downs.push([downStart, 'still down', null]); }
var lost = [], waiting = 0, lostLinkUp = [];
for (var k = 0; k < seqs.length; k++) {
  var s = seqs[k];
  if (acked[s]) { continue; }
  var why;
  if (builtDown[s]) { why = 'MQTT down, message dropped'; }
  else if (noack[s]) { why = noack[s]; }
  else if (builtIdx[s] < lastStart) { why = 'Node-RED stopped before the ack (power cut or restart)'; }
  else if (Date.now() / 1000 - (sec(builtAt[s]) - MON.tz_min * 60) > MON.ack_wait_s + 30) { why = 'no ack recorded'; }
  else { waiting++; continue; }
  lost.push([s, builtAt[s], why]);
  if (!builtDown[s] && why.indexOf('Node-RED') !== 0) { lostLinkUp.push(s); }
}
S.not_acked = lost.length; S.waiting = waiting;
S.match = (S.built === S.acked + S.not_acked + S.waiting);
if (q.json) { msg.payload = {day: d, site: MON.name, summary: S, live: live}; return msg; }

function esc(x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
function row(a, cls) { return '<tr>' + a.map(function (x, n) { return '<td' + (cls && n === a.length - 1 ? ' class="' + cls + '"' : '') + '>' + esc(x) + '</td>'; }).join('') + '</tr>'; }
function kv(a, b) { return '<tr><td>' + esc(a) + '</td><td class="n">' + esc(b) + '</td></tr>'; }
function dur(x) { x = Math.round(x); return x < 60 ? x + ' s' : Math.floor(x / 60) + ' min ' + (x % 60) + ' s'; }
function card(color, title, big, small) { return '<div class="card" style="border-top-color:' + color + '"><div class="ct">' + esc(title) + '</div><div class="big">' + esc(big) + '</div><div class="sm">' + esc(small) + '</div></div>'; }
var days = [], now = Date.now(), today = new Date(now + MON.tz_min * 60000).toISOString().slice(0, 10).replace(/-/g, '');
for (var j = 0; j < 8; j++) { var dd = new Date(now - j * 86400000 + MON.tz_min * 60000).toISOString().slice(0, 10).replace(/-/g, ''); days.push('<a href="?d=' + dd + '"' + (dd === d ? ' class="cur"' : '') + '>' + dd.slice(6) + '/' + dd.slice(4, 6) + '</a>'); }
var updated = new Date(now + MON.tz_min * 60000).toISOString().slice(11, 19);
var link = live.up === true ? 'connected' : (live.up === false ? 'NOT connected' : 'not reported yet');
var linkSmall = S.down_count ? 'down ' + S.down_count + (S.down_count === 1 ? ' time, ' : ' times, ') + dur(S.down_s) : 'not down this day';
if (live.seq !== undefined) { linkSmall += ' | last seq ' + live.seq; }
var ackSmall = S.acked_after_reconnect + ' acked after a reconnect' + (S.acked_late ? ', ' + S.acked_late + ' acked late' : '');
var note = '';
if (lostLinkUp.length) {
  note = lostLinkUp.length + ' of the not acked messages were built while MQTT still showed connected ' +
    '(seq ' + lostLinkUp.slice(0, 6).join(', ') + (lostLinkUp.length > 6 ? ' ...' : '') + '). The link stalled before it showed as down; the table on the right shows which messages were hit.';
}
var html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
 '<meta http-equiv="refresh" content="30"><title>Message monitor ' + esc(MON.name) + '</title><style>' +
 'body{font-family:Arial,Helvetica,sans-serif;margin:0;background:#f5f6f8;color:#1f2937;font-size:14px}' +
 '.top{background:#1f2937;color:#fff;padding:10px 16px;display:flex;flex-wrap:wrap;gap:12px;align-items:center}' +
 '.top h1{font-size:20px;margin:0 14px 0 0}.top input,.top button{font-size:13px;padding:4px 8px;border:1px solid #ccc;border-radius:3px;background:#fff}' +
 '.upd{color:#f5b942;font-size:13px}.days{padding:8px 16px 0}.days a{margin-right:10px;color:#2563eb;text-decoration:none}.days a.cur{font-weight:bold;color:#111}' +
 '.wrap{padding:10px 16px}.cards{display:flex;flex-wrap:wrap;gap:12px}' +
 '.card{flex:1;min-width:190px;background:#fff;border:1px solid #d9dde3;border-top:4px solid #888;border-radius:4px;padding:8px 12px}' +
 '.ct{font-weight:bold}.big{font-size:24px;font-weight:bold;margin:2px 0}.sm{font-size:12px;color:#444}' +
 '.match{display:inline-block;margin:12px 0 4px;padding:5px 16px;border-radius:14px;font-weight:bold}.ok{background:#e6f4ea;color:#1e7b34}.no{background:#fdecea;color:#b3261e}' +
 '.cols{display:flex;flex-wrap:wrap;gap:24px}.left{flex:1;min-width:280px;max-width:540px}.right{flex:2;min-width:320px}' +
 'h2{font-size:16px;margin:14px 0 6px}table{border-collapse:collapse;width:100%;background:#fff}' +
 'td,th{padding:4px 8px;text-align:left;border-bottom:1px solid #e6e8eb}th{background:#eceef1}tr:nth-child(even) td{background:#f7f8fa}' +
 'td.n{text-align:right;font-weight:bold}td.why{color:#c0392b}.note{margin-top:14px;line-height:1.5}' +
 '.foot{margin-top:18px;border-top:1px solid #d9dde3;padding-top:8px;color:#666;font-size:12px;line-height:1.6}</style></head><body>' +
 '<div class="top"><h1>Message monitor, ' + esc(MON.name) + '</h1>' +
 '<label>Day <input type="date" id="day" value="' + d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6) + '"></label>' +
 '<button onclick="location.reload()">Refresh</button>' +
 '<button onclick="location=\'?d=' + d + '&csv=1\'">Download CSV</button>' +
 '<span class="upd">updated ' + updated + '</span></div>' +
 '<div class="days">' + days.join('') + ' | <a href="?d=' + d + '&json=1">JSON</a></div>' +
 '<div class="wrap"><div class="cards">' +
 card('#2b6cb0', 'Built ' + (d === today ? 'today' : 'this day'), S.built, S.first_seq === null ? 'no messages' : 'seq ' + S.first_seq + ' to ' + S.last_seq) +
 card('#2f855a', 'Acked by broker (QoS 1)', S.acked, ackSmall) +
 card('#c53030', 'Not acked', S.not_acked, 'lost or never sent') +
 card('#805ad5', 'MQTT link', link, linkSmall) +
 '</div>' +
 '<div class="match ' + (S.match ? 'ok' : 'no') + '">Built = acked + not acked + waiting: ' + S.built + ' = ' + S.acked + ' + ' + S.not_acked + ' + ' + S.waiting + ' ' + (S.match ? 'MATCH' : 'NO MATCH') + '</div>' +
 '<div class="cols"><div class="left"><h2>This day</h2><table>' +
 kv('Built', S.built) + kv('Acked by broker', S.acked) + kv('Acked after a reconnect (client resent it)', S.acked_after_reconnect) +
 kv('Acked late (after ' + MON.ack_wait_s + ' s, first marked not acked)', S.acked_late) + kv('Not acked', S.not_acked) +
 kv('Built while MQTT was down', S.built_while_down) + kv('Still waiting', S.waiting) +
 kv('Slowest ack', (S.slowest_ack_ms / 1000).toFixed(1) + ' s') + kv('Publish errors', S.errors) + kv('Node-RED starts', S.starts) +
 '</table>' + (note ? '<div class="note">' + esc(note) + '</div>' : '') + '</div>' +
 '<div class="right"><h2>Not acked (each message keeps its full payload in the CSV)</h2>' +
 (lost.length ? '<table><tr><th>Seq</th><th>Built</th><th>Why</th></tr>' + lost.slice(0, 300).map(function (x) { return row(x, 'why'); }).join('') + '</table>' + (lost.length > 300 ? '<p>First 300 shown; all are in the CSV.</p>' : '') : '<p>None.</p>') +
 '<h2>MQTT down</h2>' +
 (downs.length ? '<table style="max-width:560px"><tr><th>From</th><th>To</th><th>Seconds</th></tr>' + downs.map(function (x) { return row([x[0], x[1], x[2] === null ? '' : x[2]]); }).join('') + '</table>' : '<p>Not down this day.</p>') +
 '</div></div>' +
 '<div class="foot">Watch only: this page resends nothing and changes nothing in the message. Acked = the broker returned the QoS 1 ack.<br>' +
 'It does not prove the cloud platform stored the message. Times are the gateway clock (IST).</div></div>' +
 '<script>document.getElementById("day").onchange=function(){var v=this.value.replace(/-/g,"");if(v)location="?d="+v;};</script></body></html>';
msg.headers = {'Content-Type': 'text/html'};
msg.payload = html;
return msg;
