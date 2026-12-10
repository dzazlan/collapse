globalThis.Matter=require('matter-js');require('./core.js');const KA=globalThis.KA,M=Matter;
const [a,b]=process.argv.slice(2).map(Number);const out={};
function sim(L,ch){const st=KA.build(L,M);KA.arm(st,ch);let i=0;while(!KA.settled(st)&&i<60*15){KA.step(st);i++;}return KA.measure(st);}
for(let n=a;n<=b;n++){const L=KA.genLevel(n);
 const rows=[...new Set(L.slots.map(s=>s[1]))].sort((x,y)=>x-y);
 const opts=[];
 const bot=L.slots.filter(s=>s[1]===0).map(s=>({c:s[0],f:0,order:1}));opts.push(bot);
 if(rows[1]!==undefined){const mid=L.slots.filter(s=>s[1]===rows[1]).map(s=>({c:s[0],f:s[1],order:1}));opts.push([...bot,...mid]);
  // edges of mid row only
  const midE=mid.filter(s=>s.c===Math.min(...mid.map(m=>m.c))||s.c===Math.max(...mid.map(m=>m.c)));opts.push([...bot,...midE]);}
 let best=null;for(const o of opts){const h=sim(L,o);const pass=h<=L.target;const sc=[pass?0:1,o.length,h];if(!best||sc[0]<best.sc[0]||(sc[0]===best.sc[0]&&(pass?o.length<best.n:h<best.h)))best={sc,n:o.length,h};}
 out[n]=[best.n,Math.ceil(best.h*1.2+8)];}
console.log(JSON.stringify(out));
