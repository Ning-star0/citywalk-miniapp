const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

test('微信文件模块解析：冷启动入口及所有页面不依赖Node的目录index回退',()=>{
 const root=path.join(__dirname,'../miniprogram'),cache=new Map(),pages=[];
 let app;const components=new Map();
 const wx={getStorageSync:()=>'',setStorageSync(){},showToast(){},navigateTo(){},switchTab(){}};
 function load(request,parent=path.join(root,'entry.js')){
  let file=path.resolve(path.dirname(parent),request);
  if(!file.endsWith('.js'))file+='.js';
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())throw Error("微信模块 '"+path.relative(root,file)+"' is not defined");
  if(cache.has(file))return cache.get(file).exports;
  const module={exports:{}};cache.set(file,module);
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{module,exports:module.exports,require:r=>load(r,file),wx,
   App:definition=>{app=definition;},Page:definition=>pages.push({file,definition}),Component:definition=>components.set(file,definition),getApp:()=>app},{filename:file});
  return module.exports;
 }
 load('./app.js');assert.equal(typeof app.onLaunch,'function');app.onLaunch();
 assert.equal(app.globalData.cacheRestore.ok,true);
 const config=JSON.parse(fs.readFileSync(path.join(root,'app.json'),'utf8'));
 for(const route of config.pages)load('./'+route+'.js');
 for(const url of Object.values(config.usingComponents||{}))load('.'+url+'.js');
 assert.equal(pages.length,config.pages.length);
 for (const name of ['home','routes','mine']) load('./components/main-'+name+'/'+name+'.js');
 const home=components.get(path.join(root,'components/main-home/home.js'));
 const instance={data:JSON.parse(JSON.stringify(home.data)),setData(p){Object.assign(this.data,p);}};
 for(const[k,v]of Object.entries(home.methods))instance[k]=v.bind(instance);
 home.lifetimes.attached.call(instance);assert.equal(instance.data.city,'贵阳');
 assert.equal(pages.find(p=>p.file.endsWith(path.join('home','home.js'))).definition.data.current,0);
});
