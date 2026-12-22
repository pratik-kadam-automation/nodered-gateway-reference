// Builds the MQTT check page from one day's journal (+ live state).
var VQ = flow.get('VQ'), live = flow.get('vq_live') || {};
var d = msg.vq_day, q = (msg.req && msg.req.query) || {};
var text = (msg.error || typeof msg.payload !== 'string') ? '' : msg.payload;
if (q.csv) {
  msg.headers = {'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="mqtt-' + VQ.name + '-' + d + '.csv"'};
  msg.payload = text || 'time_ist,seq,event,tries,ack_ms,note,payload\n';
  return msg;
}
var S = {client_resends:0, built:0, acked:0, sends:0, resends:0, max_tries:0, lost:0, dup:0, errors:0, starts:0, down_count:0, down_s:0, first_seq:null, last_seq:null};
var builtAt = {}, ackAt = {}, ackTries = {}, lostSeq = {}, reason = {}, seqs = [], downs = [], downStart = null;
function sec(t) { return Date.parse(t.replace(' ', 'T') + 'Z') / 1000; }
var lines = text.split('\n');
for (var i = 0; i < lines.length; i++) {
  var L = lines[i]; if (!L || L.indexOf('time') === 0) { continue; }
  var c = L.split(',', 6); if (c.length < 6) { continue; }
  var t = c[0], seq = parseInt(c[1], 10), ev = c[2], tr = parseInt(c[3], 10);
  if (ev === 'BUILT') { S.built++; builtAt[seq] = t; seqs.push(seq);
    if (S.first_seq === null || seq < S.first_seq) { S.first_seq = seq; }
    if (S.last_seq === null || seq > S.last_seq) { S.last_seq = seq; } }
  else if (ev === 'SENT') { S.sends++; if (tr > 1) { S.resends++; reason[seq] = c[5]; } if (tr > S.max_tries) { S.max_tries = tr; } }
  else if (ev === 'ACK') { if (!ackAt[seq]) { S.acked++; if (c[5].indexOf('reconnect') >= 0) { S.client_resends++; } } ackAt[seq] = t; ackTries[seq] = tr; }
  else if (ev === 'LOST') { S.lost++; lostSeq[seq] = true; }
  else if (ev === 'DUP') { S.dup++; }
  else if (ev === 'ERROR') { S.errors++; }
  else if (ev === 'START') { S.starts++; }
  else if (ev === 'MQTT_DOWN') { S.down_count++; downStart = t; }
  else if (ev === 'MQTT_UP' && downStart) { var ds = sec(t) - sec(downStart); S.down_s += ds; downs.push([downStart, t, ds]); downStart = null; }
}
if (downStart) { downs.push([downStart, 'still down', null]); }
var waiting = [], gaps = 0;
seqs.sort(function (a, b) { return a - b; });
for (var k = 0; k < seqs.length; k++) {
  if (k > 0 && seqs[k] - seqs[k-1] > 1) { gaps += seqs[k] - seqs[k-1] - 1; }
  if (!ackAt[seqs[k]] && !lostSeq[seqs[k]]) { waiting.push(seqs[k]); }
}
S.waiting = waiting.length; S.seq_gaps = gaps;
S.match = (S.built === S.acked + S.waiting + S.lost) && gaps === 0;
if (q.json) { msg.payload = {day: d, site: VQ.name, summary: S, live: live}; return msg; }

function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;'); }
function row(a) { return '<tr><td>' + a.map(esc).join('</td><td>') + '</td></tr>'; }
var days = [], now = Date.now();
for (var j = 0; j < 8; j++) { var dd = new Date(now - j * 86400000 + VQ.tz_min * 60000).toISOString().slice(0,10).replace(/-/g,''); days.push('<a href="?d=' + dd + '"' + (dd === d ? ' style="font-weight:bold"' : '') + '>' + dd.slice(6) + '/' + dd.slice(4,6) + '</a>'); }
var multi = [];
for (var s2 in reason) { if (reason.hasOwnProperty(s2)) { multi.push(row([s2, builtAt[s2] || '', ackTries[s2] || '-', ackAt[s2] || (lostSeq[s2] ? 'LOST' : 'waiting'), reason[s2]])); } }
var html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
 '<meta http-equiv="refresh" content="30"><title>MQTT check ' + esc(VQ.name) + '</title><style>body{font-family:sans-serif;margin:10px;font-size:14px}' +
 'table{border-collapse:collapse;margin:6px 0}td,th{border:1px solid #bbb;padding:3px 7px;text-align:left}.ok{color:#080;font-weight:bold}.bad{color:#c00;font-weight:bold}a{margin-right:8px}</style></head><body>' +
 '<h3>MQTT check, ' + esc(VQ.name) + ', ' + d.slice(6) + '/' + d.slice(4,6) + '/' + d.slice(0,4) + '</h3><div>' + days.join('') + ' | <a href="?d=' + d + '&csv=1">download CSV</a> <a href="?d=' + d + '&json=1">JSON</a></div>' +
 '<h4>Now</h4><table>' + row(['MQTT', live.up === true ? 'connected' : (live.up === false ? 'NOT connected' : 'not reported yet')]) + row(['Last seq built', live.seq === undefined ? '-' : live.seq]) +
 row(['Waiting for ack', live.pending === undefined ? '-' : live.pending]) + row(['Oldest waiting', (live.oldest_s || 0) + ' s']) + row(['Tries on message in flight', live.tries || 0]) + '</table>' +
 '<h4>This day</h4><table>' + row(['Built (seq ' + (S.first_seq === null ? '-' : S.first_seq + ' to ' + S.last_seq) + ')', S.built]) +
 row(['Acked by broker', S.acked]) + row(['Still waiting', S.waiting]) + row(['Lost (queue full)', S.lost]) +
 row(['Send attempts', S.sends]) + row(['Our resends (tries > 1)', S.resends]) + row(['Acked after a reconnect (MQTT client resent it itself)', S.client_resends]) + row(['Most tries on one message', S.max_tries]) +
 row(['Second acks (duplicate at broker)', S.dup]) + row(['Publish errors', S.errors]) + row(['Missing seq numbers', S.seq_gaps]) +
 row(['Node-RED starts', S.starts]) + row(['MQTT down', S.down_count + ' times, ' + Math.round(S.down_s / 60) + ' min']) + '</table>' +
 '<p>Built = acked + waiting + lost, no missing seq: <span class="' + (S.match ? 'ok">MATCH' : 'bad">NO MATCH') + '</span></p>' +
 (downs.length ? '<h4>MQTT down</h4><table><tr><th>From</th><th>To</th><th>Seconds</th></tr>' + downs.map(function (x) { return row([x[0], x[1], x[2] === null ? '' : x[2]]); }).join('') + '</table>' : '') +
 (multi.length ? '<h4>Messages sent more than once</h4><table><tr><th>Seq</th><th>Built</th><th>Tries</th><th>Acked</th><th>Why</th></tr>' + multi.slice(0, 200).join('') + '</table>' : '') +
 '<p style="color:#777">Times are the gateway clock (IST). Acked = AWS IoT/broker confirmed the QoS 1 message. It does not prove the dashboard stored it.</p></body></html>';
msg.headers = {'Content-Type': 'text/html'};
msg.payload = html;
return msg;
