module.exports=function apply(data,patch){
 for(const [path,value] of Object.entries(patch)){
  const keys=path.replace(/\[(\d+)\]/g,'.$1').split('.');let parent=data;
  for(const key of keys.slice(0,-1))parent=parent[key];
  parent[keys.at(-1)]=value;
 }
};
