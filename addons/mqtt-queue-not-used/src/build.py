import json, sys
def fn(id, name, file, outputs, wires, x, y, z):
    return {"id":id,"type":"function","z":z,"name":name,"func":open(file).read(),"outputs":outputs,"noerr":0,"initialize":"","finalize":"","libs":[],"x":x,"y":y,"wires":wires}
def block(z, broker_id, tab=True, label="MQTT CHECK", cfg_override=None):
    cfg = open('cfg.js').read()
    if cfg_override:
        for a,b in cfg_override: cfg = cfg.replace(a,b)
    N = []
    if tab: N.append({"id":z,"type":"tab","label":label,"disabled":False,"info":"Numbers every MQTT message (seq), keeps it until the broker acks it, resends with tries+1, journals every step, page at /mqttcheck"})
    N += [
     {"id":"vq_cmt","type":"comment","z":z,"name":"MQTT CHECK: edit only CONFIG. Wire your message builder to 'MQTT CHECK IN' (link) instead of your MQTT out.","info":"","x":420,"y":40,"wires":[]},
     {"id":"vq_iCfg","type":"inject","z":z,"name":"load config on deploy","props":[],"repeat":"","crontab":"","once":True,"onceDelay":"1","topic":"","x":150,"y":100,"wires":[["vq_fCfg"]]},
     dict(fn("vq_fCfg","CONFIG","cfg.js",1,[["vq_fRes"]],350,100,z), func=cfg),
     fn("vq_fRes","restore seq + waiting msgs","restore.js",2,[["vq_fin"],["vq_fQ"]],580,100,z),
     {"id":"vq_fin","type":"file in","z":z,"name":"read file","filename":"","format":"utf8","chunk":False,"sendError":False,"encoding":"none","allProps":False,"x":800,"y":80,"wires":[["vq_fRes"]]},
     {"id":"vq_cRes","type":"catch","z":z,"name":"file missing","scope":["vq_fin"],"uncaught":False,"x":790,"y":130,"wires":[["vq_fRes"]]},
     {"id":"vq_lin","type":"link in","z":z,"name":"MQTT CHECK IN","links":[],"x":185,"y":220,"wires":[["vq_fQ"]]},
     {"id":"vq_iTick","type":"inject","z":z,"name":"tick 5 s","props":[{"p":"topic","vt":"str"}],"repeat":"5","crontab":"","once":True,"onceDelay":"3","topic":"__vq_tick__","x":160,"y":270,"wires":[["vq_fQ"]]},
     fn("vq_fQ","MQTT QUEUE (seq, tries, ack)","queue.js",3,[["vq_mout"],["vq_fJ"],["vq_fSeq"]],440,240,z),
     {"id":"vq_mout","type":"mqtt out","z":z,"name":"MQTT out (QoS 1)","topic":"","qos":"1","retain":"false","respTopic":"","contentType":"","userProps":"","correl":"","expiry":"","broker":broker_id,"x":730,"y":200,"wires":[]},
     {"id":"vq_fJ","type":"file","z":z,"name":"journal (append)","filename":"","appendNewline":False,"createDir":True,"overwriteFile":"false","encoding":"none","x":720,"y":250,"wires":[[]]},
     {"id":"vq_fSeq","type":"file","z":z,"name":"seq file (overwrite)","filename":"","appendNewline":False,"createDir":True,"overwriteFile":"true","encoding":"none","x":730,"y":300,"wires":[[]]},
     {"id":"vq_comp","type":"complete","z":z,"name":"broker ack","scope":["vq_mout"],"uncaught":False,"x":170,"y":330,"wires":[["vq_fQ"]]},
     {"id":"vq_catch","type":"catch","z":z,"name":"publish error","scope":["vq_mout"],"uncaught":False,"x":170,"y":370,"wires":[["vq_fQ"]]},
     {"id":"vq_stat","type":"status","z":z,"name":"MQTT status","scope":["vq_mout"],"x":170,"y":410,"wires":[["vq_fQ"]]},
     {"id":"vq_hin","type":"http in","z":z,"name":"","url":"/mqttcheck","method":"get","upload":False,"swaggerDoc":"","x":160,"y":480,"wires":[["vq_fPr"]]},
     fn("vq_fPr","pick day","pagereq.js",2,[["vq_fin2"],["vq_hres"]],350,480,z),
     {"id":"vq_fin2","type":"file in","z":z,"name":"read journal","filename":"","format":"utf8","chunk":False,"sendError":False,"encoding":"none","allProps":False,"x":540,"y":480,"wires":[["vq_fPage"]]},
     {"id":"vq_cPg","type":"catch","z":z,"name":"no file that day","scope":["vq_fin2"],"uncaught":False,"x":550,"y":530,"wires":[["vq_fPage"]]},
     fn("vq_fPage","build page","page.js",1,[["vq_hres"]],740,480,z),
     {"id":"vq_hres","type":"http response","z":z,"name":"","statusCode":"","headers":{},"x":910,"y":480,"wires":[]},
     {"id":"vq_iPurge","type":"inject","z":z,"name":"hourly","props":[],"repeat":"3600","crontab":"","once":True,"onceDelay":"120","topic":"","x":150,"y":580,"wires":[["vq_fPurge"]]},
     fn("vq_fPurge","delete old journals","purge.js",1,[["vq_exec"]],350,580,z),
     {"id":"vq_exec","type":"exec","z":z,"command":"find","addpay":"payload","append":"","useSpawn":"false","timer":"60","winHide":False,"oldrc":False,"name":"find + rm","x":540,"y":580,"wires":[[],[],[]]},
    ]
    return N
if __name__ == '__main__':
    print(json.dumps(block("vq_tab","", True), indent=1))
