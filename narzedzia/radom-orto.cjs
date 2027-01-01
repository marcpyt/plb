// 440 m wokół E=648450 N=397268 (PL-1992). Arkusz 0,25 m z 19.05.2017.
const path = require('node:path'), sharp = require('sharp');
const source = path.resolve(process.argv[2] || '.', '69910_609058_M-34-19-C-b-3-3.tif');
sharp(source).extract({left:2313,top:5941,width:1760,height:1760})
 .jpeg({quality:96,chromaSubsampling:'4:4:4'})
 .toFile(path.resolve(__dirname,'..','dist','textures','radom-orto.jpg'))
 .catch(e=>{console.error(e.message);process.exitCode=1;});
