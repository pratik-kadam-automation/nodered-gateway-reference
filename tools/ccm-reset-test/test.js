// CCM HMI reset test with simulated PLC replies (PC only). Run from the repo root: node tools/ccm-reset-test/test.js (Node.js 12)
const nodes=require('../../flows/site-a-ccm_GW_SITE_001_000002_2026-12-29_rebuilt.json').filter(n=>['c20a50a74242c23d','51807502c159a55b','4386b626ce241aa9','ba65e08441ddea8b','cda94ae653117166'].indexOf(n.id)>=0);
const F={}; nodes.forEach(n=>F[n.id]=new Function('msg','flow','node','global','Buffer',n.func));
const store=()=>{const m={};return{get:k=>m[k],set:(k,v)=>{m[k]=v}}};
const flow=store(),glob=store(),node={warn:console.log,status(){},send(){}};
let T=1e12; Date.now=()=>T;
const run=(id,msg)=>F[id](msg,flow,node,glob,Buffer);
run('c20a50a74242c23d',{});
const cfg=glob.get('cfg');
function feed(name,fill){const bl=cfg.BLOCKS[name],d=Buffer.alloc(bl.p*2);fill&&fill(d,bl);
 const b=Buffer.alloc(11);b.writeUInt16LE(0xD0,0);const all=Buffer.concat([b,d]);
 flow.set('inflight',{ip:'192.168.1.13',id:'strand1',name});run('51807502c159a55b',{ip:'192.168.1.13',payload:all});}
const counts=(a,b,c)=>feed('counts',d=>{d.writeFloatLE(3,0);d.writeUInt16LE(a,32);d.writeUInt16LE(b,40);d.writeUInt16LE(c,48)});
const floats=len=>feed('floats',(d,bl)=>d.writeFloatLE(len,(cfg.ANALOG.Act_Cast_Length-bl.s)*2));
function all(a,b,c,len){T+=1000;counts(a,b,c);floats(len);feed('mode',d=>d.writeUInt16LE(3,0));feed('bits_y');feed('digital');run('cda94ae653117166',{});}
function send(){T+=1000;const o=run('4386b626ce241aa9',{});return o[0][0].payload.data;}

const gate=(o)=>run('ba65e08441ddea8b',o);
function win(){T+=1000;const o=run('4386b626ce241aa9',{});const m=o[0][0];gate(m);return m.payload.data;}
const sent=()=>(glob.get('site_q')||[]).length;
flow.set('cfg',{mqtt_on:true});
all(4,10,2,55.5);win();
gate({topic:'__ctl__',payload:'off'});
all(5,11,2,61.2);all(0,0,0,0);const off=win();
all(0,1,0,3.1);const off2=win();
gate({topic:'__ctl__',payload:'on'});
const n=sent();all(0,1,0,3.2);const first=win();all(0,2,0,3.3);const next=win();
const f=d=>[d.S1_Cut_count_6m,d.S1_Cut_count_3m,d.S1_Act_Cast_Length].join(' / ');
console.log('off       ',f(off),'\nstill off ',f(off2),'\nfirst on  ',f(first),'\nnext      ',f(next),'\nqueued',sent()-n);
console.log(first.S1_Cut_count_6m===5&&first.S1_Cut_count_3m===11&&next.S1_Cut_count_3m===2&&Object.keys(first).every(k=>!/Scheduled|Running_time|_delta$/.test(k)||/measured|weight_delta/.test(k))?'PASS':'FAIL');
