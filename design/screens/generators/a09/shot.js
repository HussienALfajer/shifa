const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const root=process.env.ROOT||'/tmp/claude-0/-home-user/b1ed51af-3b2e-54c1-89e5-5e76badd8168/scratchpad/web';
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.json':'application/json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);
 if(u.startsWith('/_blob/')){r.writeHead(200,{'content-type':'image/svg+xml'});return r.end('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="32"><rect width="96" height="32" fill="none"/><text x="8" y="22" font-size="18">شفاء</text></svg>')}
 const f=path.join(root,u);if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);return r.end()}
 let b=fs.readFileSync(f);const m=/[?&]start=([^&]+)/.exec(q.url),th=/[?&]theme=(\w+)/.exec(q.url);
 if(f.endsWith('.dc.html')&&(m||th)){let s=b.toString();s=s.replace(/data-props='([^']*)'/,(x,j)=>{const o=JSON.parse(j.replace(/&#39;/g,"'").replace(/&amp;/g,'&'));if(m){for(const k of ['start','state'])if(o[k])o[k].default=m[1]}if(th&&o.theme)o.theme.default=th[1];return "data-props='"+JSON.stringify(o).replace(/&/g,'&amp;').replace(/'/g,'&#39;')+"'"});
  if(m)s=s.replace(/this\.props\.start \?\? '?\w+'?/g,`this.props.start ?? '${m[1]}'`).replace(/props\.start \?\? \w+(?=[;,)])/g,`props.start ?? '${m[1]}'`).replace(/this\.props\.state \?\? '\w+'/g,`this.props.state ?? '${m[1]}'`);if(th)s=s.replace(/this\.props\.theme \?\? 'light'/g,`this.props.theme ?? '${th[1]}'`);b=Buffer.from(s)}
 r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)});
srv.listen(0,async()=>{const port=srv.address().port;const br=await chromium.launch();const jobs=process.argv.slice(2);
 for(const j of jobs){const [name,st,th,w,h,crop]=j.split(':');const p=await br.newPage({viewport:{width:+(w||1784),height:+(h||1400)}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_|404|Failed to load/.test(m.text()))errs.push(m.text().slice(0,300))});
 await p.route(/googleapis|gstatic/,r=>r.abort());
 const qs=[];if(st)qs.push('start='+st);if(th)qs.push('theme='+th);
 await p.goto(`http://localhost:${port}/${name}.dc.html?${qs.join('&')}`);await p.waitForTimeout(+(process.env.WAIT||1500));
 const holes=await p.evaluate(()=>{const t=document.body.innerText;return (t.match(/\{\{[^}]*\}\}|undefined|\[object/g)||[]).slice(0,5)});
 const over=await p.evaluate(()=>{const b=document.querySelector('.win');if(!b)return[];const R=b.getBoundingClientRect();return [...b.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.left<R.left-2||r.right>R.right+2)&&getComputedStyle(e).position!=='absolute'}).slice(0,4).map(e=>e.className+':'+(e.innerText||'').slice(0,30))});
 const full=process.env.FULL?{fullPage:true}:{};
 const f=`${process.env.OUT||'/tmp/claude-0/-home-user/b1ed51af-3b2e-54c1-89e5-5e76badd8168/scratchpad/shots'}/${name}-${st||'def'}${th==='dark'?'-dark':''}.png`;if(!process.env.NOSHOT)await p.screenshot({path:f,...full});
 console.log(f,errs.length?'ERR '+errs.slice(0,3).join(' | '):'',holes.length?'HOLES '+holes:'',over.length?'OVER '+JSON.stringify(over):'');await p.close()}
 await br.close();srv.close();process.exit(0)});
