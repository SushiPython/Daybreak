const fs=require('fs'),p=require('path')
function scan(roots){
 const files=[],errors=[],seen=new Set()
 function walk(dir){
 dir=p.resolve(dir)
 if(seen.has(dir.toLowerCase()))return
 seen.add(dir.toLowerCase())
 let items
 try{items=fs.readdirSync(dir,{withFileTypes:true})}catch(e){errors.push(dir);return}
 for(const i of items){
 let f=p.join(dir,i.name)
 if(i.isDirectory()){
 if(!/^(Windows|System Volume Information|\$Recycle.Bin|WinSxS|node_modules|\.git|\.codex|DriverStore|WindowsApps|WpSystem|\$WINDOWS\.~BT)$/i.test(i.name))walk(f)
 }else if(i.isFile()&&/\.(exe|acf|item)$|^(MicrosoftGame\.config|goggame-.*\.info|\.build\.info|libraryfolders\.vdf)$/i.test(i.name))files.push(f)
 }}
 roots.forEach(walk)
 // Steam may point through a mounted directory skipped by the normal disk walk.
 for(const file of files.filter(f=>/\\steamapps\\libraryfolders\.vdf$/i.test(f))){
   try{
     const vdf=fs.readFileSync(file,'utf8')
     for(const [,value] of vdf.matchAll(/"(?:path|\d+)"\s+"([a-z]:[^"]+)"/gi)){
       const library=p.join(value.replace(/\\\\/g,'\\'),'steamapps')
       if(roots.some(r=>p.parse(r).root.toLowerCase()===p.parse(library).root.toLowerCase()))walk(library)
     }
   }catch{errors.push(file)}
 }
 return {files,errors}
}
module.exports=scan
