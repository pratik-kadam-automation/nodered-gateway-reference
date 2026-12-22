// GET /frmqtt?d=YYYYMMDD  (page)   &json=1 (counts as JSON)   &csv=1 (download the journal)
var MON = flow.get('MON');
if (!MON) { msg.statusCode = 503; msg.payload = 'config not loaded'; return [null, msg]; }
var d = String((msg.req && msg.req.query && msg.req.query.d) || '');
if (!/^\d{8}$/.test(d)) { d = new Date(Date.now() + MON.tz_min * 60000).toISOString().slice(0,10).replace(/-/g,''); }
msg.mon_day = d;
msg.filename = MON.dir + 'mqtt-' + MON.name + '-' + d + '.csv';
return [msg, null];
