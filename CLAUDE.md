# Rules for Claude working with this repo

1. Before building or changing any Node-RED flow, ask for the target gateway's Node-RED version and Node.js version (or read them from DEPLOYED.md if already recorded there). Build only for those, and test only on that exact pair. Don't test other versions.
2. Start from what is here: the standard in `standard/`, the add-ons in `addons/`, the exec commands in `docs/`. Per client, only CONFIG and CALC change; don't rebuild the rest.
3. Node.js 12 on the M300: no `?.`, no `??`, no newer built-ins.
4. Don't assume: state only what was tested, and say where it was tested (PC simulation or the gateway).
5. This repo is public: placeholders only, no client names, gateway IDs, endpoints, IPs or certificate contents.
