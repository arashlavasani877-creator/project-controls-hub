const localKey='pch-phone-enrollment-v1';
export function pushControls(ports){
 let busy=false;
 const readOwner=()=>{try{return ports.storage.getItem(localKey)||''}catch{return ''}};
 const isSupported=()=>!!(ports.Notifications&&ports.registration);
 function current(owner){return owner&&ports.uid()===owner&&ports.allowed();}
 async function clear(owner){
   const bound=readOwner();
   if(bound!==owner)return false;
   // Do not delete the server document blindly. The same account may have
   // registered a different phone since this one was last open.
   const reg=await ports.registration(), local=await reg?.pushManager.getSubscription();
   if(local){const deleted=await local.unsubscribe();if(!deleted&&await reg.pushManager.getSubscription())throw Error('unsubscribe');}
   ports.storage.removeItem(localKey);
   if(local&&current(owner)){
    // If offline the browser has still unsubscribed; the old endpoint will no longer work.
    await ports.removeIfCurrent(owner,local.endpoint).catch(()=>{});
   }
   return true;
 }
 async function toggle(){
  const owner=ports.uid();
  if(!current(owner)||busy||!isSupported())return 'unavailable';
  busy=true;
  let created;
  try{
   if(readOwner()===owner){await clear(owner);return 'disabled';}
   if(readOwner())return 'other-local-account';
   if(await ports.Notifications.requestPermission()!=='granted')return 'denied';
   if(!current(owner))return 'unavailable';
   const reg=await ports.registration();
   if(!reg?.pushManager||!current(owner))return 'unavailable';
   // An unknown registration could belong to another account. Never silently rebind it.
   if(await reg.pushManager.getSubscription())return 'unknown-local-binding';
   created=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ports.publicKey});
   if(!current(owner))throw Error('account-changed');
   const j=created.toJSON();
   if(!j.endpoint||!j.keys?.p256dh||!j.keys?.auth)throw Error('subscription');
   ports.storage.setItem(localKey,owner);
   await ports.register(owner,{endpoint:j.endpoint,p256dh:j.keys.p256dh,authKey:j.keys.auth});
   if(!current(owner))throw Error('account-changed');
   return 'enabled';
  }catch{
   if(created){
    const removed=await created.unsubscribe().catch(()=>false);
    if(removed&&readOwner()===owner)ports.storage.removeItem(localKey);
   }
   return 'error';
  }finally{busy=false;}
 }
 return {toggle,clear,enabled:()=>readOwner()===ports.uid()};
}
