// ===== MQTT MONITOR CONFIG: the only node you edit per gateway =====
// Watch only: it never sends, resends or changes anything. Your AWS Publish node stays the only sender.
var MON = {
  name: 'FR',                              // short site name for file names
  dir: '/usr/data/program/site_queue/',      // persistent flash folder for the journal (not /tmp, not the raw log folder)
  ack_wait_s: 60,       // no broker ack within this time = NOACK (lost or never sent)
  keep_days: 30,        // journal files older than this are deleted (checked every hour)
  max_mb: 200,          // and the oldest days are deleted while the folder is over this size (today's file is kept)
  tz_min: 330           // IST, only used to name the daily file
};
flow.set('MON', MON);
node.status({fill:'blue', shape:'dot', text:'config loaded ' + MON.name});
return {topic:'__mon_start__', filename: MON.dir + 'mqtt-' + MON.name + '-seq.txt'};
