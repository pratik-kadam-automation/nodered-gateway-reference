// Test broker: logs every PUBLISH (with dup flag). ctl.json {"ackDelayMs":N} delays the PUBACK.
const aedes = require('aedes')();
const net = require('net'); const fs = require('fs');
const port = +process.argv[2] || 1883;
function ctl() { try { return JSON.parse(fs.readFileSync(require('path').join(__dirname,'work','ctl.json'),'utf8')); } catch (e) { return {}; } }
aedes.authorizePublish = function (client, packet, cb) { const d = ctl().ackDelayMs || 0; if (d) setTimeout(() => cb(null), d); else cb(null); };
aedes.on('publish', (p, c) => { if (c) fs.appendFileSync(require('path').join(__dirname,'work','broker.log'), JSON.stringify({t: Date.now(), dup: p.dup, payload: p.payload.toString()}) + "\n"); });
net.createServer(aedes.handle).listen(port, () => console.log('broker on', port));
