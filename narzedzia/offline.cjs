/* Tworzenie samodzielnego pliku do gry lokalnej. Uruchom w Node.js bez dodatkowych pakietów.
 * Wersja lokalna ma oddzielną tabelę czasów. Nie wysyła danych do serwera.
 */
const fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'..','dist');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const b64=f=>fs.readFileSync(path.join(dir,f)).toString('base64');
const out=path.resolve(process.argv[2]||'Szambowozy-Wrak-Race-Lask.html');
const modules=['engine','elevation','route','dakar','stanislawka','olszyna2','radom','lask','laskmesh','terrain','suspension','showroom','game'];
const models=Object.fromEntries(fs.readdirSync(path.join(dir,'models')).filter(f=>f.endsWith('.glb')).map(f=>[f.slice(0,-4),b64('models/'+f)]));
let app='const packedCars = '+JSON.stringify(models)+';\n';
for(let name of modules){
 let code=read('assets/'+name+'.js');
 const exported=[];
 code=code.replace(/import\s*\{([^{}]*)\}\s*from\s*["']\.\/(\w+)\.js["'];?/g,(m,ids,lib)=>'const {'+ids.replace(/\s+as\s+/g,':')+'}=_packed_'+lib+';');
 if(name==='engine') code=code.replace(/export \{([^{}]+)\};\s*$/,(_,keys)=>'return {'+keys+'};');
 else code=code.replace(/export (const|function) (\w+)/g,(_,type,key)=>{exported.push(key);return type+' '+key});
 if(name==='route')code=code.replace('textures/tor-orto.jpg','data:image/jpeg;base64,'+b64('textures/tor-orto.jpg'));
 if(name==='dakar')code=code.replace('textures/dakar-orto.jpg','data:image/jpeg;base64,'+b64('textures/dakar-orto.jpg'));
 if(name==='stanislawka')code=code.replace('textures/stanislawka-orto.jpg','data:image/jpeg;base64,'+b64('textures/stanislawka-orto.jpg'));
 if(name==='olszyna2')code=code.replace('textures/olszyna2-orto.jpg','data:image/jpeg;base64,'+b64('textures/olszyna2-orto.jpg'));
 if(name==='radom')code=code.replace('textures/radom-orto.jpg','data:image/jpeg;base64,'+b64('textures/radom-orto.jpg'));
 if(name==='lask')code=code.replace('textures/lask-orto.jpg','data:image/jpeg;base64,'+b64('textures/lask-orto.jpg'));
 if(name==='game'){
   const a=code.indexOf('var lw = async'),b=code.indexOf('mw = (e) => document.getElementById',a);
   if(a<0||b<0)throw Error('Sprawdź położenie kodu rankingu w game.js');
   code=code.slice(0,a)+`
    const tableKey="szambowozy."+(activeKey==="tor"?"lidar":activeKey)+".top10.v1";
    function localTimes(){
      try{const data=JSON.parse(preferences.getItem(tableKey));return Array.isArray(data)?data:[]}catch{return []}
    }
    const dw=async()=>({token:'offline'}),
      pw=async()=>({scores:localTimes()}),
      fw=async({timeMs,vehicle,name})=>{
        const row={ms:timeMs,vehicle,name};
        const results=localTimes().concat(row).sort((a,b)=>a.ms-b.ms);
        const rank=results.indexOf(row)+1;
        if(rank>10)return {rank};
        const next=JSON.stringify(results.slice(0,10));
        preferences.setItem(tableKey,next);
        if(preferences.getItem(tableKey)!==next)throw Error("przeglądarka zablokowała zapis lokalny");
        return {rank};
      },
    `+code.slice(b);
   code=code.replace(/t\.loadAsync\(`models\/\$\{e\}\.glb\?v=313`\)/,'t.parseAsync(Uint8Array.from(atob(packedCars[e]),c=>c.charCodeAt(0)).buffer,"")');
   if(code.includes('t.loadAsync(`models/'))throw Error("Nie podłączono modeli");
   code=code.replace('`Zapisano w rankingu (miejsce ${r.rank}).`','r.rank>10?"Wynik poza lokalnym TOP 10.":`Zapisano na tym urządzeniu (miejsce ${r.rank}).`');
   app+='\n'+code;
 }else{
   if(name==='terrain')exported.push('gridSize','gridArea','cellSize');
   app+='\nconst _packed_'+name+'=(()=>{\n'+code+'\n'+(name==='engine'?'':'return {'+exported.join(',')+'}')+'\n})();\n';
 }
}
let html=read('index.html').replace(/<link rel="manifest"[^>]*>/,'')
 .replace(/<script type="module"[^>]*><\/script>/,'')
 .replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g,(_,f)=>'<style>'+read(f)+'</style>')
 .replace('Ranking – <span','Ranking lokalny – <span')
 .replace(/<p class="note"><a href="ranking.html".*?<\/p>/,'<p class="note">10 najlepszych czasów w tej przeglądarce</p>')
 .replace('</body>',()=>'<script type="module">\n'+app.replace(/<\/script/gi,'<\\/script')+'\n</script>\n</body>');
fs.writeFileSync(out,html);
console.log('Gotowe',out,html.length);
