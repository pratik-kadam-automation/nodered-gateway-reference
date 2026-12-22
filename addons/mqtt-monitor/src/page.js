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
var builtAt = {}, builtIdx = {}, acked = {}, noack = {}, downs = [], downStart = null, seqs = [], lastStart = -1;
function sec(t) { return Date.parse(t.replace(' ', 'T') + 'Z') / 1000; }
var lines = text.split('\n');
for (var i = 0; i < lines.length; i++) {
  var L = lines[i]; if (!L || L.indexOf('time') === 0) { continue; }
  var c = L.split(',', 5); if (c.length < 5) { continue; }
  var t = c[0], seq = parseInt(c[1], 10), ev = c[2], ms = parseInt(c[3], 10), note = c[4];
  if (ev === 'BUILT') { S.built++; builtAt[seq] = t; builtIdx[seq] = i; seqs.push(seq); if (note.indexOf('MQTT down') === 0) { S.built_while_down++; }
    if (S.first_seq === null || seq < S.first_seq) { S.first_seq = seq; } if (S.last_seq === null || seq > S.last_seq) { S.last_seq = seq; } }
  else if (ev === 'ACK' && isFinite(seq)) { if (!acked[seq]) { S.acked++; if (note.indexOf('reconnect') >= 0) { S.acked_after_reconnect++; } if (note.indexOf('late ack') === 0) { S.acked_late++; } } acked[seq] = t; if (ms > S.slowest_ack_ms) { S.slowest_ack_ms = ms; } }
  else if (ev === 'NOACK') { noack[seq] = t + ' ' + note; }
  else if (ev === 'ERROR') { S.errors++; }
  else if (ev === 'START') { S.starts++; lastStart = i; }
  else if (ev === 'MQTT_DOWN') { S.down_count++; downStart = t; }
  else if (ev === 'MQTT_UP' && downStart) { var ds = sec(t) - sec(downStart); S.down_s += ds; downs.push([downStart, t, ds]); downStart = null; }
}
if (downStart) { downs.push([downStart, 'still down', null]); }
var lost = [], waiting = 0;
for (var k = 0; k < seqs.length; k++) {
  var s = seqs[k];
  if (acked[s]) { continue; }
  if (noack[s]) { lost.push([s, builtAt[s], noack[s]]); }
  else if (builtIdx[s] < lastStart) { lost.push([s, builtAt[s], 'Node-RED stopped before the ack (power cut or restart)']); }
  else if (Date.now() / 1000 - (sec(builtAt[s]) - MON.tz_min * 60) > MON.ack_wait_s + 30) { lost.push([s, builtAt[s], 'no ack recorded']); }
  else { waiting++; }
}
S.not_acked = lost.length; S.waiting = waiting;
S.match = (S.built === S.acked + S.not_acked + S.waiting);
if (q.json) { msg.payload = {day: d, site: MON.name, summary: S, live: live}; return msg; }

function esc(x) { return String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;'); }
function row(a) { return '<tr><td>' + a.map(esc).join('</td><td>') + '</td></tr>'; }
var days = [], now = Date.now();
for (var j = 0; j < 8; j++) { var dd = new Date(now - j * 86400000 + MON.tz_min * 60000).toISOString().slice(0,10).replace(/-/g,''); days.push('<a href="?d=' + dd + '"' + (dd === d ? ' style="font-weight:bold"' : '') + '>' + dd.slice(6) + '/' + dd.slice(4,6) + '</a>'); }
var html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
 '<meta http-equiv="refresh" content="30"><title>MQTT monitor ' + esc(MON.name) + '</title><style>body{font-family:sans-serif;margin:10px;font-size:14px}' +
 'table{border-collapse:collapse;margin:6px 0}td,th{border:1px solid #bbb;padding:3px 7px;text-align:left}.ok{color:#080;font-weight:bold}.bad{color:#c00;font-weight:bold}a{margin-right:8px}</style></head><body>' +
 '<h3>MQTT monitor, ' + esc(MON.name) + ', ' + d.slice(6) + '/' + d.slice(4,6) + '/' + d.slice(0,4) + '</h3><div>' + days.join('') + ' | <a href="?d=' + d + '&csv=1">download CSV</a> <a href="?d=' + d + '&json=1">JSON</a></div>' +
 '<h4>Now</h4><table>' + row(['MQTT', live.up === true ? 'connected' : (live.up === false ? 'NOT connected' : 'not reported yet')]) +
 row(['Last seq', live.seq === undefined ? '-' : live.seq]) + row(['Waiting for ack', live.waiting === undefined ? '-' : live.waiting]) + '</table>' +
 '<h4>This day</h4><table>' + row(['Built (seq ' + (S.first_seq === null ? '-' : S.first_seq + ' to ' + S.last_seq) + ')', S.built]) +
 row(['Acked by AWS (QoS 1)', S.acked]) + row(['Acked after a reconnect (MQTT client resent it)', S.acked_after_reconnect]) + row(['Acked late (after 60 s, first marked NOACK)', S.acked_late]) +
 row(['NOT acked (lost or never sent)', S.not_acked]) + row(['Built while MQTT was down', S.built_while_down]) + row(['Still waiting', S.waiting]) +
 row(['Slowest ack', S.slowest_ack_ms + ' ms']) + row(['Publish errors', S.errors]) + row(['Node-RED starts', S.starts]) +
 row(['MQTT down', S.down_count + ' times, ' + Math.round(S.down_s / 60) + ' min']) + '</table>' +
 '<p>Built = acked + not acked + waiting: <span class="' + (S.match ? 'ok">MATCH' : 'bad">NO MATCH') + '</span></p>' +
 (lost.length ? '<h4>Not acked</h4><table><tr><th>Seq</th><th>Built</th><th>Why</th></tr>' + lost.slice(0, 300).map(row).join('') + '</table>' : '') +
 (downs.length ? '<h4>MQTT down</h4><table><tr><th>From</th><th>To</th><th>Seconds</th></tr>' + downs.map(function (x) { return row([x[0], x[1], x[2] === null ? '' : x[2]]); }).join('') + '</table>' : '') +
 '<p style="color:#777">Watch only: this page does not resend anything. Acked = AWS IoT returned the QoS 1 ack. It does not prove FAQTIS stored the message. Times are the gateway clock (IST). The full message of every seq is in the CSV.</p></body></html>';
msg.headers = {'Content-Type': 'text/html'};
msg.payload = html;
return msg;
