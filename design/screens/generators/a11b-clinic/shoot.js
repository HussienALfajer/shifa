// node shoot.js [Board[:state,state]] ... env DEV=normal|small|big TH=light|dark OUT ; clicks through the panel, one page per board
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const root='/root/b/web',out=process.env.OUT||'/root/b/cshots';fs.mkdirSync(out,{recursive:true});
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.json':'application/json'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f))});
srv.listen(0,async()=>{const port=srv.address().port,br=await chromium.launch();const all=JSON.parse(fs.readFileSync('/root/b/cl/gen/boards.json'));
 const H={},want=process.argv.slice(2).map(a=>a.split(':'));const dev=process.env.DEV||'normal',th=process.env.TH||'light';
 for(const b of all.filter(b=>b.states.length&&(process.env.KIDS?b.parent:!b.parent)&&(!want.length||want.some(w=>w[0]===b.name)))){
  const p=await br.newPage({viewport:{width:b.w,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_|404|Failed to load/.test(m.text()))errs.push(m.text().slice(0,200))});
  await p.route(/googleapis|gstatic/,r=>r.abort());await p.goto(`http://localhost:${port}/${b.name}.dc.html`);await p.waitForTimeout(1200);
  const tl={light:'فاتح',dark:'داكن'}[th],dl={normal:'عادي 390',small:'صغير 320',big:'نص مضاعف'}[dev];
  if(!b.fixed){if(th!=='light')await p.locator('.panel .pick',{hasText:tl}).first().click();if(dev!=='normal')await p.locator('.panel .pick',{hasText:dl}).first().click();}
  const w=want.find(w=>w[0]===b.name);const sts=w&&w[1]?w[1].split(','):b.states;let mx=0;
  for(const s of sts){const i=b.states.indexOf(s);await p.locator('.panel .group .pick').nth(i).click();await p.waitForTimeout(120);
   const r=await p.evaluate(()=>{const a=document.querySelector('.app,.win');if(!a)return{h:0,over:['NO APP'],holes:[],small:[]};const R=a.getBoundingClientRect();const vis=[...a.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&!e.closest('.pbar,.days,.scrollX,svg,.tblWrap')});
    const over=vis.filter(e=>{const r=e.getBoundingClientRect();return (r.left<R.left-1||r.right>R.right+1)&&getComputedStyle(e).position!=='absolute'&&!e.className.toString().includes('sr')&&r.width>2}).slice(0,3).map(e=>e.tagName+'.'+e.className.toString().slice(0,40)+':'+(e.textContent||'').slice(0,25));
    const clip=vis.filter(e=>e.scrollWidth>e.clientWidth+2&&e.clientWidth>4&&getComputedStyle(e).overflowX!=='visible'&&getComputedStyle(e).display!=='inline').slice(0,3).map(e=>'CLIP '+e.className.toString().slice(0,30)+':'+(e.textContent||'').slice(0,25));
    const sh=a.querySelector('.sheet');const shc=sh&&sh.scrollHeight>sh.clientHeight+2?['SHEETSCROLL']:[];
    const small=[...a.querySelectorAll('button,a,[role=switch],[role=checkbox],input')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&(r.height<43)&&!e.closest('label')&&r.width>8}).slice(0,3).map(e=>Math.round(e.getBoundingClientRect().height)+':'+(e.textContent||e.ariaLabel||e.id||e.tagName).slice(0,20));
    return{h:Math.ceil(document.querySelector('.board').getBoundingClientRect().height),over:[...over,...clip,...shc],holes:(document.body.innerText.match(/\{\{[^}]*\}\}|undefined|\[object/g)||[]).slice(0,3),small}});
   mx=Math.max(mx,r.h);const f=`${out}/${b.name}-${s}${th==='dark'?'-dark':''}${dev!=='normal'?'-'+dev:''}.png`;if(!process.env.NOSHOT)await p.locator('.app,.win').first().screenshot({path:f});
   if(r.over.length||r.holes.length||r.small.length||errs.length)console.log(b.name,s,JSON.stringify(r.over),r.holes.length?'HOLES '+r.holes:'',r.small.length?'SMALL '+JSON.stringify(r.small):'',errs.splice(0).slice(0,2).join('|'))}
  H[b.name]=mx;console.log('==',b.name,sts.length,'h',mx);await p.close()}
 fs.writeFileSync(`/root/b/cl/gen/h-${dev}.json`,JSON.stringify(H));await br.close();srv.close();process.exit(0)});
