// Georeferencja zdjęć 22.04.2018. Lewy górny narożnik okna PL-1992 510657,414346.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
(async()=>{
 const folder=path.resolve(process.argv[2]||'.');
 const files=['70012_751982_M-34-15-A-b-3-3.tif','70012_751983_M-34-15-A-b-3-4.tif'];
 const [west,east]=await Promise.all(files.map((file,i)=>sharp(path.join(folder,file))
  .extract(i?{left:0,top:3876,width:637,height:1280}:{left:8012,top:3855,width:663,height:1280})
  .removeAlpha().raw().toBuffer()));
 const dst=Buffer.alloc(1280*1280*3);
 for(let y=0;y<1280;y++){
  for(let x=0;x<1280;x++){
   const a=(y*663+x)*3,b=(y*637+x-643)*3;
   let left=x<Math.round(650.9+(y-778)*.00212);
   if(x>=643&&x<663){
    if(west[a]+west[a+1]+west[a+2]<16)left=false;
    if(east[b]+east[b+1]+east[b+2]<16)left=true;
   }
   for(let j=0;j<3;j++)dst[(y*1280+x)*3+j]=left?west[a+j]:east[b+j];
  }
 }
 await sharp(dst,{raw:{width:1280,height:1280,channels:3}}).jpeg({quality:96,chromaSubsampling:'4:4:4'})
  .toFile(path.resolve(__dirname,'..','dist','textures','lask-orto.jpg'));
})().catch(err=>{console.error(err.message);process.exitCode=1;});
