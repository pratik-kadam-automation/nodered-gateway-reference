# Next updates (to do)

Status as of 29 Dec 2026 (see the table). Items not marked there are planned only. When an item is done, move it to the README or DEPLOYED.md and say where it was tested (PC simulation or the gateway).

## Status for CCM, 29 Dec 2026
| Item | State | Tested where |
|---|---|---|
| Versioning | Partly. CONFIG has `CORE_VERSION` 1.0 and `CALC_VERSION` ccm-1.0, shown only under the CONFIG node. Not on a gateway page or `/state`. Furnace flow: none. | Code run on PC, Node.js 12 |
| Health block | Not built. Next deployment. | - |
| Sample data test | CCM reset test added: `tools/ccm-reset-test/test.js`. It runs the function code only, not inside Node-RED 2.2.3. | PC, Node.js 12 |
| HMI reset merge | Built and deployed 29 Dec (full deploy). Not yet seen on a real reset. | PC simulation only |
| Trimmed JSON (CONFIG `SEND` list) | Deployed. One S1 message checked; S2 not checked. | Gateway (S1) |
| MQTT auto back on after DISABLE (`AUTO_ON_H` 4) | Deployed. | GATE logic on PC only |
| Drain queue | Not used. Look again next deployment if monitor losses grow. | - |

Limits of the reset merge as built:
- Held values are cleared when the message is handed to the MQTT tab with MQTT on, not on the AWS ack.
- Two resets while MQTT is off keep only the larger value of each.
- A reboot within about 30 s of the send could send the held values twice.
- A reset is detected only when a cut counter goes down. "PLC disconnect is never a reset" has not been tested.

## Status for standard v4, 29 Dec 2026
Version labels and the MQTT monitor are in v4 core 4.1 (PC test only, see `standard/v4/README.md`). Still not in v4: health block and the other rows in section 5.

## 0. Export the current furnace flow
An export with the v3 CALC (28 Dec, `extra_tags` false) is now in `flows/`. Export again if the gateway was changed after it. The furnace `extra_tags` setting and the merge node's key list are still to be changed on site.

## 1. Versioning, per machine type
Machines are different kinds of equipment (furnace, CCM, line, and so on), so one flow does not fit all and each machine type has its own CALC with its own version. Apart from CONFIG and CALC, the flow is mostly the same everywhere; the only other changes are small ones such as the HTML pages.

Plan:
- One **core version** for the shared parts (GATE, LOG, PURGE, STATE, HTTP, MQTT).
- One **CALC version per machine type** (furnace, CCM / cycle, line, plain).
- Both versions are written in the CONFIG node, and a flow export in `flows/` is tagged with them.
- Show the versions on the gateway page and in `/<name>/state`, so each gateway tells you what it runs.
- Open question: whether the versions are also sent in the MQTT message. The standard says only numbers go to the cloud, and the dashboard needs a matching parameter first. Not decided.

## 2. Health block
Add a small status block per gateway: free flash space, journal/unacked count, last good send.
- The queue add-on is not used (watch-only monitor chosen), so "queue size" means the monitor's unacked count, not a send queue.
- Not checked on any M300: writing to `/usr/data/program/site_queue`, free flash on the CCM gateway (see DEPLOYED.md).

## 3. Testing with sample data
Check flows with sample data before they go on a gateway, not by hand on each one.
- `tools/tap-rule-lab` already does this for the furnace tap rule.
- The same kind of test for the CCM reset case is in `tools/ccm-reset-test/`.
- Test on Node-RED 2.2.3 / Node.js 12, like the M300 (see CLAUDE.md).

## 4. CCM: HMI reset merge
Request on 28 Dec 2026, as understood by Pratik: when the HMI resets, push the last known PLC values into their tags so no cut count or length is missed. His reading is to merge that into the next regular message and not send it separately.

Rules to keep:
- On reset, store the last values as pending, and keep them in a file so they survive a reboot.
- Add the pending values to the next regular message once, then clear them only after the message is published.
- A PLC disconnect must never be counted as a reset.
- If the reset and the regular send land together, the delta is added once, never twice.

Built and deployed 29 Dec (see the status table and its limits). The CCM flow is not yet ported to standard v4 (see `standard/v4/README.md`).

## 5. Built for a site but not yet in standard v4
Checked 29 Dec 2026 by reading the site notes and searching the v4 and `flows/` code.

| Feature | Where it exists now |
|---|---|
| HMI reset hold of pre-reset values | Site A CCM v1.0 |
| Furnace v3 tap rule with power-cut check and saved state | Site A furnace, 28 Dec export |
| CCM strand reading (SLMP) and its CALC | Site A CCM; v4 has only a generic `cycle` type |
| Counter rules `reset_max`, `min_drop` | `sites/site-b/suggested-update/stenter_v4.json` |
| Counts kept until AWS acks (GATE + "AWS acked") | `sites/site-c/suggested-update/sitec_v4.json` |

