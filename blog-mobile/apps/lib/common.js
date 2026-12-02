window.U={
  $:id=>document.getElementById(id),
  won:v=>Math.round(v).toLocaleString('ko-KR')+'원',
  man:v=>Math.round(v/10000).toLocaleString('ko-KR')+'만원',
  num(id){const v=parseFloat((document.getElementById(id).value||'').replace(/[^0-9.]/g,''));return isFinite(v)&&v>0?v:0},
  bind(ids,render){const p=new URLSearchParams(location.search);
    ids.forEach(k=>{const el=document.getElementById(k);if(p.get(k))el.value=p.get(k);el.addEventListener('input',render);el.addEventListener('change',render)});
    return p},
  sync(ids){const q=new URLSearchParams();ids.forEach(k=>{const v=document.getElementById(k).value;if(v&&v!=='0')q.set(k,v)});
    history.replaceState(null,'',q.toString()?'?'+q:location.pathname)},
  share(title,text){document.getElementById('shareBtn').onclick=async()=>{const url=location.origin+location.pathname;
    try{if(navigator.share)await navigator.share({title,text,url});else{await navigator.clipboard.writeText(url);alert('링크를 복사했어요')}}catch(e){}}}
};
