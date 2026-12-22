import json, sys, copy, os
TD = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work', 'data')
src = json.load(open(sys.argv[1])); mon = json.load(open(sys.argv[2]))
T = []
for n in copy.deepcopy(src) + mon:
    if n['type'] == 'mqtt-broker': n.update({"broker": "127.0.0.1", "port": "1883", "tls": "", "usetls": False, "keepalive": "5"})
    if n['type'] == 'tls-config': continue
    if n['id'] == 'c20a50a74242c23d':
        f = n['func'].replace("STRAND_GAP_MS: 15000", "STRAND_GAP_MS: 2000").replace("'/usr/data/program/site_log/'", "'" + TD + "/site_log/'")
        f = f.replace("ip: '192.168.1.13'", "ip: '127.0.0.1'").replace("ip: '192.168.1.33'", "ip: '127.0.0.1'")
        n['func'] = f
    if n['id'] in ('a6b717633fba73d7', 'afacdeefda1d8019'): n['repeat'] = '6'
    if n['id'] == 'mon_fCfg': n['func'] = n['func'].replace("/usr/data/program/site_queue/", TD + '/site_queue/').replace("ack_wait_s: 60", "ack_wait_s: 15")
    T.append(n)
json.dump(T, open(sys.argv[3], 'w'))
print(len(T))
