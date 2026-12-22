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
| Site B | singeing, stenter, CBR | waiting for exports | not built |
| Site C | bar straightening line | waiting for export | not built (needs its own CALC block for bar length and energy per cycle) |
