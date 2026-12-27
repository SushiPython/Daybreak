const fs=require('fs'),p=require('path'),cp=require('child_process'),rl=require('readline')
const {discover,hash,read,norm}=require('./discover')
const scan=require('./scan')
process.chdir(__dirname)
const local=p.resolve('.local')
const file=n=>p.join(local,n)
fs.mkdirSync(file('art'),{recursive:true})
function load(f,def){return fs.existsSync(f)?JSON.parse(read(f)):def}
function save(f,obj){
 const tmp=f+'.'+process.pid+'.tmp'
 fs.writeFileSync(tmp,JSON.stringify(obj,null,2))
 fs.renameSync(tmp,f)
}
function ps(script,...args){
 return cp.execFileSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',p.resolve(script+'.ps1'),...args],{encoding:'utf8',maxBuffer:16777216,windowsHide:true})
}
function locate(win,files,opt){
 const svc=win.svc?.match(/"?([a-z]:.*?)[\\/]tools[\\/]sunshinesvc\.exe/i)?.[1]
 const home=opt.sunshine||(win.running&&p.dirname(win.running))||svc||p.dirname(files.find(f=>/\\sunshine\.exe$/i.test(f)&&fs.existsSync(p.join(p.dirname(f),'config','sunshine.conf')))||'')
 const exe=p.join(home,'sunshine.exe')
 if(!fs.existsSync(exe))throw Error('Set sunshine in settings.json to the Sunshine installation folder.')
 const version=cp.execFileSync('powershell.exe',['-NoProfile','-Command','([Diagnostics.FileVersionInfo]::GetVersionInfo($env:DAYBREAK_HOST)).ProductVersion'],{env:{...process.env,DAYBREAK_HOST:exe}}).toString().trim()
 const conf=p.join(home,'config','sunshine.conf')
 const cfg=fs.readFileSync(conf,'utf8')
 const setting=k=>cfg.match(new RegExp('^\\s*'+k+'\\s*=\\s*([^#\\r\\n]+)','mi'))?.[1].trim().replace(/^"|"$/g,'')
 const target=p.resolve(p.dirname(conf),opt.apps||setting('file_apps')||'apps.json')
 console.log('Sunshine',version,target)
 if(!version||!fs.existsSync(target))throw Error('Check the Sunshine version and apps path in settings.json.')
 return {target,port:Number(setting('port')||47989),service:svc&&norm(home)===norm(svc)&&!opt.apps}
}
function cover(g){return file('art/'+hash(g.id).slice(0,24)+'.png')}
function entry(g){
 const app={name:g.name,'image-path':cover(g),'auto-detach':true,'wait-all':true}
 if(p.isAbsolute(g.target)){
  app.cmd='"'+g.target+'"'
  app['working-dir']=p.dirname(g.target)
 }else{
  if(!/^(steam:\/\/rungameid\/\d+|uplay:\/\/launch\/\d+\/0|shell:AppsFolder\\[\w.!-]+|com\.epicgames\.launcher:\/\/apps\/[\w.%~-]+\?action=launch&silent=true)$/.test(g.target))throw Error('Invalid URI for '+g.name)
  app.detached=['"'+p.join(process.env.SystemRoot,'explorer.exe')+'" "'+g.target+'"']
 }
 return app
}
function plan(doc,managed,games,choices){
 const apps=[...doc.apps],next={},changes=[]
 for(const [id,old] of Object.entries(managed)){
  const i=apps.findIndex(a=>JSON.stringify(a)===JSON.stringify(old.app))
  if(i<0){console.log('Preserving manual change:',old.app.name);continue}
  const g=games.find(a=>a.id===id)
  if(choices[id]===false||(!g&&missing(old.proof))){
   changes.push('REMOVE '+old.app.name);apps.splice(i,1)
  }else if(g&&choices[id]===true){
   const app=entry(g)
   if(JSON.stringify(app)!==JSON.stringify(old.app))changes.push('UPDATE '+g.name)
   apps[i]=app;next[id]={app,proof:g.proof}
  }else next[id]=old
 }
 for(const g of games){
  if(next[g.id]||choices[g.id]===false)continue
  if(apps.some(a=>a.name.toLowerCase()===g.name.toLowerCase()||[a.cmd,...(a.detached||[])].some(c=>c?.replace(/"/g,'').toLowerCase().endsWith(g.target.toLowerCase()))))continue
  if(!choices[g.id]){changes.push('PENDING ADD '+g.name);continue}
  const app=entry(g)
  apps.push(app);next[g.id]={app,proof:g.proof};changes.push('ADD '+g.name)
 }
 return {doc:{...doc,apps},next,changes}
}
function missing(f){
 try{fs.statSync(f);return false}catch(e){return e.code==='ENOENT'&&fs.existsSync(p.parse(f).root)}
}
function validate(doc){
 if(!Array.isArray(doc.apps)||doc.apps.some(a=>typeof a?.name!=='string'||(a.detached&&!Array.isArray(a.detached))))throw Error('Unsupported apps.json structure. No changes made.')
}
async function review(games,choices,all){
 const io=rl.createInterface({input:process.stdin,output:process.stdout})
 try{
  let bulk=''
  for(const g of games){
   if(!all&&typeof choices[g.id]==='boolean')continue
   console.log('\n'+g.name+' ['+g.source+']',g.dir,'\nLaunch:',g.target)
   let a=bulk
   while(!['y','n','a','d','s','q'].includes(a)){
    a=(await new Promise(resolve=>io.question('Approve [y] / deny [n] / approve remaining [a] / deny remaining [d] / skip [s] / cancel [q]? ',resolve))).trim().toLowerCase()
   }
   if(a==='q')throw Error('Cancelled. No changes made.')
   if(a==='a'||a==='d')bulk=a
   if(a!=='s')choices[g.id]=a==='y'||a==='a'
  }
 }finally{io.close()}
}
function commit(host,raw,data,managed,next){
 const {target,service,port}=host
 const before=hash(raw),after=hash(data)
 if(before===after)return
 const backup=file('backup-'+Date.now()+'.json')
 fs.writeFileSync(backup,raw,{flag:'wx'})
 const stage=file('proposed.json')
 fs.writeFileSync(stage,data)
 const journal={target,before,after,backup,managed,next}
 save(file('pending.json'),journal)
 const result=cp.spawnSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',p.resolve('save.ps1'),target,stage,before,after,String(port),service?'service':'file'],{stdio:'inherit',windowsHide:true})
 if(hash(fs.readFileSync(target))!==after)throw Error('Save failed or elevation declined. Check permissions, then rerun sync.')
 validate(load(target))
 save(file('last.json'),journal)
 fs.unlinkSync(file('pending.json'))
 console.log('Verified',load(target).apps.length,'applications. Backup:',backup)
 console.log(result.status===0?'Sunshine service restarted while idle.':'Reload deferred. Restart Sunshine when idle.')
}
async function run(mode){
 const opt={...require('./settings.example.json'),...load('settings.json',{})}
 const win=JSON.parse(ps('inspect'))
 console.log('Scanning',...win.drives,...opt.directories)
 const inventory=scan([...win.drives,...opt.directories])
 console.log(inventory.errors.length,'inaccessible directories. See .local/skipped.json')
 save(file('skipped.json'),inventory.errors)
 const host=locate(win,inventory.files,opt),target=host.target
 const raw=fs.readFileSync(target),doc=JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,''))
 validate(doc)
 const pending=load(file('pending.json'))
 if(pending&&pending.target===target&&pending.after===hash(raw))save(file('last.json'),pending)
 const last=load(file('last.json'))
 if(mode==='rollback'){
  if(last?.target!==target||hash(raw)!==last.after)throw Error('No matching backup or later manual changes. Refusing rollback.')
  return commit(host,raw,fs.readFileSync(last.backup),last.next,last.managed)
 }
 const managed=last?.target===target?last.next:{}
 const allGames=discover(inventory,win,{...opt,exclude:[]})
 const games=allGames.filter(g=>!opt.exclude.some(x=>[g.name,g.id,g.dir].some(v=>v.toLowerCase().includes(x.toLowerCase()))))
 save(file('games.json'),games)
 const choices=load(file('choices.json'),{})
 for(const g of games)console.log(choices[g.id]===undefined?'?':choices[g.id]?'+':'-',g.name,'['+g.source+']',g.target)
 if(mode==='sync'||mode==='review'){
  await review(games,choices,mode==='review')
  save(file('choices.json'),choices)
 }
 const effective={...choices}
 for(const g of allGames)if(!games.includes(g))effective[g.id]=false
 const {doc:out,next,changes}=plan(doc,managed,games,effective)
 console.log(changes.join('\n')||'No changes.')
 if(mode==='dry-run')return
 const ids={'NBA 2K23':'1919590','HITMAN - World of Assassination':'1659040','Stardew Valley':'413150'}
 const art=games.filter(g=>next[g.id]).map(g=>({...g,artId:g.artId||ids[g.name],out:cover(g),cache:win.steam&&p.join(win.steam,'appcache','librarycache'),online:opt.onlineArt}))
 save(file('art.json'),art)
 if(art.length)console.log(ps('artwork',file('art.json')))
 if(art.some(g=>!fs.existsSync(g.out)))throw Error('Artwork generation failed')
 validate(out)
 if(JSON.stringify(out)!==JSON.stringify(doc))commit(host,raw,Buffer.from(JSON.stringify(out,null,4)+'\n'),managed,next)
}
async function main(){
 const mode=process.argv[2]||'dry-run'
 if(!['dry-run','sync','review','watch','rollback'].includes(mode))throw Error('Use dry-run, sync, review, watch or rollback')
 do{
  const lock=file('lock')
  if(fs.existsSync(lock)){
   const pid=Number(read(lock))
   if(pid){
    try{process.kill(pid,0)}catch(e){if(e.code==='ESRCH')fs.unlinkSync(lock)}
   }
  }
  try{fs.writeFileSync(lock,String(process.pid),{flag:'wx'})}
  catch{throw Error('Another scan is running. If it crashed, remove .local/lock and retry.')}
  try{await run(mode)}finally{fs.unlinkSync(lock)}
  if(mode!=='watch')break
  await new Promise(r=>setTimeout(r,Math.max(5,Number(load('settings.json',{}).minutes)||30)*60000))
 }while(true)
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={plan,entry,validate}
