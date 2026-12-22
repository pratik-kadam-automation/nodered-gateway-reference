"""Monitor-only add-on for the Site furnace MQTT tab. No existing node is changed.
usage: python3 -I build_mon.py <export.json> <out_import.json> [--test <out_full_test.json>]"""
import json, sys, copy
import os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src') + os.sep
SITES = {
 'furnace': dict(TAB='26ea326ceadd30e5', OUT='8cc6c9d6a9a181aa', DBG='37322a599bcc716f', NAME='FR', URL='/frmqtt', DBGNAME="'all furnaces'"),
 'ccm': dict(TAB='702c76e3727be349', OUT='d646853168779aac', DBG='9ed10dccb3b48922', NAME='CCM', URL='/ccmmqtt', DBGNAME="'SENT to AWS'", Y=1060),
}
SITE = SITES[sys.argv.pop(1)]
TAB, OUT, DBG = SITE['TAB'], SITE['OUT'], SITE['DBG']
def fn(id, name, f, outputs, wires, x, y):
    return {"id": id, "type": "function", "z": TAB, "name": name, "func": open(D + f).read(), "outputs": outputs, "noerr": 0,
            "initialize": "", "finalize": "", "libs": [], "x": x, "y": y, "wires": wires}
def chg(id, name, val, wires, x, y):
    return {"id": id, "type": "change", "z": TAB, "name": name, "rules": [{"t": "set", "p": "mon_from", "pt": "msg", "to": val, "tot": "str"}],
            "action": "", "property": "", "from": "", "to": "", "reg": False, "x": x, "y": y, "wires": wires}
Y = SITE.get('Y', 420)
N = [
 {"id": "mon_cmt", "type": "comment", "z": TAB, "name": "MQTT MONITOR (watch only, sends nothing). Edit only CONFIG (mqtt monitor). Page: " + SITE['URL'], "info": "", "x": 380, "y": Y, "wires": []},
 {"id": "mon_iCfg", "type": "inject", "z": TAB, "name": "load monitor config", "props": [], "repeat": "", "crontab": "", "once": True, "onceDelay": "1", "topic": "", "x": 150, "y": Y + 50, "wires": [["mon_fCfg"]]},
 dict(fn("mon_fCfg", "CONFIG (mqtt monitor)", "cfg.js", 1, [["mon_fin"]], 370, Y + 50), func=open(D + 'cfg.js').read().replace("name: 'FR',", "name: '" + SITE['NAME'] + "',")),
 {"id": "mon_fin", "type": "file in", "z": TAB, "name": "read last seq", "filename": "", "format": "utf8", "chunk": False, "sendError": False, "encoding": "none", "allProps": False, "x": 570, "y": Y + 50, "wires": [["mon_fM"]]},
 {"id": "mon_cFin", "type": "catch", "z": TAB, "name": "no seq file yet", "scope": ["mon_fin"], "uncaught": False, "x": 580, "y": Y + 90, "wires": [["mon_fM"]]},
 {"id": "mon_cDbg", "type": "complete", "z": TAB, "name": "copy of each message (via " + SITE['DBGNAME'] + " debug)", "scope": [DBG], "uncaught": False, "x": 240, "y": Y + 140, "wires": [["mon_fM"]]},
 {"id": "mon_cOut", "type": "complete", "z": TAB, "name": "AWS ack (QoS 1)", "scope": [OUT], "uncaught": False, "x": 160, "y": Y + 180, "wires": [["mon_sAck"]]},
 chg("mon_sAck", "mark ack", "complete", [["mon_fM"]], 360, Y + 180),
 {"id": "mon_kOut", "type": "catch", "z": TAB, "name": "publish error", "scope": [OUT], "uncaught": False, "x": 160, "y": Y + 220, "wires": [["mon_sErr"]]},
 chg("mon_sErr", "mark error", "catch", [["mon_fM"]], 360, Y + 220),
 {"id": "mon_stat", "type": "status", "z": TAB, "name": "AWS Publish status", "scope": [OUT], "x": 170, "y": Y + 260, "wires": [["mon_fM"]]},
 {"id": "mon_iTick", "type": "inject", "z": TAB, "name": "check every 10 s", "props": [{"p": "topic", "vt": "str"}], "repeat": "10", "crontab": "", "once": True, "onceDelay": "5", "topic": "__mon_tick__", "x": 170, "y": Y + 300, "wires": [["mon_fM"]]},
 fn("mon_fM", "MQTT MONITOR", "monitor.js", 2, [["mon_fJ"], ["mon_fSeq"]], 600, Y + 200),
 {"id": "mon_fJ", "type": "file", "z": TAB, "name": "journal (append)", "filename": "", "appendNewline": False, "createDir": True, "overwriteFile": "false", "encoding": "none", "x": 820, "y": Y + 180, "wires": [[]]},
 {"id": "mon_fSeq", "type": "file", "z": TAB, "name": "last seq (overwrite)", "filename": "", "appendNewline": False, "createDir": True, "overwriteFile": "true", "encoding": "none", "x": 830, "y": Y + 230, "wires": [[]]},
 {"id": "mon_hin", "type": "http in", "z": TAB, "name": "GET " + SITE['URL'], "url": SITE['URL'], "method": "get", "upload": False, "swaggerDoc": "", "x": 150, "y": Y + 360, "wires": [["mon_fPr"]]},
 fn("mon_fPr", "pick day", "pagereq.js", 2, [["mon_fin2"], ["mon_hres"]], 340, Y + 360),
 {"id": "mon_fin2", "type": "file in", "z": TAB, "name": "read journal", "filename": "", "format": "utf8", "chunk": False, "sendError": False, "encoding": "none", "allProps": False, "x": 530, "y": Y + 360, "wires": [["mon_fPage"]]},
 {"id": "mon_cPg", "type": "catch", "z": TAB, "name": "no file that day", "scope": ["mon_fin2"], "uncaught": False, "x": 540, "y": Y + 400, "wires": [["mon_fPage"]]},
 fn("mon_fPage", "build page", "page.js", 1, [["mon_hres"]], 730, Y + 360),
 {"id": "mon_hres", "type": "http response", "z": TAB, "name": "", "statusCode": "", "headers": {"Cache-Control": "no-store"}, "x": 900, "y": Y + 360, "wires": []},
 {"id": "mon_iPurge", "type": "inject", "z": TAB, "name": "hourly", "props": [], "repeat": "3600", "crontab": "", "once": True, "onceDelay": "120", "topic": "", "x": 140, "y": Y + 450, "wires": [["mon_fPurge"]]},
 fn("mon_fPurge", "delete old journals", "purge.js", 1, [["mon_exec"]], 330, Y + 450),
 {"id": "mon_exec", "type": "exec", "z": TAB, "command": "", "addpay": "payload", "append": "", "useSpawn": "false", "timer": "60", "winHide": False, "oldrc": False, "name": "run cleanup", "x": 520, "y": Y + 450, "wires": [["mon_dbgP"], ["mon_dbgP"], []]},
 {"id": "mon_dbgP", "type": "debug", "z": TAB, "name": "monitor cleanup errors", "active": True, "tosidebar": True, "console": False, "tostatus": False, "complete": "payload", "targetType": "msg", "x": 730, "y": Y + 450, "wires": []},
]
src = json.load(open(sys.argv[1]))
ids = {n['id'] for n in src}
assert OUT in ids and DBG in ids and not any(n['id'] in ids for n in N)
json.dump(N, open(sys.argv[2], 'w'), indent=1)
print('monitor nodes', len(N))
if len(sys.argv) > 4 and sys.argv[3] == '--test':
    TD = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'test', 'work', 'data')
    full = copy.deepcopy(src) + copy.deepcopy(N)
    T = []
    for n in full:
        if n['type'] == 'edge get node':
            n = {"id": n['id'], "type": "function", "z": n['z'], "name": "SIM " + n['nodeid'], "x": n['x'], "y": n['y'], "wires": n['wires'],
                 "outputs": 1, "libs": [], "func": "msg.payload = String(global.get('sim')('" + n['nodeid'] + "')); return msg;"}
        if n['type'] == 'mqtt-broker': n.update({"broker": "127.0.0.1", "port": "1883", "tls": "", "usetls": False, "keepalive": "5"})
        if n['type'] == 'tls-config': continue
        if n['type'] == 'function' and 'CONFIG (edit me)' in (n.get('name') or ''):
            f = n['func'].replace("start_kw: 1000, start_s: 30", "start_kw: 1000, start_s: 3").replace("end_kw: 100, end_hold_s: 60", "end_kw: 100, end_hold_s: 3")
            f = f.replace("min_min: 30, min_kwh: 500", "min_min: 0.5, min_kwh: 1").replace("send_every_s: 30", "send_every_s: 5").replace("kwh_max_jump: 100", "kwh_max_jump: 100000")
            f = f.replace("'/usr/data/program/site_log'", "'" + TD + "/site_log'")
            n['func'] = f
        if n['id'] == 'mon_fCfg': n['func'] = n['func'].replace("/usr/data/program/site_queue/", TD + "/site_queue/").replace("ack_wait_s: 60", "ack_wait_s: 15")
        if n['type'] == 'inject' and n.get('topic') == '__send__': n['repeat'] = '5'
        T.append(n)
    T.append({"id": "sim_init", "type": "inject", "z": TAB, "name": "sim init", "props": [], "once": True, "onceDelay": "0.1", "repeat": "", "x": 100, "y": 1000, "wires": [["sim_fn"]]})
    T.append({"id": "sim_fn", "type": "function", "z": TAB, "name": "meter simulator", "outputs": 1, "libs": [], "x": 300, "y": 1000, "wires": [[]],
              "func": "var t0=Date.now(), off={F1:0,F2:25,F3:50,F4:75};\nglobal.set('sim', function(p){var f=p.slice(0,2), m=p.slice(3,5), q=p.slice(6);var s=((Date.now()-t0)/1000+off[f])%90;var kw=(s<70)?(2900+(m==='M1'?100:0)):0;\nif(q==='kW')return kw;var k=global.get('simk')||{};var key=f+m, last=k[key+'t']||Date.now();k[key]=(k[key]||1000)+kw*(Date.now()-last)/3600000;k[key+'t']=Date.now();global.set('simk',k);return Math.round(k[key]*100)/100;});\nreturn null;"})
    json.dump(T, open(sys.argv[4], 'w'), indent=1)
    print('test nodes', len(T))
