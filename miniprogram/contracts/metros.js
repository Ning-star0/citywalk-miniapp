// 保留原地铁接驳描述，额外提取站名供筛选/地图反查；不把出口当作坐标。
function names(raw) {
 const text=String(raw||'').replace(/(?:地铁)?\d+(?:\s*\/\s*\d+)*号线/g,'');
 return [...new Set(text.split(/[\/、,，;；|]/).map(part=>{
  const m=part.trim().match(/^(.+?站)/);return m?m[1].trim():part.trim();
 }).filter(Boolean))];
}
function matches(raw,query){return query==='全部'||raw===query||names(raw).includes(query);}
module.exports={names,matches};
