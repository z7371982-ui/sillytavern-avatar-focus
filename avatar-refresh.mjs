// Refresh only resources that explicitly identify the changed avatar; never guess by message position.
export function resourceKey(source,base=location.href){
 try{const u=new URL(source,base),type=u.searchParams.get('type'),file=u.searchParams.get('file')||u.searchParams.get('avatar');
 if(file&&['avatar','persona'].includes(type))return type+':'+file;
 const path=decodeURIComponent(u.pathname),match=path.match(/\/(characters|user[ _-]?avatars?|personas?)\/([^/]+)$/i);
 return match?(match[1].toLowerCase()==='characters'?'avatar:':'persona:')+match[2]:'';}catch{return '';}
}
export function setAvatarUrlRevision(url, stamp) {
    url.searchParams.set('t', stamp);
    if (!url.pathname.endsWith('/thumbnail')) return;
    const name = url.searchParams.has('file') ? 'file' : 'avatar';
    const file = url.searchParams.get(name);
    if (!file) return;
    // The native avatar popup reads the part after the final '=' as the filename.
    url.searchParams.delete(name);
    url.search += `&${name}=${encodeURIComponent(file)}`;
}
export function refreshChatResources(key,stamp){
 const rules=[],writes=[],pendingIds=new Map();
 let style=document.getElementById('stafe_chat_refresh');
 if(!style){style=document.createElement('style');style.id='stafe_chat_refresh';document.head.append(style);}
 const replace=value=>value.replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi,(whole,_q,src)=>{
  if(resourceKey(src)!==key)return whole;
  const url=new URL(src,location.href);setAvatarUrlRevision(url,stamp);return `url(${JSON.stringify(url.href)})`;
 });
 // Preserve earlier per-avatar rules while replacing this avatar's revision.
 const saved=refreshChatResources.rules ||= new Map();
 for(const element of document.querySelectorAll('#chat, #chat *')){
  if(element instanceof HTMLImageElement){
   for(const attr of ['src']){const value=element.getAttribute(attr);if(value&&resourceKey(value)===key){const u=new URL(value,location.href);setAvatarUrlRevision(u,stamp);if(value!==u.href)writes.push(()=>element.setAttribute(attr,u.href));}}
   const srcset=element.getAttribute('srcset');
   if(srcset){const next=srcset.replace(/(\S+)(\s+\d+(?:\.\d+)?[wx])?(\s*,|$)/g,(whole,url,descriptor='',comma='')=>{if(resourceKey(url)!==key)return whole;const u=new URL(url,location.href);setAvatarUrlRevision(u,stamp);return u.href+descriptor+comma;});if(next!==srcset)writes.push(()=>element.setAttribute('srcset',next));}
  }
  for(const pseudo of ['', '::before','::after']){
   const computed=getComputedStyle(element,pseudo||null);
   for(const property of ['background-image','content']){
    const value=computed.getPropertyValue(property),next=replace(value);if(next===value)continue;
    if(!pseudo)writes.push(()=>element.style.setProperty(property,next,'important'));
    else{let id=element.dataset.stafeRefreshId||pendingIds.get(element);if(!id){id='r'+(++refreshChatResources.sequence);pendingIds.set(element,id);writes.push(()=>{element.dataset.stafeRefreshId=id});}rules.push(`[data-stafe-refresh-id="${id}"]${pseudo}{${property}:${next}!important}`);}
   }
  }
 }
 // Read all computed styles before writing. Interleaving caused repeated style/layout flushes.
 for(const write of writes)write();
 saved.set(key,rules.join('\n'));const css=[...saved.values()].join('\n');if(style.textContent!==css)style.textContent=css;
 // Opt-in companion bridge. Do not touch another theme's layout or emit host edit events.
 document.dispatchEvent(new CustomEvent('stafe:avatar-resource-updated', {detail:{key,stamp:String(stamp)}}));
}
refreshChatResources.sequence=0;
