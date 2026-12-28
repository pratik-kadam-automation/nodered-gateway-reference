# Node-RED gateway reference (PUSR M300)

Reference for Node-RED flows on PUSR M300 gateways (Node-RED 2.2.3, Node.js 12): what is live, what to do and what not to, and the add-ons built for it.

This is a public copy. Client identifiers are replaced with placeholders, so these files are NOT byte-exact gateway exports:

| Placeholder | Stands for |
|---|---|
| `Site A`, `site-a-*`, `Site`, `site_*` paths and globals | the client name and its short prefix |
| `DP_SITE_001`, `GW_SITE_001_00000N`, `MC_SITE_00000N` | deployment, gateway (and MQTT client) and machine IDs |
| `YOUR-ENDPOINT-ats.iot.ap-south-1.amazonaws.com` | the AWS IoT endpoint |
| `gateway-certificate.pem.crt`, `gateway-private.pem.key`, `gateway-ca.pem` | certificate file names |
| `192.168.1.x`, `10.0.0.x` | plant and VPN addresses |
| `/frview`, `/frmqtt`, `/ccmmqtt` ... | page paths (the live ones carry the site prefix) |

Certificate and key contents are never stored here.

| Folder | What it is |
|---|---|
| `flows/` | Exports from each gateway with the placeholders above, one file per gateway and date. Add a new file each time you export from a gateway; change nothing else by hand. |
| `addons/mqtt-monitor/` | Watch-only MQTT monitor (seq, AWS ack / no ack, journal, daily page). Source, import files and test harness. |
| `addons/mqtt-queue-not-used/` | Queue/resend version built on 22 Dec 2026. Not used: you chose watch-only. Kept as a record. |
| `standard/v4/` | Node-RED standard v4: the generic base flow for new sites, with its README. Tested in Node-RED 2.2.3 on Node.js 12 on a PC, not on an M300 or any gateway yet. |
| `sites/` | One folder per site with the current flow and a suggested v4 update. |
| `docs/m300-exec-commands.md`, `tools/command-runner.json` | Shell commands through the exec node (no SSH on the M300), and a small tab to run them |
| `docs/next-updates.md` | To-do list: versioning per machine type, health block, sample-data tests, CCM reset merge. Planned only, nothing tested. |
| `DEPLOYED.md` | What is actually running on each gateway, and what was checked. |

## Before anything else: get the gateway's versions
Every flow here is built and tested for one runtime. Before building or changing a flow for any gateway, get its versions and test only on those:
- Node-RED: editor menu > About (or the version shown at the bottom of the menu).
- Node.js: `node -v` through the exec node (see `docs/m300-exec-commands.md`).

Known so far: the Site A furnace and CCM M300s run Node-RED 2.2.3 (Pratik, Dec 2026) and Node.js v12 (noted on the furnace gateway, 16 Dec 2026). Record each new gateway's versions in `DEPLOYED.md`.

## How to change a gateway
1. On the gateway: Menu > Export > All flows > Download. Add it to `flows/` as `<site>_<gateway id>_<YYYY-MM-DD>.json` and commit before changing anything.
2. Change only CONFIG nodes, or build an add-on from `addons/` against that export.
3. Test with the add-on's test harness (Node-RED 2.2.3 on Node.js 12, like the M300).
4. Import on the gateway, deploy with "Modified Nodes", check on site.
5. Export again, add it to `flows/`, and update `DEPLOYED.md` with the date and what you checked.

## Rules
- Node.js 12 on the M300: no `?.` or `??`.
- Logs and journals live on flash under `/usr/data/program/`, never `/tmp`.
- Never paste certificate or key contents into a flow or this repo.
