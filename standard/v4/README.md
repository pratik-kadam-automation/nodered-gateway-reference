# Node-RED standard v4 (generic base for new sites)

`NodeRED_standard_v4.json` is the one flow to start every new site from. Only CONFIG (tab 1) and SOURCES (tab 2) change per site; CALC changes only when a machine needs new logic. The README below is the same text as the info panel of the flow's "1 CONFIG" tab.

## Core 4.1 (29 Dec 2026)
Adds version labels and the watch-only MQTT monitor. Tested on a PC only: Node-RED 2.2.3 on Node.js 12.22.12, TEST simulator, local broker (broker stopped, MQTT DISABLE/ENABLE, Node-RED killed and restarted): 32 messages built, 24 acked and found at the broker, 8 not acked and none of them at the broker. `merge` true and false, monitor cleanup and all 22 function nodes checked. Not tested on an M300 or with AWS.

## Status (checked 22 Dec 2026)
- Source: built in the 17 Dec 2026 chat "Node-RED config naming". Rebuilt here from that chat's file text; size matches the original exactly (59,632 bytes) and it parses to the same 63 nodes. In this public copy, client names and one example IP are replaced with placeholders.
- Tested 22 Dec 2026 in Node-RED 2.2.3 on Node.js 12.22: all 17 function nodes compile; with the TEST simulator on and a `line` machine in CONFIG it ran, wrote one CSV per machine per day and served `/<name>/state`. MQTT brokers were not configured in that test.
- Not tested on an M300: `edge get` nodes, mqtt out with AWS certificates, free-space check on the real flash.
- Not deployed on any gateway yet. The furnace and CCM flows in `flows/` are older, site-specific flows.
- The EXAMPLES tab needs the `edge get node` (M300) and `s7 in` nodes installed, or Node-RED marks them as unknown types; delete that tab if they are missing.

---

## DO / DON'T (read this first)
**DO**
- Edit only CONFIG (tab 1) and the points on SOURCES (tab 2). Deploy, then click "load config on deploy".
- Keep the log folder under `/usr/data/program/` (flash), plain name like `site_log`.
- Set `mqtt_on:false` while testing, `true` only when the dashboard parameters exist and the broker is set.
- Make the key names match the dashboard reference names exactly (use `prefix`, `keys:{}`, `send:[]`).
- Use the SHOW STATE button or `/<name>/state` first when something looks wrong.
- Keep one master copy of this file; send new CALC blocks back to be merged into it.

**DON'T**
- Don't edit GATE, LOG, PURGE, STATE or the HTTP tab.
- Don't use `/tmp` for the log (lost on reboot).
- Don't leave the Site A furnace machines (F1-F4) in CONFIG at another site.
- Don't paste certificates or keys into CONFIG or any node.
- Don't add `?.` or `??` in CALC (Node 12 on the M300 does not support them).
- Don't put events, text or `null` in the data sent to the cloud.
- Don't type a machine id with spaces or symbols (letters, digits, `_` only).

# Node-RED standard v4 (PUSR M300, Node-RED 2.2.3, Node 12 safe)

Core 4.1 (versions and MQTT monitor added).

One flow for every plant. This file is the neutral base for every plant (one example machine `M1`, type `plain`). Furnace config is shown under Machine types.
Any machine from any domain: `type:'plain'` + `tags:{}` needs no code. Only special logic (like furnace heat detection) needs a block in CALC.
Then edit only the places in the table.

| What changes per plant | Where | How |
|---|---|---|
| Ids, intervals, log folder, machines, tags, key names | tab 1 CONFIG, node **CONFIG** | edit the text, Deploy, click "load config on deploy" |
| Where readings come from | tab 2 SOURCES | edge get + Change pair per point, OR `site.modbus` in CONFIG (no node edits) |
| Broker / certificates | tab 3 CORE, nodes "AWS Publish" (and "VPN Publish") | pick your existing broker config, as today |
| Different machine LOGIC (rare) | tab 3 CORE, node **CALC** only | add one `TYPE.xxx = function (c) {...}` block, then use `type:'xxx'` in CONFIG |

Never edit: GATE, LOG, PURGE, STATE, tab 4 HTTP.

## Web address
The viewer address name comes from CONFIG: `site.http`. Default = 2nd part of `deployment_id` (DP_SITEB_001 -> `siteb`). Pages: `http://GATEWAY-IP:1880/siteb/view`. Nothing to edit in the HTTP tab.

## Rules
1. A reading enters CALC as `msg.topic = "<MachineId>.<point name>"`, `msg.payload = number`.
2. Key sent to the dashboard = `prefix + Name`. Rename with `keys:{Name:'Other'}`, limit with `send:['Name',...]`, keep a machine off the cloud with `mqtt:false`.
3. Message: `{deployment_id, gateway_id, data:{...}}` every `send_every_s`. No events, no timestamp (`timestamp:true` adds the ISO field, CCM style). `merge:true` = one message for all machines, `false` = one per machine.
4. A reading older than `stale_s` counts as offline: its keys are left out (never null, never "error").
5. Counts that must not be lost (furnace `Bn`) stay "waiting" while MQTT is off and go out with the first message after ENABLE. Window figures (`dkWh`, deltas) restart every message; the log keeps the record.
6. GATE: after every restart it follows `mqtt_on`. DISABLE switches MQTT back on by itself after `auto_on_h` hours. The log keeps writing either way.
7. Log: one CSV per machine per day, `raw-YYYYMMDD-<Machine>.csv` in `site.log.dir` (flash, never /tmp). PURGE (hourly) deletes the oldest day while the folder is over `max_mb` or free flash is under `min_free_mb`. It never deletes today's files.

## Machine types (CONFIG templates)
Every machine can also carry `tags:{}`:
`Name:{src:'point', kind:'inst|bool|cum|delta|integrate', scale, offset, dec, max_step, rollover, when_run, skip_zero}`
`delta` = counter increase per window (reset/rollover safe). `integrate` = speed x time (m/min -> metres). `when_run` counts only while the machine runs. `skip_zero` leaves the key out when 0.

**furnace** (Site A, preset file): `{type:'furnace', prefix:'F1_', in:{kw:[..], kwh:[..]}, p:{on_kw, start_kw, start_s, end_kw, end_hold_s, min_min, min_kwh, kwh_max_jump}}`
Sends `kW kWh dkWh On Run Bn LkWh LMin`.

**line** (singeing, stenter, CBR): `in:{speed:'point'}`, `p:{run_speed:5, run_hold_s:30}`.
Sends `Speed Run Plc_online Run_s Offline_s` plus your tags.
- Singeing (only metres, only while running):
  `SG:{type:'line', prefix:'', in:{speed:'Machine_Actual_Speed_HMI'}, send:['Length_Delta'], tags:{Length_Delta:{src:'Actual_Length_Meter_Totalizer', kind:'delta', when_run:true, skip_zero:true, max_step:500}}}`
- CBR (Modbus, same keys as today):
  `L1:{type:'line', prefix:'', in:{speed:'Speed_Act'}, keys:{Speed:'Speed_Act', Run_s:'Running_time_delta', Offline_s:'Plc_offline_time_delta'}, send:['Speed','Plc_online','Run_s','Offline_s','Length_Calculated','WASHBOX_1_TEMP'], tags:{Length_Calculated:{src:'Speed_Act', kind:'integrate'}, WASHBOX_1_TEMP:{src:'WASHBOX_1_TEMP'}}}`
  plus one `tags` entry per register you send (`scale` is done in the Modbus map).

**cycle** (counter machines, CCM strands): `S1:{type:'cycle', prefix:'S1_', in:{count:'Cut_Count', cycle_time:'optional'}}` -> `Cycle_Count`, `Cycle_Delta`, `Cycle_Time`.

**plain**: only `tags`.

## Modbus TCP source (no node edits)
```
modbus: [{ip:'192.168.1.10', port:502, unit:1, reply_timeout_ms:1500,
  blocks:{speed:{s:337,n:1}, sets:{s:1,n:111}, acts:{s:201,n:9}},    // s = register number as on the M300 (1-based)
  seq:['speed','sets','speed','acts'],                              // request order, speed is read more often
  map:[{machine:'L1', name:'Speed_Act', reg:337}, {machine:'L1', name:'WASHBOX_1_TEMP', reg:201, scale:0.1}]  // type: u16 s16 u32 s32 f32, swap, bit
}]
```
One request in flight, host/port taken per request (CBR pattern). Several PLCs: add more objects.

## Versions
CONFIG shows `core` (shared parts, currently 4.1) and one CALC version per machine type (`site.calc_version`). Raise a type's number when you change its CALC block. They appear under the CONFIG node, on `/<name>/view`, `/<name>/state` and SHOW STATE. They are not sent to the cloud.

## MQTT monitor (watch only)
Numbers every message that goes into AWS Publish and records the QoS 1 ack. It never resends or changes a message. Page `/<name>/mqtt`, journal in `site.monitor.dir`. Keep the "SENT to AWS" debug node: the monitor gets its copy from it. An ack proves AWS IoT received the message, not that the dashboard stored it.

## HTTP (tab 4)
`/<name>/view` page (machines, live values, graph, rows, CSV) | `/<name>/data?m=F1&day=YYYYMMDD&tail=1080` | `/<name>/log?m=F1&day=YYYYMMDD` download | `/<name>/state` JSON.

## Troubleshooting
CALC status line shows each machine ("F1 1203kW HEAT | L1 40 RUN"). Press SHOW STATE (or open `/<name>/state`): every reading with its age. Tab "TEST simulator" makes fake readings from CONFIG (disable SOURCES while it runs).

## Tested / not tested
Tested on a PC in Node-RED 2.2.3 (Node 22) with a Modbus TCP stub: heat counting, offline keys, gate off/auto-on and counts kept, VPN copy, log + purge (today kept), HTTP pages, Modbus decode (scale, f32, bit). Code parsed as ES2019, no `?.` / `??`.
NOT tested on the M300: `edge get` nodes, mqtt out with AWS certificates, free-space check on the real flash.
Not ported yet: molding machine NG/OEE sequence logic, stenter raw S7 block reads (keep those flows running as they are), CCM (flow not received).
