const stateCache={};function remember(key,v){stateCache[key]=v;try{localStorage.setItem('play7.'+key,JSON.stringify(v))}catch{}}
function recall(key,d){if(key in stateCache)return stateCache[key];try{return JSON.parse(localStorage.getItem('play7.'+key))??d}catch{return d}}

// 按实际看见的题目记历史，允许本地文件禁用存储时继续在当前页面去重。
