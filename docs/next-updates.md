# Next updates (to do)

Status as of 28 Dec 2026: all of this is planned. Nothing here is built or tested yet. When an item is done, move it to the README or DEPLOYED.md and say where it was tested (PC simulation or the gateway).

## 0. Export the current furnace flow
The furnace gateway was moved to the v3 CALC on 28 Dec 2026 (per Pratik), but the only export in `flows/` is from 22 Dec. Export it from the gateway, add it with the placeholders, then update DEPLOYED.md. The furnace `extra_tags` setting and the merge node's key list are still to be changed on site.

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
- Add the same kind of test for the CCM reset case below.
- Test on Node-RED 2.2.3 / Node.js 12, like the M300 (see CLAUDE.md).

## 4. CCM: HMI reset merge
Request on 28 Dec 2026, as understood by Pratik: when the HMI resets, push the last known PLC values into their tags so no cut count or length is missed. His reading is to merge that into the next regular message and not send it separately. The current CCM flow is still to be shared before this is built.

Rules to keep:
- On reset, store the last values as pending, and keep them in a file so they survive a reboot.
- Add the pending values to the next regular message once, then clear them only after the message is published.
- A PLC disconnect must never be counted as a reset.
- If the reset and the regular send land together, the delta is added once, never twice.

Not built. The CCM flow is also not yet ported to standard v4 (see `standard/v4/README.md`).
