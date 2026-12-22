// Hourly: delete journal files older than keep_days (today's file is never touched).
var VQ = flow.get('VQ'); if (!VQ) { return null; }
var days = Math.max(2, parseInt(VQ.keep_days, 10) || 30) - 1;
msg.payload = '"' + VQ.dir + '" -name "mqtt-' + VQ.name + '-2*.csv" -mtime +' + days + ' -exec rm -f {} \\;';
return msg;
