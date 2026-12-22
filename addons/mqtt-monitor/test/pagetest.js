const fs=require('fs');
const f=new Function('msg','node','context','flow', fs.readFileSync(require('path').join(__dirname,'..','src','page.js'),'utf8'));
const store={MON:{name:'FR',ack_wait_s:15,tz_min:330}, mon_live:{seq:39,waiting:0,up:true}};
const flow={get:k=>store[k]};
const out=f({mon_day:'20261222', req:{query:{json:'1'}}, payload:fs.readFileSync(process.argv[2],'utf8')},{},{},flow);
console.log(JSON.stringify(out.payload.summary));
