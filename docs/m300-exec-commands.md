# M300 shell commands through the Node-RED exec node

The PUSR USR-M300 gives no SSH on our gateways, so shell checks go through a Node-RED `exec` node. Output appears in the debug sidebar. Run one command at a time.

## Command runner tab
`tools/command-runner.json` is a small tab: inject (payload = the command) -> exec -> debug.
1. Import it as a new flow (Ctrl+I).
2. Double-click "RUN (edit payload)", type a command from this page as a string, Done.
3. Deploy with "Modified Nodes", click the inject button, read the debug sidebar.
4. Delete or disable the tab when finished: it can run any command.

Rules
- Commands run through a shell (as root on the gateway we checked), so `|` and `&&` work. Add `2>&1` to see error text.
- The runner stops a command after 10 s.
- Sections A to C only read. Section D changes things.

Tested: the runner tab loads and runs `df -k` in Node-RED 2.2.3 on Node.js 12 on a PC (22 Dec 2026). The exec node itself is how the commands below were run on the furnace gateway on 16 Dec 2026.

## A. Space, memory, CPU (read only)
| Command | Why |
|---|---|
| `df -k` | free space on every partition, before moving or growing logs |
| `df -k /usr/data/program` | free space on the log partition only |
| `du -sk <log folder>` | space the log folder uses now (KB) |
| `ls -l <log folder>` | daily files with size and time: is today's growing, are old days purged |
| `free -m` | RAM used and free (if missing, use the next one) |
| `head -5 /proc/meminfo` | same, works on any Linux |
| `cat /proc/loadavg` | CPU load (1, 5, 15 min); under about 1.0 is comfortable |
| `top -b -n 1 \| head -15` | which program uses the most CPU and memory |
| `uptime` | time since the last reboot |

## B. Time, Node-RED, network (read only)
| Command | Why |
|---|---|
| `date` | gateway clock; it can reset to China time after a reboot, and CSV times use it |
| `node -v` | Node.js version (v12 on the M300): check before using newer code |
| `ps \| grep -i node` | is Node-RED running, and its size |
| `ifconfig` | addresses of LAN, VPN and cellular ports |
| `ip route` | which network reaches the internet |
| `ping -c 3 8.8.8.8` | internet reachable? 0% loss = fine |
| `ping -c 3 google.com` | also checks DNS |

## C. Log file checks (read only)
| Command | Why |
|---|---|
| `tail -3 <log folder>/raw-$(date +%Y%m%d).csv` | last rows of today: still writing, values look right |
| `head -3 <log folder>/raw-$(date +%Y%m%d).csv` | header and first rows of today |
| `wc -l <log folder>/raw-$(date +%Y%m%d).csv` | rows today (one per 10 s = about 8,640 a day) |
| `grep -c "^time" <log folder>/raw-$(date +%Y%m%d).csv` | header lines inside today's file (one more per Node-RED restart; harmless) |

## D. Changes (with care, run once)
| Command | Why |
|---|---|
| `mkdir -p <log folder>` | create the log folder (safe to repeat) |
| `cp <file> <folder>/backup-<file>` | copy a day before changing anything |
| `cat FILE_A FILE_B > <folder>/merged.csv` | join days, oldest first; remove repeated header lines afterwards |
| `find <log folder> -name "raw-*.csv" -mtime +30` | LIST files older than 30 days; add `-delete` only after checking the list |
| `date -s "YYYY-MM-DD HH:MM:SS"` | set the clock after a reset; it changes log times, so only when needed |

## Do not run
- `rm -rf` on `/usr/data/node-red` or `/usr/data/program` (except old log files).
- `reboot`, `poweroff`: counters and flow memory reset.
- Anything that writes to `/` (read-only anyway).
- Never put passwords, keys or certificates into this node or a chat.

## What we saw on one M300 (16 Dec 2026, `df -k`)
| Mount | Size | Note |
|---|---|---|
| `/tmp` | 126 MB | RAM, lost at reboot: never for logs |
| `/` | 194 MB | read-only system |
| `/usr/data/node-red` | 243 MB | Node-RED's own data, do not touch |
| `/usr/data/program` | 5.1 GB | writable flash, 4+ GB free then: logs and journals go here |

Other M300s may differ: run `df -k` on each new gateway and note it in `DEPLOYED.md`.
