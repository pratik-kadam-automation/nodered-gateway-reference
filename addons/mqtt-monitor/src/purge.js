// Hourly: delete journal days older than keep_days, then the oldest days while the folder is over max_mb.
// Today's file is never deleted. Same shell style as your raw-log PURGE.
var MON = flow.get('MON'); if (!MON) { return null; }
var pat = 'mqtt-' + MON.name + '-2*.csv';
var days = Math.max(2, parseInt(MON.keep_days, 10) || 30) - 1;
var kb = Math.round((MON.max_mb || 200) * 1024);
msg.payload = 'cd ' + MON.dir + ' || exit 0; ' +
  'for f in $(find . -name "' + pat + '" -mtime +' + days + '); do rm -f "$f"; done; ' +
  'while [ $(du -sk . | cut -f1) -gt ' + kb + ' ] && [ $(ls ' + pat + ' | wc -l) -gt 1 ]; do rm -f $(ls ' + pat + ' | head -1); done; true';
return msg;
