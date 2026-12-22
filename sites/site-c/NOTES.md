# Site C (deployment DP_SITE_003, gateway GW_SITE_003_000001)

Versions: Node-RED 2.2.3 on the M300 (as Pratik stated). Node.js not checked on this gateway yet.

## current
- `current/sitec_171226.json`: gateway export of 17 Dec 2026 (file name from Pratik: site_c_flows_171226). This is the live version.
- `current/sitec_flow_full_24nov.json`: the 24 Nov 2026 build it came from. Same nodes; the 17 Dec export differs in 7 nodes ("Count / Event new" wired in, "Drain Send Queue" changed, wiring of the log readers, "MQTT Online Flag").

What the flow does: edge get groups (entry/exit sensors, roller speeds and currents, vibration V1/V2, roller kW), bar length per bar ("Count / Event new", state kept in file context), energy accumulator, vibration status, 7-day local store with a send queue and drain, `/logs` page, VPN copy.
It sends one message per bar (production count, kWh deltas) plus periodic data.

## suggested-update
Not built. The v4 standard sends one snapshot every 30 s and no events. This flow is built around one message per bar, so a v4 version needs:
- a new `bar` block in CALC (entry/exit sensors, length per bar, calibration offset), and
- a decision on the per-bar message: keep it as an event, or send bar counts and length as window values in the 30 s snapshot.
