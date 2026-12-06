// in-memory shared db across pages via a BroadcastChannel-less shared object exposed by node (exposeBinding)
window.claude = { use: async (n) => {
  if(n==="user") return {can: async()=>true};
  if(n!=="db") return null;
  const subs=[];
  const meta={fromCache:false,hasPendingWrites:false};
  const snapDoc=(id,d)=>({id,exists:!!d,data:()=>d&&JSON.parse(JSON.stringify(d)),metadata:meta});
  async function all(){ return JSON.parse(await window.__dbAll()); }
  async function fire(){ const st=await all(); subs.forEach(s=>s(st)); }
  window.__fire=fire;
  const docRef=p=>({path:p, async set(d){ await window.__dbSet(p,JSON.stringify(d)); await fire(); await window.__notify(); },
    async delete(){ await window.__dbDel(p); await fire(); await window.__notify(); },
    onSnapshot(next){ const f=st=>next(snapDoc(p.split("/")[1],st[p])); subs.push(f); all().then(f); return ()=>{}; }});
  return { doc:docRef, collection:c=>({ onSnapshot(next){ const f=st=>{ const docs=Object.keys(st).filter(k=>k.startsWith(c+"/")&&k.split("/").length===2).map(k=>snapDoc(k.split("/")[1],st[k])); next({docs,size:docs.length,empty:!docs.length,metadata:meta}); }; subs.push(f); all().then(f); return ()=>{}; } }) };
}};
