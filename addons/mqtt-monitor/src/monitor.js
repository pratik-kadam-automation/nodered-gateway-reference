// MQTT MONITOR: numbers every message that goes into AWS Publish (seq, in the journal only),
// and records the broker ack (Complete node), publish errors (Catch node) and MQTT up/down (Status node).
// It sends nothing to MQTT. Out 1 -> journal file (append). Out 2 -> seq file (overwrite).
var MON = flow.get('MON');
if (!MON) { return null; }
var st = context.get('st') || {seq: 0, ready: false, up: null, pend: {}, early: {}, late: {}};
if (!st.late) { st.late = {}; }
var now = Date.now(), lines = [], seqOut = null;
function ist(t) { return new Date(t + MON.tz_min * 60000).toISOString().replace('T', ' ').slice(0, 19); }
function ymd(t) { return new Date(t + MON.tz_min * 60000).toISOString().slice(0,10).replace(/-/g,''); }
function clean(s) { return String(s === undefined || s === null ? '' : s).replace(/[,\n\r]/g, ' '); }
function J(ev, seq, ms, note, payload) {
  var p = '';
  if (payload !== undefined) { p = '"' + (typeof payload === 'string' ? payload : JSON.stringify(payload)).replace(/"/g, '""') + '"'; }
  lines.push([ist(now), seq === null ? '' : seq, ev, ms === null ? '' : ms, clean(note), p].join(','));
}
// key = message id + message text: one input can give several messages with the same id (e.g. one per strand)
function key(m) { return m._msgid + '|' + (typeof m.payload === 'string' ? m.payload : JSON.stringify(m.payload)); }
function ackE(e) { J('ACK', e.seq, now - e.t, e.crossed ? 'acked after reconnect: MQTT client resent it' : ''); }
function each(fnc) { for (var k in st.pend) { if (st.pend.hasOwnProperty(k)) { for (var i = 0; i < st.pend[k].length; i++) { fnc(st.pend[k][i], k, i); } } } }

if (msg.topic === '__mon_start__') {
  // seq file read back (or missing): continue numbering after a restart
  var last = parseInt(String(msg.error ? '' : msg.payload).trim(), 10);
  if (isFinite(last) && last > st.seq) { st.seq = last; }
  // messages that were waiting when Node-RED stopped can no longer be matched
  each(function (e) { J('NOACK', e.seq, null, 'Node-RED restarted before ack'); });
  st.pend = {}; st.late = {}; st.ready = true;
  J('START', null, null, 'next seq ' + (st.seq + 1));
} else if (msg.status !== undefined) {
  var up = msg.status.fill === 'green';
  if (up !== st.up) {
    if (st.up !== null || !up) { J(up ? 'MQTT_UP' : 'MQTT_DOWN', null, null, String(msg.status.text || '').replace('node-red:common.status.', '')); }
    st.up = up;
    if (!up) { each(function (e) { e.crossed = true; }); }
  }
} else if (msg.mon_from === 'complete' || msg.mon_from === 'catch') {
  var kk = key(msg), list = st.pend[kk], e = (list && list.length) ? list[0] : null;
  if (msg.mon_from === 'catch') {
    J('ERROR', e ? e.seq : null, null, (msg.error && msg.error.message) || 'publish error');
  } else if (e) { list.shift(); if (!list.length) { delete st.pend[kk]; } ackE(e); }
  else if (st.late[kk] && st.late[kk].length) {
    // the ack came after NOACK was written: record it, so the page counts this message as acked
    var le = st.late[kk].shift(); if (!st.late[kk].length) { delete st.late[kk]; }
    J('ACK', le.seq, now - le.t, 'late ack, after NOACK' + (le.crossed ? ', after reconnect' : ''));
  }
  else { st.early[kk] = (st.early[kk] || []); st.early[kk].push(now); }   // ack arrived before the copy: matched below
} else if (msg.topic === '__mon_tick__') {
  for (var w in st.pend) {
    if (!st.pend.hasOwnProperty(w)) { continue; }
    var keep = [];
    for (var i = 0; i < st.pend[w].length; i++) {
      var p = st.pend[w][i];
      if (now - p.t > MON.ack_wait_s * 1000) {
        J('NOACK', p.seq, null, 'no ack in ' + MON.ack_wait_s + ' s' + (st.up === false ? ' (MQTT down: Node-RED drops it)' : ''));
        (st.late[w] = st.late[w] || []).push(p);              // a late ack within 15 min still counts
      }
      else { keep.push(p); }
    }
    if (keep.length) { st.pend[w] = keep; } else { delete st.pend[w]; }
  }
  for (var y in st.late) {
    if (!st.late.hasOwnProperty(y)) { continue; }
    while (st.late[y].length && now - st.late[y][0].t > 900000) { st.late[y].shift(); }
    if (!st.late[y].length) { delete st.late[y]; }
  }
  for (var x in st.early) {
    if (!st.early.hasOwnProperty(x)) { continue; }
    while (st.early[x].length && now - st.early[x][0] > 60000) { J('ACK', null, null, 'ack for an unknown message'); st.early[x].shift(); }
    if (!st.early[x].length) { delete st.early[x]; }
  }
} else if (msg.payload && typeof msg.payload === 'object' && msg.payload.data && msg._msgid) {
  // a copy of the message going into AWS Publish (taken from the debug node wired next to AWS Publish, same _msgid)
  st.seq++;
  var entry = {seq: st.seq, t: now, crossed: false};
  J('BUILT', st.seq, null, st.up === false ? 'MQTT down when built' : (msg.topic || ''), msg.payload);
  seqOut = {payload: String(st.seq)};
  var bk = key(msg);
  if (st.early[bk] && st.early[bk].length) { st.early[bk].shift(); if (!st.early[bk].length) { delete st.early[bk]; } ackE(entry); }
  else { (st.pend[bk] = st.pend[bk] || []).push(entry); }
}

context.set('st', st);
var n = 0; each(function () { n++; });
flow.set('mon_live', {seq: st.seq, waiting: n, up: st.up, at: now});
node.status({fill: st.up === false ? 'red' : 'green', shape: 'dot', text: 'seq ' + st.seq + ' | waiting ack ' + n + (st.up === false ? ' | MQTT down' : '')});
if (lines.length && context.get('hdrDay') !== ymd(now)) { lines.unshift('time_ist,seq,event,ack_ms,note,payload'); context.set('hdrDay', ymd(now)); }
return [lines.length ? {filename: MON.dir + 'mqtt-' + MON.name + '-' + ymd(now) + '.csv', payload: lines.join('\n') + '\n'} : null,
        seqOut ? {filename: MON.dir + 'mqtt-' + MON.name + '-seq.txt', payload: seqOut.payload} : null];
