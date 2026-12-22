#!/bin/bash
# Test helpers. Set NODE12 to a Node.js 12 binary and NR to a folder with node-red@2.2.3 and aedes installed:
#   mkdir nr && cd nr && npm init -y && npm i node-red@2.2.3 aedes@0.51   (and: npm i node@12 for the Node 12 binary)
T="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; W="$T/work"; mkdir -p "$W/ud"
NODE12=${NODE12:-node}; NR=${NR:-$HOME/nr}
cat > "$W/settings.js" <<S
module.exports = { uiPort: 1880, userDir: '$W/ud', flowFile: 'flows.json', httpAdminRoot: '/', httpNodeRoot: '/', logging:{console:{level:'info'}} };
S
start_broker(){ (cd "$NR" && NODE_PATH="$NR/node_modules" node "$T/broker.js" 1883 >> "$W/b.out" 2>&1 &); sleep 1; }
stop_broker(){ pkill -f "$T/broker.js"; sleep 0.5; }
start_nr(){ ("$NODE12" "$NR/node_modules/node-red/red.js" -s "$W/settings.js" >> "$W/nr.out" 2>&1 &); sleep 10; }
kill_nr(){ pkill -9 -f '^node-red'; sleep 2; }
