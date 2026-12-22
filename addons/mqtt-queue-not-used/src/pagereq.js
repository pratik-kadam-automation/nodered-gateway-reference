// GET /mqttcheck?d=YYYYMMDD  (page)   &json=1 (summary as JSON)   &csv=1 (download the journal)
var VQ = flow.get('VQ');
if (!VQ) { msg.statusCode = 503; msg.payload = 'config not loaded'; return [null, msg]; }
var d = String((msg.req && msg.req.query && msg.req.query.d) || '');
if (!/^\d{8}$/.test(d)) { d = new Date(Date.now() + VQ.tz_min * 60000).toISOString().slice(0,10).replace(/-/g,''); }
msg.vq_day = d;
msg.filename = VQ.dir + 'mqtt-' + VQ.name + '-' + d + '.csv';
return [msg, null];
