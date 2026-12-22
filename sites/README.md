# Site flows: current and suggested update

One folder per site. Each site keeps two kinds of flow side by side, so a gateway can be updated later from a tested file:

```
sites/<site>/
  current/            the flow as it runs on the gateway today (from a fresh export), placeholders only
  suggested-update/   the same machines rebuilt on standard/v4, tested in Node-RED 2.2.3 on Node.js 12
  NOTES.md            versions, what each machine does, calc changes, what is and isn't tested
```

If no fresh export exists, a file in `current/` is labelled "last built" (the last version made in a chat), not "live".

| Site | Machines | current | suggested-update |
|---|---|---|---|
| Site A | furnaces, CCM | see `flows/` (live exports, 22 Dec 2026) | not built |
| Site B | singeing, stenter, CBR | singeing and CBR: gateway backups 17 Dec 2026. Stenter: offline, two reference files | singeing and CBR: built and tested on Node-RED 2.2.3 / Node.js 12. Stenter: not built |
| Site C | bar straightening line | gateway export 17 Dec 2026 | not built (needs a `bar` CALC block and a decision on per-bar messages) |
