# What is deployed (update after every change on site)

Only write what was seen on the gateway. Anything not checked says "not checked".

## Furnace gateway GW_SITE_001_000001 (deployment DP_SITE_001)
- Versions: Node-RED 2.2.3 (Pratik, Dec 2026), Node.js v12 (noted 16 Dec 2026).
- Flow: `flows/site-a-furnace_GW_SITE_001_000001_2026-12-22.json`, exported by Pratik on 22 Dec 2026. Per-furnace tabs F1 to F4 (CALC, GATE, LOG, PURGE), "MQTT (one broker)" tab with merge -> AWS Publish, log viewer `/frview`, download `/frlog`. This is NOT the v4 standard.
- 22 Dec 2026: the queue version (`addons/mqtt-queue-not-used`) was imported briefly in the morning, then replaced by the watch-only monitor. The day's journal has 2 rows in the queue format.
- 22 Dec 2026: MQTT monitor imported (first build: acks matched by message id only, journal size cap not included). Page `/frmqtt`, journal `/usr/data/program/site_queue/mqtt-FR-YYYYMMDD.csv`. The current `addons/mqtt-monitor/import/site-a-furnace-mqtt-monitor.json` adds the size cap and id + message matching; not needed for the furnace (one message per send), but it is the version to use on a fresh import.
- 22 Dec 2026, Pratik's page screenshot (first build): 230 built, 222 acked, 4 acked after reconnect, 8 not acked (seq 138-148, built 13:23-13:28), MQTT down twice (13:25:37 for 16 s, 13:29:26 for 24 s), MATCH. 7 of the 8 were built while Node-RED still showed MQTT connected. That first build did not record acks arriving after 60 s, so whether those 8 reached AWS late is not known from the page; the CSV's 'ack for an unknown message' rows would show it. Fixed in the current build (late ack matched).

- 28 Dec 2026 (per Pratik, not checked by Claude): the F1 to F4 tabs were moved to the updated v3 CALC (tap check in two parts, plant power cut is not a tap, state saved to a file), with `extra_tags` false for now. **No export of this flow is in the repo yet**; the file above is still the 22 Dec one. Export it from the gateway and add it to `flows/` (see README, How to change a gateway).
- 28 Dec 2026: export with the v3 CALC, `flows/site-a-furnace_GW_SITE_001_000001_2026-12-28.json` (`extra_tags` false in it; later changes not checked).

## CCM gateway GW_SITE_001_000002 (deployment DP_SITE_001)
- Versions: Node-RED 2.2.3 (Pratik, Dec 2026). Node.js: not checked on this gateway yet.
- Flow: `flows/site-a-ccm_GW_SITE_001_000002_2026-12-22.json`, exported by Pratik on 22 Dec 2026. One CCM tab (two strands, one message per strand with machine_id), viewer `/ccmview`. This is NOT the v4 standard.
- MQTT monitor: `addons/mqtt-monitor/import/site-a-ccm-mqtt-monitor.json` built and tested 22 Dec 2026. Not deployed yet.
- 29 Dec 2026: full deploy at 12:20 IST (trimmed JSON, HMI reset merge, version labels, MQTT auto back on). Seen: one S1 message with the new key list. Not checked: S2, a real HMI reset.
- 31 Dec 2026: export `flows/site-a-ccm_GW_SITE_001_000002_2026-12-31.json` (Pratik's gateway backup of 31 Dec, sanitised: placeholders for IDs, IPs, endpoint and certificate names; unused broker/TLS entries removed). Differs from v1.0 in config + init, decode + counts + events, gate, MERGE, AWS Publish and the MQTT monitor / log pages. Not diffed line by line, not tested by Claude. Known open items found in the 30-31 Dec data check (not changed in this file): `CUT_TOL_M` sits inside `RANGE`, so `off_len` stays 0; the reset hold can resend a stale `Act_Cast_Length` (`lastAct` only updates when above 0). Not checked on the gateway.
- Gateway exports: `..._2026-12-29_v0.0.json` (before the change) and `..._2026-12-29_v1.0.json` (after, exported 12:33 IST). v1.0 also drops the unused heartbeat test and the display-only ALL STRANDS nodes.

## Not checked on any M300
- Writing to `/usr/data/program/site_queue`, free flash on the CCM gateway, BusyBox `find`/`du` in the hourly cleanup.
