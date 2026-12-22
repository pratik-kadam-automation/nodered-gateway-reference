# Site C (deployment DP_SITE_003, gateway GW_SITE_003_000001)

Versions: Node-RED 2.2.3 on the M300 (as Pratik stated). Node.js not checked on this gateway yet.

## current
- `current/sitec_171226.json`: gateway export of 17 Dec 2026 (file name from Pratik: site_c_flows_171226). This is the live version.
- `current/sitec_flow_full_24nov.json`: the 24 Nov 2026 build it came from. Same nodes; the 17 Dec export differs in 7 nodes ("Count / Event new" wired in, "Drain Send Queue" changed, wiring of the log readers, "MQTT Online Flag").

What the flow does: edge get groups (entry/exit sensors, roller speeds and currents, vibration V1/V2, roller kW), bar length per bar ("Count / Event new", state kept in file context), energy accumulator, vibration status, 7-day local store with a send queue and drain, `/logs` page, VPN copy.
It sends one message per bar (production count, kWh deltas) plus periodic data.

## suggested-update
`suggested-update/sitec_v4.json`: the v4 standard with two new CALC blocks, `bar` and `vib`. Bar totals go in the regular message every 30 s (decided by Pratik, 22 Dec 2026).

Keys sent every 30 s (one message):
- From the bar line: `production_count`, `bar_length_m`, `bar_weight_kg` (valid bars only), `invalid_length_count`, `possible_merge_count`, `top_kwh_delta`, `bottom_kwh_delta`, `machine_running`, `in_bar_diameter`.
- From each vibration sensor (prefix `v1_`, `v2_`), only while that motor runs: `vel_x/y/z`, `vel_max`, `vel_zone`, `acc_x/y/z`, `acc_max`, `acc_zone`, `temp`, `temp_zone`, `zone` (0 good, 1 acceptable, 2 alarm, 3 danger, as numbers). `offline_s` when the sensor did not answer.
- The dashboard needs these parameters before MQTT is switched on. The names follow the current flow where one existed; the values are now sums per 30 s, not one bar per message.

What is the same as the current flow: bar detection and length (entry/exit sensors, line speed while rollers turn, -1.0 s calibration, 2.0 to 10.5 m valid range, merge check by entry pulses and exit time), weight from diameter and 7850 kg/m3, energy from drive power with braking as 0, vibration zones (ISO 2372 class II limits), running = Auto and both rollers turning with a 9 s hold, VPN copy to the same topic.

What changes:
- No per-bar event, no `bar_seq`, no `tag_notes`, no `event_time` (the 30 s message has no timestamp, as the standard says).
- Counts are kept until AWS acknowledges the message (QoS 1). While the broker is down, or a message gets no acknowledgement within 15 minutes, the counts stay waiting and go in a later message. This replaces the current file queue. Added for this site only (GATE plus an "AWS acked" node); a candidate for the next version of the standard.
- State lives in memory, not in file context: a Node-RED restart in the middle of a bar loses that bar, and the no-load current and average exit times are learned again.
- The `/logs` page is replaced by `/siteb/view`, `/sitec/data`, `/sitec/log` and `/sitec/state`. The CSV log has one row every 10 s with the last bar's length, weight, valid and merge flags.
- Vibration "sensor offline" is noticed after 10 s without a reading (current: on the first bad read).

Tested 22 Dec 2026 in Node-RED 2.2.3 on Node.js 12.22 with fake sensor readings and a local MQTT broker: three bars passed the sensors (two of 15 s at 40 m/min, one of 5 s). The two long bars were counted at 9.33 m each and the short one was ignored, as in the current flow. The broker was stopped for 38 s while the third bar finished: the messages during the outage were held, and the bar and its energy arrived in the first message after reconnecting. Totals at the broker: 2 bars, 18.66 m, no duplicates.
Not tested on the M300: edge get nodes, the real sensors, AWS certificates. Check the bar lengths against a few bars measured with a tape before switching.
