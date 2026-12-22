// ===== MQTT CHECK CONFIG: the only node you edit per gateway =====
var VQ = {
  name: 'FR',                              // short site name for file names, e.g. FR (furnace) or CCM
  dir: '/usr/data/program/site_queue/',      // persistent flash folder for the MQTT journal (not /tmp, not the raw log folder)
  ack_timeout_s: 30,     // no broker ack within this time = send again (tries + 1)
  max_queue: 3000,       // messages kept while MQTT is down (3000 x 30 s = 25 h); older ones are logged as LOST
  add_seq: false,        // true: MQTT JSON also gets "seq" and "tries" at top level (not inside data). Keep false until the dashboard confirms extra fields are OK
  keep_days: 30,         // journal files older than this are deleted (checked every hour)
  tz_min: 330            // IST, only used to name the daily file
};
flow.set('VQ', VQ);
node.status({fill:'blue', shape:'dot', text:'config loaded ' + VQ.name});
// start the restore (reads seq file + journals of yesterday and today)
return {topic:'__vq_restore_start__'};
