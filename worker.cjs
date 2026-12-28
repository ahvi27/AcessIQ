const {chromium}=require('playwright-core'), axe=require('axe-core');
const dns=require('node:dns').promises, ip=require('ipaddr.js');
const fs=require('node:fs');

async function fetchPublic(input,redirects=0){
  const url=new URL(input);
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.port||redirects>4)
    throw Error('Use a public HTTP or HTTPS address on its standard port.');
  const host=url.hostname.replace(/^\[|\]$/g,'');
  const {address,family}=await dns.lookup(host,{family:4});
  if(ip.process(address).range()!=='unicast'||family!==4) throw Error('Private address blocked.');
  return new Promise((resolve,reject)=>{
    const req=require('node:'+url.protocol.slice(0,-1)).get(url,{
      agent:false, family:4, lookup:(_,opts,cb)=>opts.all?cb(null,[{address,family:4}]):cb(null,address,4),
      headers:{'user-agent':'AcessIQ/1.0 accessibility audit'}
    },res=>{
      if(res.statusCode>=300&&res.statusCode<400&&res.headers.location){
        res.destroy(); return resolve(fetchPublic(new URL(res.headers.location,url),redirects+1));
      }
      if(res.statusCode!==200){res.destroy();return reject(Error('Site returned HTTP '+res.statusCode))}
      const chunks=[]; let size=0;
      res.on('error',reject).on('data',b=>{
        if((size+=b.length)>2500000) res.destroy(Error('Page too large'));
        else chunks.push(b);
      }).on('end',()=>resolve({url:url.href,body:Buffer.concat(chunks),type:res.headers['content-type']||''}));
    });
    req.on('error',reject); req.setTimeout(6500,()=>req.destroy(Error('Timeout')));
  });
}
async function scan(input){
  const local=input==='html', demo=local||input==='demo';
  const project=local?JSON.parse(fs.readFileSync(0,'utf8')):{};
  const uri=path=>'https://demo.invalid/'+path.split('/').map(encodeURIComponent).join('/');
  const sheets=new Map(Object.entries(project.styles||{}).map(([path,text])=>[uri(path),text]));
  const main=demo?{url:uri(project.path||''),body:local?project.html:fs.readFileSync('demo.html'),type:'text/html; charset=utf-8'}:await fetchPublic(input);
  if(!/^text\/html/i.test(main.type)) throw Error('Expected HTML');
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--disable-background-networking','--no-pings']});
  try{
    const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1280,height:900}});
    let styles=0, skipped=0, first=true;
    await page.route('**/*',async route=>{
      const r=route.request();
      if(first&&r.resourceType()==='document'){
        first=false;
        return route.fulfill({body:main.body,contentType:main.type,headers:{
          'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline' http: https:; script-src 'none'; form-action 'none'; base-uri 'none'"
        }});
      }
      if(local&&r.resourceType()==='stylesheet'){
        const url=r.url().split(/[?#]/)[0];
        if(sheets.has(url))return route.fulfill({contentType:'text/css; charset=utf-8',body:sheets.get(url)});
      }
      if(!demo&&r.resourceType()==='stylesheet'&&++styles<=12){
        try{
          const css=await fetchPublic(r.url());
          if(css.type.startsWith('text/css')) return await route.fulfill({contentType:'text/css',body:css.body});
        }catch{}
      }
      if(r.resourceType()==='stylesheet') skipped++;
      return route.abort();
    });
    await page.goto(main.url,{timeout:16000});
    const client=await page.context().newCDPSession(page);
    await client.send("Runtime.evaluate",{expression:axe.source+";void 0"});
    const result=await page.evaluate(async()=>{
      if(!document.body.innerText.trim()&&!document.querySelector('img,input,button,a,textarea,select,video,svg,[role]')) throw Error('No static content');
      const a=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']}});
      const issues=a.violations.map(v=>({id:v.id,title:v.help,impact:v.impact,link:v.helpUrl,count:v.nodes.length,
        nodes:v.nodes.slice(0,20).map(n=>({html:n.html.slice(0,400),selector:n.target.join(' ').slice(0,200),reason:n.failureSummary?.slice(0,600)}))}));
      for(const issue of issues){
        for(const node of issue.nodes){
          try{
            const box=document.querySelector(node.selector)?.getBoundingClientRect();
            if(box && box.width && box.height && box.bottom>0 && box.right>0 && box.x<1280 && box.y<900){
              node.point=[Math.round(Math.max(2,Math.min(97,(box.x+box.width/2)/12.8))),Math.round(Math.max(3,Math.min(96,(box.y+box.height/2)/9)))];
            }
          }catch{} // Some selectors refer to nested contexts.
        }
      }
      return {issues,passed:a.passes.length,review:a.incomplete.map(i=>i.help)};
    });
    result.snapshot=(await page.screenshot({type:'jpeg',quality:78})).toString('base64');
    console.log(JSON.stringify({...result,skipped}));
  }finally{await browser.close()}
}
if(require.main===module) scan(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports=fetchPublic;
