# Node-RED standard v4 (generic base for new sites)

Built in the 17 Dec 2026 chat "Node-RED config naming": one flow for any plant, where only CONFIG (tab 1) and SOURCES (tab 2) change per site. Machine types plain / line / cycle / furnace, direct Modbus TCP from CONFIG, one CSV per machine per day, pages at `/<name>/view`, `/<name>/data`, `/<name>/log`, `/<name>/state`.

Status
- Tested on a PC in Node-RED 2.2.3 with a Modbus TCP stub (per its own README). Not tested on an M300: edge get nodes, AWS certificates, free-space check.
- Not deployed on any Site gateway. The live furnace and CCM flows in `flows/` are older, site-specific flows.

Files still to add here (exact bytes, not retyped): `NodeRED_standard_v4.json` and `NodeRED_standard_v4_README.md` from that chat.
