// 生成项目自有的简单地图标记，不依赖外部素材或第三方包。
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
function crc32(buffer){let c=0xffffffff;for(const b of buffer){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([len,t,data,crc]);}
const width=48,height=64,raw=Buffer.alloc(height*(1+width*4));
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
 const circle=(x-24)**2+(y-22)**2<=18**2;
 const tip=y>=22&&y<=61&&Math.abs(x-24)<=(61-y)*0.45;
 if(circle||tip){const white=(x-24)**2+(y-22)**2<7**2;const i=y*(1+width*4)+1+x*4;raw.set(white?[255,255,255,255]:[23,108,90,255],i);}
}
const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
const file=path.join(__dirname,'../miniprogram/assets/map-marker.png');
fs.mkdirSync(path.dirname(file),{recursive:true});
fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
console.log('Generated map-marker.png');
