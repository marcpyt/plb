// Ponowny eksport danych obrazowych z oryginalnych arkuszy GUGiK. Wymaga pakietu sharp.
// Uruchom w katalogu, w którym znajdują się oba pliki TIFF.
const path = require("node:path"), fs = require("node:fs/promises"), sharp = require("sharp");
async function convert() {
  const box = {left:2098,top:1450,width:1120,height:1120};
  const image = "69928_656540_M-33-31-D-d-1-1.tif";
  const cir = "69927_656539_M-33-31-D-d-1-1.tif";
  await sharp(image).extract(box).jpeg({quality:96}).toFile(path.resolve(__dirname,"..","dist","textures","olszyna2-orto.jpg"));
  await fs.writeFile("veg-cir.bin",await sharp(cir).extract(box).raw().toBuffer());
}
convert().catch(e=>{console.error(e.message);process.exitCode=1;});
