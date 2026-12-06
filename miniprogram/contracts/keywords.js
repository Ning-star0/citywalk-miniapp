// E维护：搜索词同义词。数据里存主题「饮食」，用户会搜「美食」，不扩词就一个都搜不到。
// 只做明确的近义扩写，不做拼音/模糊匹配，避免把无关路线搜出来。
const KW_ALIAS = {
  美食: ['饮食', '小吃', '餐饮', '好吃'],
  好吃: ['饮食', '小吃'],
  吃什么: ['饮食'],
  夜景: ['夜景', '夜游'],
  夜游: ['夜景'],
  晚上: ['夜景', '夜游'],
  带娃: ['亲子'],
  遛娃: ['亲子'],
  亲子: ['亲子'],
  拍照: ['摄影', '出片', '打卡'],
  打卡: ['出片'],
  文艺: ['文艺'],
  河边: ['滨河'],
  滨河: ['滨河'],
  便宜: ['免费', '平价'],
  免费: ['免费']
};

// 返回同义词组；组内任一命中即算匹配（或语义，不拼成一个长串再 includes）。
function expandKeyword(keyword) {
  const kw = String(keyword == null ? '' : keyword).trim().toLowerCase();
  if (!kw) return [];
  const hits = [kw];
  Object.keys(KW_ALIAS).forEach(key => {
    if (kw.includes(key.toLowerCase()) || key.toLowerCase().includes(kw)) {
      hits.push(...KW_ALIAS[key]);
    }
  });
  return hits
    .map(item => String(item).trim().toLowerCase())
    .filter((item, index, arr) => item && arr.indexOf(item) === index);
}

module.exports = { KW_ALIAS, expandKeyword };
