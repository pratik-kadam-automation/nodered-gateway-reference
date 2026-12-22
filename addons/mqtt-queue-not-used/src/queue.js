// MQTT QUEUE: numbers every message (seq), keeps it until the broker acks it (QoS 1),
// sends again with tries + 1 after a reconnect or ack timeout, and writes every step to the journal.
// Inputs: data msg from your message builder | ack (Complete node) | error (Catch node) |
//         MQTT status (Status node) | tick every 5 s | restore result.
// Out 1 -> MQTT out.  Out 2 -> journal file (append).  Out 3 -> seq file (overwrite).
var VQ = flow.get('VQ');
if (!VQ) { return null; }
var st = context.get('st') || {ready:false, seq:0, q:[], up:null, inflight:null, hold:[], startAt:Date.now()};
var now = Date.now();
var outM = [], lines = [], seqOut = null;

function ist(t) { return new Date(t + VQ.tz_min * 60000).toISOString().replace('T', ' ').slice(0, 19); }
function ymd(t) { return new Date(t + VQ.tz_min * 60000).toISOString().slice(0,10).replace(/-/g,''); }
function clean(s) { return String(s === undefined || s === null ? '' : s).replace(/[,\n\r]/g, ' '); }
function J(ev, seq, tries, ms, note, payload) {
  var p = '';
  if (payload !== undefined) { p = '"' + (typeof payload === 'string' ? payload : JSON.stringify(payload)).replace(/"/g, '""') + '"'; }
  lines.push([ist(now), seq === null ? '' : seq, ev, tries === null ? '' : tries, ms === null ? '' : ms, clean(note), p].join(','));
}
function topicOk(t) { return typeof t === 'string' && t !== '' && t.indexOf('+') < 0 && t.indexOf('#') < 0; }

function enqueue(m) {
  st.seq++;
  var p = m.payload;
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) {} }
  st.q.push({seq: st.seq, topic: m.topic, p: p, tries: 0, built: now, sentAt: 0});
  J('BUILT', st.seq, 0, null, m.topic, p);
  seqOut = {payload: String(st.seq)};
  while (st.q.length > VQ.max_queue) {
    var i = (st.inflight !== null && st.q[0].seq === st.inflight) ? 1 : 0;
    var lost = st.q.splice(i, 1)[0];
    J('LOST', lost.seq, lost.tries, null, 'queue full (' + VQ.max_queue + ')');
  }
}
function send(m, why) {
  m.tries++; m.sentAt = now; m.crossed = false; st.inflight = m.seq;
  var p = m.p;
  if (VQ.add_seq && p && typeof p === 'object') { p = JSON.parse(JSON.stringify(p)); p.seq = m.seq; p.tries = m.tries; }
  outM.push({topic: m.topic, payload: (typeof p === 'object') ? JSON.stringify(p) : p, qos: 1, retain: false, vq_seq: m.seq, vq_tries: m.tries});
  J('SENT', m.seq, m.tries, null, why || '');
}
function pump() {
  if (st.ready && st.up !== false && st.inflight === null && st.q.length > 0) { send(st.q[0], st.q[0].tries > 0 ? 'resend after restart' : ''); }
}
function findIdx(seq) { for (var i = 0; i < st.q.length; i++) { if (st.q[i].seq === seq) { return i; } } return -1; }

if (msg.topic === '__vq_restore__') {
  var r = msg.payload;
  // a redeploy without restart keeps what is already in memory if it is newer
  if (r.lastSeq > st.seq) { st.seq = r.lastSeq; }
  st.q = r.pending; st.inflight = null; st.ready = true;
  J('START', null, null, null, 'next seq ' + (st.seq + 1) + ' pending ' + st.q.length);
  for (var h = 0; h < st.hold.length; h++) { enqueue(st.hold[h]); }
  st.hold = [];
  pump();
} else if (msg.status !== undefined) {
  var up = msg.status.fill === 'green';
  if (up !== st.up) {
    if (st.up !== null || !up) { J(up ? 'MQTT_UP' : 'MQTT_DOWN', null, null, null, String(msg.status.text || '').replace('node-red:common.status.', '')); }
    st.up = up;
    if (st.inflight !== null) {
      var k = findIdx(st.inflight);
      if (k < 0) { st.inflight = null; }
      else if (!up) { st.q[k].crossed = true; }
      // after a reconnect the MQTT client resends an unacked QoS 1 message by itself,
      // so give it ack_timeout_s before sending our own copy (tries + 1)
      else { st.q[k].sentAt = now; }
    }
    pump();
  }
} else if (msg.vq_seq !== undefined) {
  // came back from MQTT out: Complete node = broker ack; Catch node = publish error
  var idx = findIdx(msg.vq_seq);
  if (msg.error) {
    J('ERROR', msg.vq_seq, msg.vq_tries, null, (msg.error && msg.error.message) || 'publish error');
    if (st.inflight === msg.vq_seq) { st.inflight = null; }
  } else if (idx >= 0) {
    if (st.up === null) { st.up = true; }
    var m = st.q.splice(idx, 1)[0];
    J('ACK', m.seq, msg.vq_tries, now - m.sentAt, (m.crossed ? 'client resent after reconnect ' : '') + (msg.vq_tries === m.tries ? '' : 'ack of try ' + msg.vq_tries));
    if (st.inflight === m.seq) { st.inflight = null; }
  } else {
    J('DUP', msg.vq_seq, msg.vq_tries, null, 'second ack: broker got this seq twice');
  }
  pump();
} else if (msg.topic === '__vq_tick__') {
  if (st.ready && st.up !== false && st.inflight !== null) {
    var t = findIdx(st.inflight);
    if (t < 0) { st.inflight = null; }
    else if (now - st.q[t].sentAt > VQ.ack_timeout_s * 1000) { st.inflight = null; send(st.q[t], 'no ack in ' + VQ.ack_timeout_s + ' s'); }
  }
  if (!st.ready && now - st.startAt > 60000) {
    // restore never came back: start anyway, but say so in the journal
    st.ready = true; J('START', null, null, null, 'restore missing: seq continues from ' + st.seq);
    for (var h2 = 0; h2 < st.hold.length; h2++) { enqueue(st.hold[h2]); }
    st.hold = [];
  }
  pump();
} else if (msg.payload !== undefined && msg.payload !== null) {
  if (!topicOk(msg.topic)) {
    node.warn('MQTT CHECK: message without a valid msg.topic was not queued');
  } else if (!st.ready) {
    st.hold.push({topic: msg.topic, payload: msg.payload});
  } else {
    enqueue(msg); pump();
  }
}

context.set('st', st);
var oldest = st.q.length ? Math.round((now - st.q[0].built) / 1000) : 0;
flow.set('vq_live', {seq: st.seq, pending: st.q.length, oldest_s: oldest, up: st.up, inflight: st.inflight,
  tries: (st.inflight !== null && st.q.length) ? st.q[0].tries : 0, at: now});
node.status({fill: st.up === false ? 'red' : (st.q.length > 1 ? 'yellow' : 'green'), shape: 'dot',
  text: 'seq ' + st.seq + ' | waiting ' + st.q.length + (st.up === false ? ' | MQTT down' : '')});
if (lines.length && context.get('hdrDay') !== ymd(now)) { lines.unshift('time_ist,seq,event,tries,ack_ms,note,payload'); context.set('hdrDay', ymd(now)); }
var jl = lines.length ? {filename: VQ.dir + 'mqtt-' + VQ.name + '-' + ymd(now) + '.csv', payload: lines.join('\n') + '\n'} : null;
var sf = seqOut ? {filename: VQ.dir + 'mqtt-' + VQ.name + '-seq.txt', payload: seqOut.payload} : null;
return [outM.length ? outM : null, jl, sf];
