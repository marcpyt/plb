/* Samodzielna jazda na czas bez botów, połączeń z serwerem i mikrofonu.
 * Uruchom w Node.js bez dodatkowych pakietów: node narzedzia/offline.cjs [plik.html]
 * Wyniki pozostają w tej przeglądarce, osobno dla każdego kierunku i toru.
 */
const fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'..','dist');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const b64=f=>fs.readFileSync(path.join(dir,f)).toString('base64');
const out=path.resolve(process.argv[2]||'Szambowozy-Klapowo-solo.html');
const modules=['engine','elevation','route','dakar','stanislawka','olszyna2','radom','lask','laskmesh','klapowo','directions','terrain','suspension','showroom','game'];
const index=read('index.html');
const vehicles=[...index.matchAll(/\bdata-v=["']([\w-]+)["']/g)].map(m=>m[1]);
const models=Object.fromEntries(vehicles.map(key=>[key,b64('models/'+key+'.glb')]));
const courseImages={route:'tor',dakar:'dakar',stanislawka:'stanislawka',olszyna2:'olszyna2',radom:'radom',lask:'lask',klapowo:'klapowo'};
let app='const packedCars = '+JSON.stringify(models)+';\n';
for(let name of modules){
 let code=read('assets/'+name+'.js');
 const exported=[];
 code=code.replace(/import\s*\{([^{}]*)\}\s*from\s*["']\.\/(\w+)\.js(?:\?[^"']*)?["'];?/g,(m,ids,lib)=>{
   if(name==='game'&&lib==='net')return '';
   if(!modules.slice(0,modules.indexOf(name)).includes(lib))throw Error('Brak modułu '+lib+' przed '+name);
   return 'const {'+ids.replace(/\s+as\s+/g,':')+'}=_packed_'+lib+';';
 });
 if(name==='engine') code=code.replace(/export \{([^{}]+)\};\s*$/,(_,keys)=>'return {'+keys+'};');
 else code=code.replace(/export (const|function) (\w+)/g,(_,type,key)=>{exported.push(key);return type+' '+key});
 if(courseImages[name]){
   const file='textures/'+courseImages[name]+'-orto.jpg';
   if(!code.includes(file))throw Error('Nie znaleziono odwołania do '+file);
   code=code.replace(/(?:\.\/)?textures\/[\w-]+-orto\.jpg(?:\?[^"'`\s]*)?/g,()=>'data:image/jpeg;base64,'+b64(file));
 }
 if(name==='game'){
   // Zostaje jeden samochód i neutralny komunikat na mecie. Pozostałe odwołania
   // do net są już warunkowe w game.js, a modułu sieciowego tu nie ładujemy.
   const online=code.indexOf('// ---------- tryb online ----------');
   if(online<0)throw Error('Sprawdź położenie trybu online w game.js');
   code=code.slice(0,online)
     .replace(/\/\/ Gra działa wyłącznie online[^\r\n]*/, '// Próba czasu dla jednego kierowcy.')
     .replace(/let net\s*=\s*null;/,'const net = null;')
     .replace(/gridCount\s*=\s*onlineMode\s*\?\s*1\s*:\s*vehicleKeys\.length/,'gridCount = 1')
     .replace(/const trackQuery\s*=[\s\S]*?,\s*reverseMode\s*=/,
       'const trackQuery = new URLSearchParams(location.search).get("tor") || "klapowo",\n  reverseMode =')
     .replace(/^[ \t]*preferences\.setItem\(["']wyscig\.tracks\d*["'],[^;]+;[ \t]*$/gm,'');
   if(!code.includes('gridCount = 1')||!code.includes('const net = null;')||!code.includes('get("tor") || "klapowo"'))
     throw Error('Sprawdź konfigurację trybu solo w game.js');
   if(!code.includes('_packed_directions')||!code.includes('_packed_klapowo'))
     throw Error('Brakuje importu kierunków lub toru Klapowo w game.js');
   const a=code.indexOf('var lw = async'),b=code.indexOf('mw = (e) => document.getElementById',a);
   if(a<0||b<0)throw Error('Sprawdź położenie kodu rankingu w game.js');
   code=code.slice(0,a)+`
    // Nawet po zmianie nazw kierunków stary zapis odpowiada tej samej trasie jazdy.
    const soloKey=courseKey(activeKey);
    const tableKey="szambowozy."+(soloKey==="tor"?"lidar":soloKey)+".top10.v1";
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
   code=code.replace(/t\.loadAsync\(`models\/\$\{e\}\.glb(?:\?[^`]*)?`\)/,'t.parseAsync(Uint8Array.from(atob(packedCars[e]),c=>c.charCodeAt(0)).buffer,"")');
   if(!code.includes('atob(packedCars[e])')||code.includes('t.loadAsync(`models/'))throw Error("Nie podłączono modeli");
   if(/\bcreateNet\b|\bgetUserMedia\b|api\.php|\b_packed_net\b|^import\s/m.test(code))throw Error('Sprawdź zależności wersji solo');
   code=code.replace('brak sesji z serwerem','brak danych przejazdu')
     .replace('`Zapisano w rankingu (miejsce ${r.rank}).`','r.rank>10?"Wynik poza lokalnym TOP 10.":`Zapisano na tym urządzeniu (miejsce ${r.rank}).`');
   app+='\n'+code;
 }else{
   if(name==='terrain')exported.push('gridSize','gridArea','cellSize');
   app+='\nconst _packed_'+name+'=(()=>{\n'+code+'\n'+(name==='engine'?'':'return {'+exported.join(',')+'}')+'\n})();\n';
 }
}
// W pliku lokalnym pomijamy przekierowania HTTPS i otwieranie zewnętrznej
// przeglądarki do rozmów głosowych. Jedyny skrypt dodajemy na samym końcu.
let html=index.replace(/<link rel="manifest"[^>]*>/,'')
 .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'')
 .replace(/<link rel="stylesheet"[^>]*href="\.\/([^"?]+)(?:\?[^"]*)?"[^>]*>/g,(_,f)=>f==='assets/net.css'?'':'<style>'+read(f)+'</style>')
 .replace(/<div id="(?:netBox|micBtn|netLabels)"[^>]*>[\s\S]*?<\/div>/g,'')
 .replace(/<p class="sub">.*?<\/p>/,'<p class="sub">3 okrążenia <i></i> Jazda solo <i></i> Poziom trudny</p>')
 .replace('<b id="hPos">1/10</b>','<b id="hPos">1/1</b>')
 .replace('Ranking – <span','Ranking lokalny – <span')
 .replace(/<p class="note"><a href="ranking.html".*?<\/p>/,'<p class="note">10 najlepszych czasów w tej przeglądarce</p>')
 .replace('</body>',()=>'<script type="module">\n'+app.replace(/<\/script/gi,'<\\/script')+'\n</script>\n</body>');
fs.writeFileSync(out,html);
console.log('Gotowe',out,html.length,'Pojazdy',vehicles.length,'Tory',Object.keys(courseImages).length);
