# MQTT monitor (watch only)

Your existing AWS Publish node stays the only sender. Nothing is resent, the payload is unchanged, none of your nodes is edited or rewired. It detects lost messages; it does not recover them.

## How it works
- A Complete node on the debug node that is wired next to AWS Publish gives a copy of each message (same message id): furnace "all furnaces", CCM "SENT to AWS". If that debug node is deleted, the monitor counts nothing. Turning it off with the sidebar button is fine.
- A Complete node on AWS Publish fires when AWS IoT returns the QoS 1 ack. A Catch node records publish errors, a Status node records MQTT up/down.
- Acks are matched by message id plus message text (the CCM sends two strand messages with the same id).
- Journal (CSV, flash): `<dir>/mqtt-<name>-YYYYMMDD.csv`, rows BUILT (seq + full message), ACK (ms), NOACK (no ack in 60 s, or Node-RED stopped; an ack that comes later, within 15 min, is still recorded as a late ACK), MQTT_UP/DOWN, START, ERROR. Last seq kept in `mqtt-<name>-seq.txt`.
- Page `/frmqtt` (furnace) or `/ccmmqtt` (CCM), layout of 22 Dec 2026: four cards (built, acked by the broker with acked-after-reconnect and acked-late counts, not acked, MQTT link with down count and time), the MATCH line (built = acked + not acked + waiting), the day table, the not-acked table (seq, built, why) and the MQTT-down table. A day picker and the last 8 days as links. `&csv=1` download, `&json=1` counts. Tested 22 Dec 2026 in Node-RED 2.2.3 on Node.js 12 with the outage scenarios: 38 built, 25 acked, 13 not acked, MATCH, and the broker log agreed.
- Cleanup every hour: days older than `keep_days` (30), then oldest days while the folder is over `max_mb` (200). Today's file is never deleted.

## What it can and cannot tell
| Question | Answer |
|---|---|
| Did AWS IoT get this message (QoS 1 ack) | Yes, per message |
| Which messages were lost, with their content and time | Yes |
| How many times the MQTT client retried inside one connection | No. Node-RED does not report it. Only "acked after reconnect" is visible |
| Did the dashboard store it | No. An ack only proves AWS IoT received it |

## Import on a gateway
1. Export all flows (backup) and add the export to `flows/`.
2. Open the tab that holds AWS Publish (furnace: "MQTT (one broker)"; CCM: "Site CCM OEE -> Dashboard (2 gateways)").
3. Import the file from `import/` and place the nodes in an empty area.
4. Deploy with "Modified Nodes".
5. Open the page: Last seq rises, Acked equals Built, MATCH.

## Rebuild and test
- `python3 build_mon.py furnace|ccm <export.json> <out.json>` builds the import file from a gateway export (checks the node IDs exist).
- Test (Node-RED 2.2.3 on Node.js 12, local broker that can delay acks): see `test/run.sh`. Furnace test flow: `build_mon.py furnace <export> out.json --test test/work/test.json`; CCM: `test/make_ccm_test.py`. Then `test/scenarios.sh <test flow>` and `python3 test/check.py test/work/data/site_queue/mqtt-*.csv` compares the journal with what the broker really received.

## Test results, 22 Dec 2026 (Node-RED 2.2.3, Node.js 12.22, simulated machines, broker outages, delayed acks, power cut while offline)
- Furnace: 39 messages, 26 acked and all 26 at the broker; 13 not acked and none of them at the broker.
- CCM: 63 messages, 42 acked and all 42 at the broker; 21 not acked and none at the broker. CCM PLC reading was not exercised (PLCs offline in the test); the publish path was.
