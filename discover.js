const fs=require('fs'),p=require('path'),crypto=require('crypto')
const {join,dirname:parent,basename:base}=p
const norm=s=>p.resolve(s).toLowerCase()
const key=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
function read(file){try{return fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')}catch{return ''}}
function json(file){try{return JSON.parse(read(file))}catch{console.warn('Invalid manifest:',file);return {}}}
function size(f){try{return fs.statSync(f).size}catch{return 0}}
const skip=/t2gp|EA ?Desktop|unins|redist|vcredist|crash|helper|reporter|benchmark|dedicated|server|setup|installer|config|launcher|steamworks|steamvr|anti.?cheat|updater|patcher|overlay|diagnostic|editor|bootstrap|prereq|directx|sdk|modtool|unity hub|tutorial|toolkit/i
function discover({files},win,opt){
 const games=[],exe=files.filter(f=>/\.exe$/i.test(f)&&!skip.test(base(f))&&!/\\(_?commonredist|_?redist|engine|support|tools|installer|__installer|prerequisites|extras|nodedist|\.egstore)\\/i.test(f))
 const inside=(f,d)=>norm(f).startsWith(norm(d)+'\\')
 const candidates=d=>exe.filter(f=>inside(f,d)&&size(f)>30000)
 function add(source,id,name,dir,target,proof,artId){
  if(!name||skip.test(name)||!target||!fs.existsSync(proof)||!fs.existsSync(dir))return
  dir=p.resolve(dir)
  if(games.some(g=>key(g.name)===key(name)||norm(g.dir)===norm(dir)||g.target===target))return
  games.push({source,id:source+'-'+id,name,dir,target,proof,artId})
 }
 for(const f of files.filter(x=>/\\appmanifest_\d+\.acf$/i.test(x))){
  const a=Object.fromEntries([...read(f).matchAll(/"([^"]+)"\s+"([^"]*)"/g)].map(m=>[m[1].toLowerCase(),m[2]]))
  if(!(a.stateflags&4)||!/^\d+$/.test(a.appid)||!a.installdir)continue
  const d=join(parent(f),'common',a.installdir),main=candidates(d)[0]
  if(main)add('Steam',a.appid,a.name,d,'steam://rungameid/'+a.appid,main,a.appid)
 }
 for(const f of files.filter(x=>/\\EpicGamesLauncher\\Data\\Manifests\\.*\.item$/i.test(x))){
  const a=json(f)
  if(a.bIsIncompleteInstall||!a.InstallLocation||!a.LaunchExecutable||!a.AppName)continue
  const main=join(a.InstallLocation,a.LaunchExecutable)
  if(size(main))add('Epic',a.AppName,a.DisplayName,a.InstallLocation,'com.epicgames.launcher://apps/'+encodeURIComponent(a.AppName)+'?action=launch&silent=true',main)
 }
 for(const f of files.filter(x=>/\\MicrosoftGame.config$/i.test(x))){
  const xml=read(f),identity=xml.match(/<Identity\s+Name="([^"]+)/i)?.[1]
  const app=win.start.find(a=>a.AppID.toLowerCase().startsWith(identity?.toLowerCase()+'_'))
  const file=xml.match(/<Executable\s+Name="([^"]+)/i)?.[1]
  if(app&&file)add('Xbox',app.AppID,app.Name,parent(f),'shell:AppsFolder\\'+app.AppID,join(parent(f),file))
 }
 for(const a of win.packages)add('Xbox',a.id,a.name,a.dir,'shell:AppsFolder\\'+a.id,a.dir)
 for(const f of files.filter(x=>/\\goggame-\d+\.info$/i.test(x))){
  const a=json(f),task=a.playTasks?.find(t=>t.isPrimary&&t.path&&!t.arguments)
  if(task){const main=join(parent(f),task.path);add('GOG',a.gameId,a.name,parent(f),main,main)}
 }
 function local(d,source='Standalone',name='',preferred='',uri=''){
  if(!d||d.length<4||games.some(g=>inside(d,g.dir)||norm(d)===norm(g.dir)))return
  const list=candidates(d)
  function score(f){return (preferred&&norm(f)===norm(preferred)?100:0)+(key(base(f,'.exe'))===key(name||base(d))?40:0)+Math.log2(size(f))-f.split('\\').length}
  const main=list.sort((a,b)=>score(b)-score(a))[0]
  if(!main)return
  const stem=p.parse(main).name
  name=name||base(d)
  if(/^NBA2K\d+$/i.test(stem))name=stem.replace(/^NBA/i,'NBA ')
  if(/^(bin|win64|retail|content|x64|release|games)$/i.test(name))name=stem
  add(source,hash(norm(main)).slice(0,20),name,d,uri||main,main)
 }
 for(const r of win.records){
  const label=[r.key,r.publisher,r.dir].join(' ')
  const source=[['GOG',/gog\.com|gog games/i],['Ubisoft',/ubisoft/i],['EA',/electronic arts|EA Games/i],['Battle.net',/blizzard|battle.net/i],['Rockstar',/rockstar games/i]].find(([,re])=>re.test(label))?.[0]
  if(!source||skip.test(r.name||'')||/social club|battle\.net$|EA Desktop|ubisoft game launcher|gog galaxy/i.test(r.dir))continue
  local(r.dir,source,r.name||'',r.exe||'',source==='Ubisoft'&&/^\d+$/.test(r.id)?'uplay://launch/'+r.id+'/0':'')
 }
 for(const f of files.filter(x=>/\\\.build.info$/i.test(x)))local(parent(f),'Battle.net')
 const roots=new Set()
 for(const f of exe){
  if(games.some(g=>inside(f,g.dir))||/\\(steamapps|XboxGames|EpicGames|WindowsApps|\.codex|\.nuget|node_modules)\\/i.test(f))continue
  const d=parent(f),stem=p.parse(f).name
  const custom=opt.directories.find(x=>inside(f,x))
  const root=custom?p.resolve(custom):f.match(/^.*?\\(?:Games|GOG Games|My Games|PC Games|EA Games|Ubisoft Game Launcher\\games|steam games|Origin Games)\\/i)?.[0]
  if(root){
   const rel=p.relative(root,f).split('\\')
   roots.add(rel.length===1?d:join(root,rel[0]))
  }else if(/-Win(32|64)-Shipping$/i.test(stem)||fs.existsSync(join(d,stem+'_Data','globalgamemanagers'))||fs.existsSync(join(d,'steam_api64.dll'))||fs.existsSync(join(d,'steam_api.dll'))||fs.existsSync(join(d,stem+'.pck'))||/^NBA2K\d+$/i.test(stem)){
   roots.add(d.replace(/\\(?:[^\\]+\\)?Binaries\\Win(?:32|64)$/i,''))
  }
 }
 for(const d of roots){
  const link=win.links.find(l=>inside(l.exe,d)&&!skip.test(l.name))
  local(d,'Standalone',link?.name && !skip.test(base(link.exe)) ? link.name : '',link?.exe)
 }
 return games.filter(g=>!opt.exclude.some(x=>[g.name,g.id,g.dir].some(v=>v.toLowerCase().includes(x.toLowerCase())))).sort((a,b)=>a.name.localeCompare(b.name))
}
module.exports={discover,hash,read,norm}

