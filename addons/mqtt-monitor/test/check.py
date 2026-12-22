import json, sys, collections
rec=collections.Counter(json.loads(l)['payload'] for l in open(__import__('os').path.join(__import__('os').path.dirname(__file__),'work','broker.log')))
built={}; ack=set(); noack=set()
for L in open(sys.argv[1]):
    c=L.rstrip('\n').split(',',5)
    if len(c)<6 or not c[1].isdigit(): continue
    s=int(c[1])
    if c[2]=='BUILT': built[s]=c[5][1:-1].replace('""','"')
    elif c[2]=='ACK': ack.add(s)
    elif c[2]=='NOACK': noack.add(s)
ackp=collections.Counter(built[s] for s in ack); notp=collections.Counter(built[s] for s in set(built)-ack)
print('built',len(built),'acked',len(ack),'noack',len(noack),'unresolved',sorted(set(built)-ack-noack),'| broker msgs',sum(rec.values()))
print('acked messages missing at broker:', sum(max(0,n-rec[p]) for p,n in ackp.items()))
print('not-acked messages that DID reach broker:', sum(min(n,max(0,rec[p]-ackp[p])) for p,n in notp.items()))
