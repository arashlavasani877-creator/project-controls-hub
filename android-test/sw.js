'use strict';
self.addEventListener('push',e=>{
 let p;try{p=e.data.json()}catch{return}
 if(p.type!=='PCH-ANDROID-CANARY')return;
 e.waitUntil(self.registration.showNotification('PCH | اعلان آزمایشی',{body:'اعلان آزمایشی اپ به این گوشی رسید.',tag:'pch-android-private-canary',data:{path:'./'}}));
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow(new URL('./',self.registration.scope).href));});
