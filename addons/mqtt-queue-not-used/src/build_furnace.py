"""Builds the furnace MQTT tab with the MQTT check added, from Pratik's live export.
usage: python3 -I build_furnace.py <export.json> <out_tab.json> [--test <out_full_test.json>]"""
import json, sys, copy
sys.path.insert(0, '/home/user/vqbuild')
from build import block
src = json.load(open(sys.argv[1]))
TAB = '26ea326ceadd30e5'; BROKER = '5b7eaca0d322569b'; MERGE = 'ab5d17b08b6618a4'; OLD_OUT = '8cc6c9d6a9a181aa'
tabnodes = [copy.deepcopy(n) for n in src if n.get('id') == TAB or n.get('z') == TAB]
assert any(n['id'] == MERGE for n in tabnodes) and any(n['id'] == OLD_OUT for n in tabnodes)
out = []
for n in tabnodes:
    if n['id'] == OLD_OUT: continue                       # replaced by the checked MQTT out
    if n['id'] == MERGE: n['wires'] = [['vq_fQ', '37322a599bcc716f']]
    if n['id'] == TAB:
        n['info'] = n.get('info', '') + "\nMQTT CHECK (22 Dec 2026): every message gets a seq number, waits on the gateway until AWS acks it, is resent with tries+1, and is journalled in /usr/data/program/site_queue. Page: /frmqtt"
    out.append(n)
cfg_over = [("name: 'FR',", "name: 'FR',")]
blk = block(TAB, BROKER, tab=False, cfg_override=cfg_over)
for n in blk:
    if n['id'] == 'vq_lin': continue
    if n['id'] == 'vq_cmt': n['name'] = 'MQTT CHECK: edit only CONFIG (mqtt check). merge -> MQTT QUEUE -> AWS Publish. Page: /frmqtt'
    if n['id'] == 'vq_fCfg': n['name'] = 'CONFIG (mqtt check)'
    if n['id'] == 'vq_mout': n['name'] = 'AWS Publish (QoS 1, checked)'
    if n['id'] == 'vq_hin': n['url'] = '/frmqtt'
    if 'y' in n: n['y'] += 380
    out.append(n)
json.dump(out, open(sys.argv[2], 'w'), indent=1)
print('tab nodes', len(out))

if len(sys.argv) > 4 and sys.argv[3] == '--test':
    # full flow for the local test: his other tabs unchanged, edge get nodes -> simulated meters,
    # broker -> local test broker, folders -> local, heats shortened so they happen in minutes
    full = [copy.deepcopy(n) for n in src if not (n.get('id') == TAB or n.get('z') == TAB)] + copy.deepcopy(out)
    T = []
    for n in full:
        if n['type'] == 'edge get node':
            n = {"id": n['id'], "type": "function", "z": n['z'], "name": "SIM " + n['nodeid'], "x": n['x'], "y": n['y'], "wires": n['wires'],
                 "outputs": 1, "libs": [], "func": "msg.payload = String(global.get('sim')('" + n['nodeid'] + "')); return msg;"}
        if n['type'] == 'mqtt-broker':
            n.update({"broker": "127.0.0.1", "port": "1883", "tls": "", "usetls": False, "keepalive": "5"})
        if n['type'] == 'tls-config': continue
        if n['type'] == 'function' and 'CONFIG (edit me)' in (n.get('name') or ''):
            f = n['func']
            f = f.replace("start_kw: 1000, start_s: 30", "start_kw: 1000, start_s: 3").replace("end_kw: 100, end_hold_s: 60", "end_kw: 100, end_hold_s: 3")
            f = f.replace("min_min: 30, min_kwh: 500", "min_min: 0.5, min_kwh: 1").replace("send_every_s: 30", "send_every_s: 5")
            f = f.replace("'/usr/data/program/site_log'", "'/home/user/nrtest/data/site_log'").replace("'/usr/data/program/site_queue'", "'/home/user/nrtest/data/site_queue'")
            f = f.replace("kwh_max_jump: 100", "kwh_max_jump: 100000")
            n['func'] = f
        if n['id'] == 'vq_fCfg':
            n['func'] = n['func'].replace("/usr/data/program/site_queue/", "/home/user/nrtest/data/site_queue/").replace("ack_timeout_s: 30", "ack_timeout_s: 10").replace("add_seq: false", "add_seq: true")
        if n['type'] == 'inject' and n.get('topic') == '__send__': n['repeat'] = '5'
        T.append(n)
    # simulated meters: a heat of 70 s at ~3000 kW per meter, then 20 s off; kWh counters integrate
    T.append({"id": "sim_init", "type": "inject", "z": TAB, "name": "sim init", "props": [], "once": True, "onceDelay": "0.1", "repeat": "", "x": 100, "y": 900, "wires": [["sim_fn"]]})
    T.append({"id": "sim_fn", "type": "function", "z": TAB, "name": "meter simulator", "outputs": 1, "libs": [], "x": 300, "y": 900, "wires": [[]],
              "func": "var t0=Date.now(), off={F1:0,F2:25,F3:50,F4:75};\nglobal.set('sim', function(p){var f=p.slice(0,2), m=p.slice(3,5), q=p.slice(6);var s=((Date.now()-t0)/1000+off[f])%90;var kw=(s<70)?(2900+(m==='M1'?100:0)):0;\nif(q==='kW')return kw;var k=global.get('simk')||{};var key=f+m, last=k[key+'t']||Date.now();k[key]=(k[key]||1000)+kw*(Date.now()-last)/3600000;k[key+'t']=Date.now();global.set('simk',k);return Math.round(k[key]*100)/100;});\nreturn null;"})
    json.dump(T, open(sys.argv[4], 'w'), indent=1)
    print('test flow nodes', len(T))
