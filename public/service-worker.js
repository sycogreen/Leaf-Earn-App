const CACHE="leaf-earn-shell-v7";
const CORE=["/","/index.html","/offline.html","/app.js","/theme.css","/reference-refresh.css","/v13-restoration.css","/referral-refresh.css","/leaf-polish.css","/profile-custom.css","/gamification.css","/leaf-cosmetic-sprites.css","/profile-redesign.css","/telegram-polish.css","/app-theme-overrides.css","/leaderboard-theme-reset.css"];
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE.map(path=>new Request(path,{cache:"reload"}))).catch(()=>{})).then(()=>self.skipWaiting()))});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("leaf-earn-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",event=>{
 const req=event.request;if(req.method!=="GET")return;
 const url=new URL(req.url);if(url.origin!==self.location.origin)return;
 // Always fetch the application bundle fresh: Android WebView can otherwise retain an older JS bundle across website deployments.
 if(url.pathname==="/app.js"){event.respondWith(fetch(new Request(req,{cache:"reload"})));return;}
 if(req.mode==="navigate"){
  event.respondWith(fetch(req).then(response=>{if(!response.ok)throw new Error("navigation unavailable");const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(req,copy));return response}).catch(async()=> (await caches.match(req)) || (await caches.match("/")) || (await caches.match("/offline.html")) || new Response("You are offline. Please reconnect and retry.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}})));
  return;
 }
 if(CORE.includes(url.pathname)||url.pathname.startsWith("/assets/")){
  event.respondWith(fetch(req).then(response=>{if(!response.ok)throw new Error("asset unavailable");caches.open(CACHE).then(cache=>cache.put(req,response.clone()));return response}).catch(async()=>await caches.match(req)));
 }
});
self.addEventListener("push",event=>{
 let payload={};
 try{payload=event.data?event.data.json():{}}catch{payload={body:event.data?.text?.()||""}}
 const data=payload.data||payload;
 const title=payload.notification?.title||data.title||"Leaf Earn";
 const body=payload.notification?.body||data.body||"You have a new update.";
 const rawUrl=data.url||data.link||payload.fcmOptions?.link||"/?tab=home";
 const url=new URL(rawUrl,self.location.origin);
 if(url.origin!==self.location.origin)url.href=self.location.origin+"/?tab=home";
 const notificationId=String(data.notification_id||url.searchParams.get("notification_id")||"");
 if(notificationId)url.searchParams.set("notification_id",notificationId);
 const targetRoute=String(data.target_route||url.pathname+url.search);
 event.waitUntil(self.registration.showNotification(title,{
  body,icon:"/assets/leaf-coin-gold.webp",badge:"/assets/leaf-coin-gold.webp",
  data:{url:url.pathname+url.search,notification_id:notificationId,target_route:targetRoute}
 }));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const data=event.notification.data||{};
 const target=new URL(data.url||data.target_route||"/?tab=home",self.location.origin);
 if(data.notification_id)target.searchParams.set("notification_id",String(data.notification_id));
 const url=target.href;
 event.waitUntil((async()=>{
  if(data.notification_id){
   await fetch("/api/app",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"notification_read",id:Number(data.notification_id)})}).catch(()=>{});
  }
  const clientsList=await self.clients.matchAll({type:"window",includeUncontrolled:true});
  for(const client of clientsList){
   if(new URL(client.url).origin===self.location.origin){
    try{await client.navigate(url);await client.focus();return}catch{}
   }
  }
  await self.clients.openWindow(url);
 })());
});