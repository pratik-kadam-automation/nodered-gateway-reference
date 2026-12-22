# Site B (deployment DP_SITE_002, three M300 gateways)

Versions: Node-RED 2.2.3 on the M300s (as Pratik stated). Node.js not checked per gateway yet; ask before building.

| Machine | Gateway | Source | current | suggested-update |
|---|---|---|---|---|
| Singeing | GW_SITE_002_000001 | 2 edge get points | `current/singeing_171226.json` (gateway backup 17 Dec 2026) | `suggested-update/singeing_v4.json` |
| CBR | GW_SITE_002_000003 | raw Modbus TCP, PLC 192.168.1.10 | `current/cbr_171226.json` (gateway backup 17 Dec 2026) | `suggested-update/cbr_v4.json` |
| Stenter | GW_SITE_002_000002 | raw S7 TCP, PLC 192.168.1.20 | machine offline (22 Dec 2026): two reference files, neither live | `suggested-update/stenter_v4.json` |

## Singeing
- Current: sends only `Length_Delta` (metres made in the 30 s window, from the totalizer), only while running. No gate, no local log, no web page.
- v4 update: same topic and the same single key, same 30 s window. Adds the MQTT gate (auto re-enable), a CSV log on flash and the `/singeing/view` pages.
- Difference: "running" is speed >= 5 now or in the last 30 s. The current flow also counts the previous 30 s report or any totalizer increase.
- Tested 22 Dec 2026, Node-RED 2.2.3 / Node.js 12.22, fake readings in place of edge get (40 m/min, then stop): windows of 19.33 m and 11.33 m, nothing sent once stopped.

## CBR
- Current: Modbus TCP, 'ccm' format (ISO timestamp), 22 keys every 30 s, VPN copy, log in `/tmp/cbr_log/` (lost on reboot), pages `/cbr_now`, `/push/on`, `/push/off`.
- v4 update: same topic, same 22 keys, same timestamp format, same register map and request order. Log moves to flash (`/usr/data/program/cbr_log`), VPN copy kept.
- Tested 22 Dec 2026, Node-RED 2.2.3 / Node.js 12.22, against a Modbus TCP stub: all 22 keys came out with the right scaling; 40 m/min gave Length_Calculated 20 m per 30 s.
- Check before switching:
  - `/push/on` and `/push/off` are not in v4. Use the MQTT ENABLE / DISABLE buttons or the `/cbr/state` page.
  - `Plc_online` in v4 means the speed register is fresh. The current flow also needs the set-point and actual blocks fresh.
  - VPN topic: the current "Oracle Publish" node has its own topic (`.../0-122/data`), which overrides the function's `topic_base` (`.../0-121`). The v4 copy uses `0-122`, as the live gateway does. Confirm which one the VPN dashboard expects.

## Stenter (offline, 22 Dec 2026)
- `current/stenter_oee_reference.json` ("STENTER OEE", 42 KB): stop reasons, event queue with replay, about 50 values.
- `current/stenter_16nov_reference.json` (16 Nov build, 28 KB): simpler, one plain tag list in CONFIG.
- Both read the PLC with hand-built S7 frames and log to `/tmp` (lost on reboot). Neither runs now.

`suggested-update/stenter_v4.json`, a middle version of the two (Pratik: "go in mid between"):
- From the 16 Nov build: one plain tag list in CONFIG (`site.s7.tags`: dashboard name, DB, byte offset, type, decimals, fast/slow), running = speed >= 5 as in the dashboard downtime rule, no events in the cloud data.
- From STENTER OEE: the S7 connection code (connect, setup, multi-item reads, reconnect after a timeout, refused-address warnings), the addresses, 7 chambers (the 16 Nov build listed 8), fast/slow polling, Meter_Delta with the reset and small-drop rules.
- Sends the same 52 keys as both flows: Line_Speed_Actual, Meter_Delta, Plc_online, Running_time_delta, Plc_offline_time_delta and the 47 values. Not sent any more: `deviceId` (no other v4 site sends it; confirm the dashboard does not need it for this gateway).
- Not carried over: stop-reason bits and local events (both were switched off; the bit polarity was never checked), roll and shade counter events. They stay in the reference files.
- `stale_s` is 35 s because slow tags are read every 10 s, so `Plc_online` drops to 0 about 35 s after the PLC stops answering (STENTER OEE: 10 s).
- One addition to CALC (`reset_max` and `min_drop` for a counter): a candidate for the next version of the standard.
- Tested 22 Dec 2026 in Node-RED 2.2.3 on Node.js 12.22 against a test S7 PLC: handshake, all 52 keys with the right addresses, Meter_Delta 19.35 m and 20.02 m per 30 s at 40 m/min, Running_time_delta 30 s. The counter-reset rule was not exercised in that test.

## How to switch a gateway to the v4 file
1. Import the v4 file. Open "AWS Publish" (and "VPN Publish" for CBR) and pick the broker config that is already on the gateway.
2. Deploy with `mqtt_on: false`. Check `/<name>/view` and the debug "message (before gate)" against the current flow's message.
3. Disable the old tab, set `mqtt_on: true`, Deploy. Never run the old and new flow with MQTT on together (the backend would get every message twice).

Not tested on an M300: edge get nodes, the real PLCs, AWS certificates.
