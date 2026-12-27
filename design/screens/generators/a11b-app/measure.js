const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');const root='/root/b/app';
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f))});
srv.listen(0,async()=>{const br=await chromium.launch();const H=JSON.parse(fs.readFileSync('/root/b/gen/h-normal.json'));
 const bs=JSON.parse(fs.readFileSync('/root/b/gen/boards.json')).filter(b=>!b.states.length);
 await Promise.all([0,1,2,3].map(async k=>{for(const b of bs.filter((_,i)=>i%4===k)){const p=await br.newPage({viewport:{width:b.w,height:900}});const er=[];p.on('pageerror',e=>er.push(e.message));await p.route(/googleapis|gstatic/,r=>r.abort());await p.goto(`http://localhost:${srv.address().port}/${b.name}.dc.html`);await p.waitForTimeout(1500);
  H[b.name]=await p.evaluate(()=>Math.ceil(document.querySelector('.board')?.getBoundingClientRect().height||0));await p.screenshot({path:`/root/b/shots/${b.name}.png`,fullPage:true});if(er.length||H[b.name]<500)console.log(b.name,H[b.name],er[0]||'');await p.close()}}));
 fs.writeFileSync('/root/b/gen/heights.json',JSON.stringify(H));await br.close();process.exit(0)});
