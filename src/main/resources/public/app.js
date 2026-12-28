const icons={
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 role:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M9 12l2 2 4-5',
 logout:'M10 4H4v16h6 M10 12h12m-5-5 5 5-5 5',
 demo:'M6 4v16l14-8z',open:'M5 19 19 5M6 5h13v13',
 delete:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2Q4 12 12 22Q20 12 12 2',
 audit:'M8 3H4v4m12-4h4v4M4 17v4h4m12-4v4h-4M2 12h20',
 score:'M3 18a10 10 0 1 1 18 0M12 15l5-6M11 15h2v2h-2z',
 error:'M12 3 1 21h22zM12 10v4m0 3v.5',
 history:'M3 12a9 9 0 1 1 2 6M3 6v6h6m3-5v6l4 2'
};
const icon=k=>icons[k]?`<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${icons[k]}"/></svg>`:'';
const $=s=>document.querySelector(s);
const view=$('#view'), links=$('#links'), notice=$('#notice');
let user,current,report,busy=false;
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const date=a=>new Date(a.time).toLocaleString();
const name=a=>a.target==='demo'?'Campus bookshop • Demo':a.target;
const btn=(op,text,id='',style='light')=>`<button type="button" class="${style}" data-op="${op}" data-id="${esc(id)}" aria-label="${text}">${icon(op)}<span>${text}</span></button>`;
async function api(op,data={}){
  const r=await fetch('/api/'+op,{method:'POST',headers:{'X-Audit':'1','Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await r.json();
  if(r.status===401){auth(false);throw Error('')}
  if(!r.ok)throw Error(result);
  return result;
}
function show(html){
  view.innerHTML=html;
  $('#main').focus({preventScroll:true});
  scrollTo(0,0);
}
function auth(register){
  bundle=null;drafts.clear();user=current=report=null;links.innerHTML='';
  show(`<div class="auth"><section class="hero"><span class="eyebrow">Web accessibility lab</span>
  <h1>Build a web everyone can use.</h1>
  <p>Scan a page, see who might be left out, and explore code fixes for each barrier.</p>
  <p>◎ &nbsp; Powered by axe-core</p></section>
  <form class="card" id="${register?'register':'login'}"><h2>${register?'Create your account':'Welcome back'}</h2>
  <p class="muted">Developer workspace</p>
  <label>Email address<input name="email" type="email" autocomplete="email" required></label>
  <label>Password<input name="password" type="password" autocomplete="${register?'new':'current'}-password" required minlength="10" maxlength="128" placeholder="At least 10 characters"></label>
  <button>${register?'Create account':'Sign in'} →</button>
  ${btn(register?'loginView':'join',register?'Already registered? Sign in':'Create a developer account','','link')}</form></div>`);
}
async function refresh(){
  user=await api('home');
  links.innerHTML=btn('home','Dashboard','','link')+(user.admin?btn('users','Accounts','','link'):'')+btn('logout','Sign out')+`<span class="avatar" title="${esc(user.email)}">${esc(user.email.slice(0,2).toUpperCase())}</span>`;
}
function stats(entries){
  return '<div class="stats">'+entries.map(([k,v],n)=>`<div class="card"><div><span>${k}</span><strong>${v}</strong></div><div class="metric">${String(v).includes('%')?`<svg viewBox="0 0 60 60" width="62" height="62" aria-hidden="true"><circle cx="30" cy="30" r="25" stroke="#323a40" stroke-width="5" fill="none"/><circle cx="30" cy="30" r="25" pathLength="100" stroke-dasharray="${parseInt(v)} 100" stroke-linecap="round" stroke="currentColor" stroke-width="5" fill="none" transform="rotate(-90 30 30)"/></svg>`:icon(['audit','score','error'][n])}</div></div>`).join('')+'</div>';
}
async function home(){
  await refresh();
  const list=user.audits, last=list[0];
  show(`<section class="hero scanner">
  <div class="eyebrow"><i></i>${user.admin?'Administrator':'Developer'} workspace</div>
  <h1>Accessibility <em>scanner</em></h1>
  <p>Find accessibility issues and get code fixes for your website.</p>
  <div class="modes" role="group" aria-label="Audit source">
  <button type="button" data-op="mode" data-id="url" aria-pressed="true">Website URL</button>
  <button type="button" data-op="mode" data-id="file" aria-pressed="false">Upload files</button>
  <button type="button" data-op="mode" data-id="folder" aria-pressed="false">Upload folder</button>
  <button type="button" data-op="mode" data-id="paste" aria-pressed="false">Paste code</button></div>
  <div id="urlPanel">  <form class="scan" id="scan"><label for="target">${icon('globe')}<span>Page URL</span></label><input type="url" name="target" id="target" placeholder="https://example.com" required><button>${icon('audit')}Run audit</button></form>
</div>
  <form id="localScan" hidden>
  <label id="picker">Select one or more pages and optional CSS files<input id="upload" type="file" multiple></label>
  <label id="directory">Choose your website folder<input id="folder" type="file" webkitdirectory multiple></label>
  <div id="entries" hidden><output id="summary"></output><label>Page to edit<select id="entry"></select></label>
  <button type="button" id="batch" data-op="batch" hidden>Audit all pages</button></div>
    <label>Report name<input id="project" required maxlength="160" value="My page"></label>
  <label>HTML source<textarea required id="source" rows="10" spellcheck="false" placeholder="Paste your HTML here or edit an uploaded file…"></textarea></label>
  <p>HTML, XHTML, JSP, PHP, ASPX, Vue, Svelte, Astro, EJS, HBS, Twig, Nunjucks or individual TXT. Static markup only. Linked local CSS supported. Scripts and remote assets blocked. Up to 30 pages, 1 MiB each, 1 MiB CSS and 8 MiB total. Reports save screenshots and affected markup. Remove private data first.</p>
  <div class="row"><output id="size">0 bytes</output><button id="auditCode">Run audit</button></div></form>
    <div class="actions">${btn('demo','Try demo','','link')}<small>Scan only sites you have permission to test.</small></div></section>
  ${stats([['Saved audits',list.length],['Latest score',last?last.score+'%':'—'],['Failed rules',last?.failed??'—']])}
  <section class="card history"><h2>${icon("history")} Audit history</h2>${list.map(a=>`<div class="row item"><div class="siteicon">${icon("globe")}</div><div class="grow"><b>${esc(name(a))}</b><br><small>${date(a)} · ${a.failed} failed rules</small></div><span class="pill">${a.score}%</span>${btn('open','View report',a.id)}${btn('delete','Delete',a.id,'link')}</div>`).join('')||'<p>Your first report will appear here. Try the demo to explore six common barriers.</p>'}</section>`);
}
async function users(){
  const rows=await api('users');
  show(`<h1>Accounts</h1><section class="card"><h2>${rows.length} registered</h2>${rows.map(r=>`<div class="row item"><div class="grow"><b>${esc(r.email)}</b><p>${r.admin?'Administrator':'Developer'} · ${r.count} audits · ${r.enabled?'Active':'Disabled'}</p></div>${r.admin?'':btn('toggle',r.enabled?'Disable':'Enable',r.email)}</div>`).join('')}</section>`);
}
function issueCard(i,k){
  return `<article tabindex="-1" class="card" id="rule${k}"><div class="row"><span class="pill ${esc(i.impact)}">${esc(i.impact)}</span>
  <small>${i.count} affected · ${i.done?'Marked fixed':'Open'}</small></div><h2>${esc(i.title)}</h2>
  <div class="diff"><div><h3>Detected markup</h3>
  ${i.nodes.map((n,j)=>`<details ${j===0?'open':''}><summary>${esc(n.selector)}</summary><pre>${esc(n.html)}</pre><p>${esc(n.reason)}</p></details>`).join('')}
  </div><div><h3>Suggested repair</h3><pre>${esc(i.example)}</pre></div></div>
  ${i.ai?'<h3>AI assistant · verify before using</h3><pre>'+esc(i.ai)+'</pre>':''}
  <div class="actions">${btn('copy','Copy example',k)}${btn('fix',i.done?'Reopen':'Mark fixed',k,'primary')}${user.ai?btn('ask',i.ai?'Ask again':'Ask AI',k):''}
  <a href="${esc(i.link)}" target="_blank" rel="noreferrer">Rule guide ↗</a></div></article>`;
}
let comparison='';
function compareReports(old,prior){
  const added=report.issues.filter(i=>!old.issues.some(o=>o.id===i.id));
  const gone=old.issues.filter(i=>!report.issues.some(o=>o.id===i.id));
  const delta=report.score-old.score;
  const group=(title,items)=>items.length?'<h3>'+title+'</h3><ul>'+items.map(i=>'<li>'+esc(i.title)+'</li>').join('')+'</ul>':'';
  return `<section class="card comparison"><span class="eyebrow">Compared with ${date(prior)}</span>
    <h2>${delta>0?'+':''}${delta} percentage points · ${gone.length} cleared · ${added.length} new</h2>
    ${group('No longer detected',gone)}${group('New failures',added)}
    <small>Changes reflect automated findings on this URL. Confirm repairs manually.</small></section>`;
}
function studio(r){
  if(!r.snapshot)return '';
  const pins=r.issues.map((i,k)=>i.nodes.some(n=>n.point)?
    '<button class="pin" data-op="jump" data-id="'+k+'" aria-label="Finding '+(k+1)+' '+esc(i.title)+'">'+(k+1)+'</button>':'').join('');
  const rows=r.issues.map((i,k)=>`<button class="finding" data-op="jump" data-id="${k}"><b>${k+1}</b><span>${esc(i.title)}<small>${esc(i.impact)} · ${i.count} affected</small></span>↗</button>`).join('');
  return `<div class="studio"><section class="card"><div class="row"><h2>Visual issue map</h2><select id="vision" aria-label="Vision simulator"><option value="none">Original view</option><option value="grayscale(1)">Grayscale</option><option value="blur(3px)">Blurred vision</option><option value="contrast(.45)">Low contrast</option><option value="brightness(.45)">Dim display</option></select></div>
  <div class="screen"><img alt="Static page capture for the visual issue map" src="data:image/jpeg;base64,${r.snapshot}">${pins}</div>
  <small>First visible example per rule · 1280 × 900 viewport. Filters simulate visual barriers and leave the score unchanged.</small></section>
  <section class="card"><h2>Findings · ${r.issues.length}</h2><div class="findings">${rows||'No automated failures detected.'}</div></section></div>`;
}
function bindStudio(){
  if(!$('#vision'))return;
  $('#vision').onchange=e=>$('.screen img').style.filter=e.target.value;
  document.querySelectorAll('.pin').forEach(p=>{
    const [x,y]=report.issues[p.dataset.id].nodes.find(n=>n.point).point;
    p.style.left=x+'%';p.style.top=y+'%';
  });
}

function render(){
  let r=report,a=current;
  show(`<span class="eyebrow">Accessibility report · ${date(a)}</span><h1>${esc(name(a))}</h1>
  <div class="actions">${btn('again',/^(File|Paste) · /.test(a.target)?'Edit & rescan':'Rescan','','primary')}${btn('download','Download report')}${btn('print','Print / PDF')}</div>
  ${stats([['Rule pass rate',r.score+'%'],['Passed rules',r.passed],['Failed rules',r.issues.length]])}
  ${studio(r)}
  <p>Score = passed ÷ (passed + failed). Marking a rule fixed tracks your work. Rescan to verify.</p>
  <p class="muted">Static HTML and CSS only · ${r.skipped} stylesheets skipped · Up to 20 examples per rule. ${user.ai?'Ask AI sends the first example to local Ollama.':'AI offline. Showing built-in guidance.'}</p>
  ${comparison}
  <details class="card"><summary>Manual checks · ${r.review.length} inconclusive rules</summary><p>Tab through the page in both directions. Confirm visible focus, logical order, no traps and keyboard activation. Verify text alternatives with a screen reader.</p>${r.review.map(s=>'<p>'+esc(s)+'</p>').join('')}</details>
  <div class="row"><h2>Fix Studio · <span id="count"></span></h2><label>Show <select id="filter"><option value="all">All rules</option><option value="open">Open</option><option value="done">Marked fixed</option></select></label></div>
  <div id="issues"></div>`);
  bindStudio();
  $('#filter').onchange=filter;
  filter();
}
function filter(){
  const mode=$('#filter').value;
  $('#count').textContent=report.issues.filter(i=>!i.done).length+' open rules';
  $('#issues').innerHTML=report.issues.map((i,k)=>mode==='all'||i.done===(mode==='done')?issueCard(i,k):'').join('')||'<p>No matching findings.</p>';
}
function download(){
  const lines=['AcessIQ | '+name(current),date(current),'Rule pass rate: '+report.score+'% ('+report.passed+' passed, '+report.issues.length+' failed)',
  'Static HTML and CSS. Skipped stylesheets: '+report.skipped+'. Up to 20 examples per rule. Verify all fixes manually.',
  'Check focus order, keyboard activation and screen reader output. Inconclusive rules:',...report.review];
  for(const i of report.issues){
    lines.push('',i.title+' | '+i.impact+' | '+i.count+' affected | '+(i.done?'Marked fixed':'Open'),i.link);
    for(const n of i.nodes) lines.push(n.selector,n.html,n.reason);
    lines.push('Suggested repair:',i.example);
    if(i.ai) lines.push('AI suggestion (verify):',i.ai);
  }
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain'}));
  a.download='AcessIQ-'+current.id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
let drafts=new Map();
let bundle=null;
function staticPage(path,text){
  if(/\.(php|jsp|jspx|aspx|ejs)$/i.test(path))
    text=text.replace(/<\?(?:php|=)[\s\S]*?\?>|<%[\s\S]*?%>/gi,'');
  if(/\.vue$/i.test(path))text=text.replace(/<\/?template\b[^>]*>/gi,'');
  if(/\.astro$/i.test(path))text=text.replace(/^---[\s\S]*?\n---/,'');
  return text;
}
function selectEntry(){
  const key=$('#entry').value;
  $('#project').value=(bundle.root+key).slice(-160);
  $('#source').value=bundle.pages.get(key);
  $('#source').oninput();
}
async function pickFiles(event){
  const folder=event.target.id==='folder';
  const files=Array.from(event.target.files);
  if(!files.length)return;
  const form=$('#localScan');
  form.querySelectorAll('input,button,select').forEach(el=>el.disabled=true);
  bundle=null;$('#source').value='';$('#source').oninput();$('#entries').hidden=true;
  const pages=new Map(),styles=Object.create(null);
  let total=0,cssBytes=0,ignored=0;
  const root=folder?files[0].webkitRelativePath.split('/')[0]+'/':'';
  try{
    for(const file of files){
      const path=folder?file.webkitRelativePath.slice(root.length):file.name;
      const css=/\.css$/i.test(path);
      if(/(^|\/)(\.|node_modules\/|vendor\/|target\/|coverage\/|__MACOSX\/)/i.test(path)||
         !(css||/\.(html?|xhtml|jsp|jspx|php|aspx|vue|svelte|astro|ejs|hbs|twig|njk)$/i.test(path)||(!folder&&/\.txt$/i.test(path)))){ignored++;continue}
      if(!file.size||file.size>1048576){ignored++;continue}
      total+=file.size;if(css)cssBytes+=file.size;
      if(total>8388608||cssBytes>1048576)throw Error('Select a smaller folder. Limit 8 MiB total and 1 MiB CSS.');
      let text;
      try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}catch{ignored++;continue}
      if(css){styles[path]=text;continue}
      text=staticPage(path,text);
      if(!text.trim()){ignored++;continue}
      pages.set(path,text);
    }
    if(!pages.size)throw Error('No supported page found. Choose a web page or template with static markup. CSS needs a page.');
    if(pages.size>30)throw Error('Choose a subfolder with up to 30 pages.');
    if(!form.isConnected)return;
    bundle={pages,styles,root};
    const keys=[...pages.keys()].sort((a,b)=>Number(/^index\./i.test(b))-Number(/^index\./i.test(a))||a.localeCompare(b));
    $('#entry').replaceChildren(...keys.map(k=>new Option(k,k)));
    $('#entries').hidden=false;
    $('#summary').textContent=pages.size+' page(s) · '+Object.keys(styles).length+' stylesheets · '+ignored+' ignored';
    $('#batch').hidden=pages.size<2;
    $('#entry').onchange=selectEntry;
    selectEntry();
    notice.textContent='';
  }catch(err){notice.textContent=err.message}
  finally{form.querySelectorAll('input,button,select').forEach(el=>el.disabled=false)}
}
async function batch(){
  const project=bundle,results=[];
  notice.classList.add('working');
  for(const [path,source] of project.pages){
    const target='File · '+(project.root+path).slice(-160);
    notice.textContent='Checking '+(results.length+1)+' of '+project.pages.size+' · '+path;
    try{
      const id=await api('scan',{target,source,path,styles:project.styles});
      drafts.set(id,{source,path,styles:project.styles});
      results.push({id,path});
    }catch(e){if(!user)throw e;results.push({path,error:e.message})}
  }
  await refresh();
  show('<h1>Project results</h1><p>'+results.filter(r=>r.id).length+' of '+results.length+' pages audited</p><section class="card">'+results.map(r=>{
    const a=user.audits.find(item=>item.id===r.id);
    return '<div class="row item"><div class="grow">'+esc(r.path)+'</div>'+(a?'<span class="pill">'+a.score+'%</span> '+a.failed+' failed rules '+btn('open','View report',a.id):esc(r.error))+'</div>';
  }).join('')+'</section>');
}

function mode(kind){
  if($('#localScan').dataset.kind!==kind){
    bundle=null;$('#entries').hidden=true;$('#source').value='';$('#project').value='My page';
    $('#folder').value=$('#upload').value='';
  }
  $('#directory').hidden=kind!=='folder';
  document.querySelectorAll('.modes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===kind));
  $('#urlPanel').hidden=kind!=='url';
  $('#localScan').hidden=kind==='url';
  $('#localScan').dataset.kind=kind;
  $('#picker').hidden=kind!=='file';
  if(kind==='url')return $('#target').focus();
  const editor=$('#source');
  editor.oninput=()=>{
    if(bundle&&bundle.pages.has($('#entry').value))bundle.pages.set($('#entry').value,editor.value);
    const length=new TextEncoder().encode(editor.value).length;
    $('#size').textContent=length.toLocaleString()+' bytes';
    editor.setCustomValidity(length>1048576?'Limit is 1 MiB.':!editor.value.trim()?'Enter HTML.':'');
  };
  $('#upload').onchange=$('#folder').onchange=pickFiles;
  editor.oninput();
  (kind==='file'?$('#upload'):kind==='folder'?$('#folder'):editor).focus();
}
async function scan(target,source,path,styles){
  notice.classList.add('working');notice.textContent='Rendering the page and checking accessibility…';
  const id=await api('scan',{target,source,path,styles});if(source)drafts.set(id,{source,path,styles});await refresh();await openReport(id);
}
async function openReport(id){
  report=await api('report',{id});current=user.audits.find(a=>a.id===id);
  const prior=user.audits.slice(user.audits.indexOf(current)+1).find(a=>a.target===current.target);
  comparison=prior?compareReports(await api('report',{id:prior.id}),prior):'';
  render();
}
async function run(fn){
  if(busy)return;
  busy=true;notice.textContent='';
  try{await fn();notice.textContent=''}catch(e){notice.textContent=e.message}finally{busy=false;notice.classList.remove('working')}
}
document.addEventListener('submit',e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.target));
  run(async()=>{if(e.target.id==='localScan'){
    const label=$('#project').value.trim();if(!label)throw Error('Enter a report name.');
    return scan((e.target.dataset.kind==='paste'?'Paste':'File')+' · '+label,$('#source').value,bundle?$('#entry').value:undefined,bundle?.styles);
  }
  if(e.target.id==='scan')return scan(data.target);await api(e.target.id,data);await home()});
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-op]');if(!b)return;
  const {op,id}=b.dataset;
  run(async()=>{
    switch(op){
      case 'jump':{
        $('#filter').value='all';filter();
        const card=$('#rule'+id);card.focus();card.scrollIntoView({block:'start'});return;
      }
      case 'copy':
        const sample=report.issues[Number(id)].example;
        const lines=sample.split('\n');
        await navigator.clipboard.writeText(lines.length>1&&!lines[0].startsWith('<')?lines.slice(1).join('\n'):sample);
        b.textContent='Copied ✓';setTimeout(()=>b.textContent='Copy example',1800);return;
      case 'join':return auth(true);
      case 'loginView':return auth(false);
      case 'logout':await api(op);return auth(false);
      case 'home':return home();
      case 'users':return users();
      case 'toggle':await api(op,{email:id});return users();
      case 'demo':return scan('demo');
      case 'batch':return batch();
      case 'mode':return mode(id);
      case 'again':{
        const a=current;
        if(!/^(File|Paste) · /.test(a.target))return scan(a.target);
        await home();mode(a.target.startsWith('File')?'file':'paste');
        $('#project').value=a.target.split(' · ').slice(1).join(' · ');
        const draft=drafts.get(a.id);
        if(draft?.path){
          bundle={pages:new Map([[draft.path,draft.source]]),styles:draft.styles,root:''};
          $('#entry').replaceChildren(new Option(draft.path,draft.path));
        }
        $('#source').value=draft?.source||'';$('#source').oninput();
        if(!drafts.has(a.id))notice.textContent='Select the file again or paste the updated HTML to rescan.';
        return;
      }
      case 'open':return openReport(id);
      case 'delete':if(confirm('Delete this report permanently?')){await api(op,{id});drafts.delete(id);await home()}return;
      case 'download':return download();
      case 'print':{
        const mode=$('#filter').value;$('#filter').value='all';filter();
        const closed=[...document.querySelectorAll('details:not([open])')];
        closed.forEach(d=>d.open=true);window.print();closed.forEach(d=>d.open=false);$('#filter').value=mode;filter();return;
      }
      case 'ask':case 'fix':
        if(op==='ask')notice.textContent='Waiting for local AI…';
        report=await api(op,{id:current.id,index:Number(id)});filter();
        ($('#rule'+id+' [data-op="'+op+'"]')||$('#filter')).focus();
    }
  });
});
run(home);

