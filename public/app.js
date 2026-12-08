(() => {
"use strict";
const root=document.getElementById("app");
const hideExternalFloatingNode=node=>{if(!node||node===root||node.id==="launch-splash"||node.nodeType!==1)return;const tag=node.tagName?.toLowerCase(),id=String(node.id||""),cls=typeof node.className==="string"?node.className:"";let floating=false;try{const s=getComputedStyle(node),bottom=parseFloat(s.bottom),right=parseFloat(s.right);floating=s.position==="fixed"&&Number.isFinite(bottom)&&Number.isFinite(right)}catch(e){}if((tag==="a"&&(node.target==="_blank"||/hatchable/i.test(node.href||"")) )||/badge/i.test(id+" "+cls)||floating){node.style.setProperty("display","none","important");node.style.setProperty("visibility","hidden","important");node.style.setProperty("opacity","0","important");node.style.setProperty("pointer-events","none","important")}};
if(document.body){Array.from(document.body.children).forEach(hideExternalFloatingNode);new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(hideExternalFloatingNode))).observe(document.body,{childList:true})}
const API=window.__HATCHABLE__?.api||"/api";
// All Leaf reward and progress icons use the supplied Leaf Earn leaf artwork at /assets/leaf-icon.jpg.
// Leaf rewards use the shared inline SVG icon below; API and storage fields remain unchanged.
// Preserve invite codes across login redirects and app navigation.
try{const incoming=new URLSearchParams(location.search).get("ref");if(incoming&&/^[A-Z0-9_-]{3,16}$/i.test(incoming.trim()))localStorage.setItem("leaf_pending_referral_code",incoming.trim().toUpperCase())}catch(e){}
const state={data:null,profile:null,publicProfile:null,publicProfileUsername:"",publicProfileCache:new Map(),connectionModalData:null,inboxUnread:0,dmReply:null,dmFullscreen:false,dmForwardId:null,dmForwardQuery:"",dmForwardResults:[],deletionOtpSent:false,deletionReauthenticated:false,view:"home",tab:"home",leaderPeriod:"week",leaderPage:1,leader:null,modal:"",modalData:null,showCooldownModal:false,busy:false,toast:"",onboarding:3,session:null,walletMethod:"google_play",walletHistoryFilter:"all",telegramReady:false,telegramUnlockTimer:null,bugScreenshots:[],currentRotation:0,userSearchQuery:"",userSearchResults:[],userSearchTimer:null,userSearchOpen:false,redemptionSubmitting:false,redemptionError:"",spinInProgress:false}
try{state.currentRotation=Number(localStorage.getItem("leaf_spin_current_rotation")||localStorage.getItem("leaf_spin_total_rotation")||0)||0}catch(e){}
function showNewSystemNotifications(previous,next){if(!Array.isArray(next))return;const initial=!Array.isArray(previous),seen=new Set((previous||[]).map(n=>String(n.id))),recentCutoff=Date.now()-45000;for(const n of next){if(seen.has(String(n.id)))continue;if(initial&&new Date(n.created_at||0).getTime()<recentCutoff)continue;try{const body=String(n.body||"");let copyText="";if(/gift card approved|gift card is here/i.test(String(n.title||""))){const match=body.match(/redeem code is:\s*(.+?)\s*\(Tap to copy\)/i);if(match)copyText=match[1].trim()}/* Push is delivered by FCM/Web Push; keep this list as the in-app surface. */}catch(e){console.warn("Native notification bridge unavailable",e)}}}
/* Rewarded ad flow is native-bridge only; no simulated ad timer. */
let navigationLockUntil=0;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=v=>Number(v||0).toLocaleString("en-IN");
function leafIconMarkup(className=""){const cls=String(className||"");return '<img class="'+esc(cls)+' leaf-vector-icon" src="/assets/leaf-icon-custom.png" alt="Leaf" width="64" height="64" loading="eager" decoding="async">'}
const compactCoins=v=>{const n=Number(v||0);if(n>=10000000)return (n/10000000).toFixed(2)+" Cr";if(n>=1000000)return (n/1000000).toFixed(2)+"M";if(n>=100000)return (n/100000).toFixed(2)+"L";if(n>=10000)return (n/1000).toFixed(1)+"K";return num(n)};
const date=v=>v?new Date(v).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"—";
const time=v=>v?new Date(v).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}):"";
const coins=v=>num(v)+" coins";
const fmtDate=t=>new Date(t+"T12:00:00+05:30");
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
function friendlyMessage(message){const raw=String(message||"").trim();const key=raw.toLowerCase().replace(/[\s-]+/g,"_");const known={temporarily_unavailable:"Leaf Earn is taking longer than usual to respond. Please check your connection and try again.",request_failed:"We couldn’t complete that request. Please try again.",network_error:"Connection problem. Check your internet and try again.",failed_to_fetch:"Connection problem. Check your internet and try again.",internal_server_error:"Something went wrong on our side. Please try again shortly.",service_unavailable:"This service is temporarily busy. Please try again shortly.",unity_ad_unavailable:"No rewarded ad is available right now. Please try again shortly.",ad_unavailable:"No rewarded ad is available right now. Please try again shortly.",email_reauthentication_failed:"Email verification could not be confirmed. Please request a new code and try again."};if(known[key])return known[key];if(/^[a-z][a-z0-9_]{2,80}$/.test(raw))return "We couldn’t complete that action. Please try again.";return raw||"Something went wrong. Please try again."}function toast(message){const el=document.querySelector(".toast");if(el)el.remove();const d=document.createElement("div");d.className="toast";d.setAttribute("role","status");d.setAttribute("aria-live","polite");d.textContent=friendlyMessage(message);document.body.append(d);setTimeout(()=>d.remove(),2800)}
const apiCache=new Map(),apiInflight=new Map();
async function api(path,method="GET",body=null,force=false){
 const verb=String(method||"GET").toUpperCase(),key=verb+":"+path+(body?":"+JSON.stringify(body):"");
 const ttl=path.startsWith("/messages?username=")?0:((path==="/profile"||path.startsWith("/social")||path.startsWith("/leaderboard"))?45000:(path.startsWith("/app")?0:15000));
 if(verb==="GET"&&!force){const hit=apiCache.get(key);if(hit&&Date.now()-hit.at<ttl)return hit.value;}
 if(apiInflight.has(key))return apiInflight.get(key);
 const task=(async()=>{let lastError=null;const maxAttempts=verb==="GET"?2:1;for(let attempt=0;attempt<maxAttempts;attempt++){try{const opts={method:verb,credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"}};if(body)opts.body=JSON.stringify(body);const needsBootstrapTimeout=path.startsWith("/app")&&verb==="GET";const needsQuizTimeout=(path.startsWith("/app")&&(body?.action==="quiz_answer"||(verb==="GET"&&state.view==="quiz")));const requestController=typeof AbortController!=="undefined"?new AbortController():null;let requestTimeout=null;if(requestController){opts.signal=requestController.signal;if(needsBootstrapTimeout||needsQuizTimeout)requestTimeout=setTimeout(()=>requestController.abort(),needsBootstrapTimeout?25000:45000)}let r;try{r=await fetch(API+path,opts)}finally{if(requestTimeout)clearTimeout(requestTimeout)}let payload={};try{payload=await r.json()}catch(e){}if(r.status===401){location.href="/login?next="+encodeURIComponent(location.pathname+location.search);const authError=new Error("Please sign in again.");authError.status=401;throw authError}if(!r.ok){const error=new Error(payload.error||"Request failed");error.status=r.status;if(verb!=="GET"||![429,500,502,503,504].includes(r.status))throw error;lastError=error;}else{if(verb==="GET"){apiCache.set(key,{at:Date.now(),value:payload});if(apiCache.size>80)apiCache.delete(apiCache.keys().next().value);}else{for(const cachedKey of apiCache.keys())if(cachedKey.startsWith("GET:/app")||cachedKey.startsWith("GET:/leaderboard")||cachedKey.startsWith("GET:/profile")||cachedKey.startsWith("GET:/social")||cachedKey.startsWith("GET:/messages"))apiCache.delete(cachedKey);}return payload;}}catch(error){lastError=error;if(verb!=="GET")throw new Error(error.message||"Request failed");if(error.status&&![429,500,502,503,504].includes(error.status))throw error;if(attempt===maxAttempts-1)throw new Error("temporarily_unavailable");}if(attempt<maxAttempts-1)await new Promise(resolve=>setTimeout(resolve,350));}throw new Error(verb==="GET"?"temporarily_unavailable":(lastError?.message||"Request failed"))})();apiInflight.set(key,task);try{return await task}finally{apiInflight.delete(key)}
}
let lastRegisteredFcmToken=(()=>{try{return localStorage.getItem("leaf_fcm_registered_token")||""}catch(e){return ""}})();
  let lastRegisteredWebFcmToken=(()=>{try{return localStorage.getItem("leaf_fcm_web_registered_token")||""}catch(e){return ""}})();
  let fcmRegisterInFlight=null,fcmRegisterInFlightKey="";
  async function registerFcmToken(token,platform="android"){
    const value=String(token||"").trim(),kind=platform==="web"?"web":"android";
    if(!value||value.length>4096)return false;
    const alreadyRegistered=kind==="web"?lastRegisteredWebFcmToken:lastRegisteredFcmToken;
    if(alreadyRegistered===value)return true;
    const key=kind+":"+value;
    if(fcmRegisterInFlight&&fcmRegisterInFlightKey===key)return fcmRegisterInFlight;
    fcmRegisterInFlightKey=key;
    fcmRegisterInFlight=(async()=>{
      try{
        await api("/device-token","POST",{token:value,platform:kind});
        if(kind==="android"){lastRegisteredFcmToken=value;try{localStorage.setItem("leaf_fcm_registered_token",value)}catch(e){}}
        else{lastRegisteredWebFcmToken=value;try{localStorage.setItem("leaf_fcm_web_registered_token",value)}catch(e){}}
        return true;
      }catch(error){
        console.warn("FCM token registration failed; it will retry on the next app open.",error);
        return false;
      }finally{fcmRegisterInFlight=null;fcmRegisterInFlightKey=""}
    })();
    return fcmRegisterInFlight;
  }
  window.receiveFcmToken=function(token){return registerFcmToken(token,"android")};
  window.onLeafEarnFcmToken=window.receiveFcmToken;
  function requestNativeFcmToken(){
    const bridge=window.Android;if(!bridge)return;
    const getter=typeof bridge.getFCMToken==="function"?bridge.getFCMToken:(typeof bridge.getFcmToken==="function"?bridge.getFcmToken:null);
    if(!getter)return;
    try{
      const result=getter.call(bridge);
      if(typeof result==="string")window.receiveFcmToken(result);
      else if(result&&typeof result.then==="function")result.then(window.receiveFcmToken).catch(()=>{});
    }catch(error){console.warn("Native FCM token request failed.",error)}
  }
  async function registerFirebaseWebToken(){
    if(!window.firebase?.messaging||!("Notification" in window)||Notification.permission!=="granted"||!("serviceWorker" in navigator))return false;
    try{
      const response=await fetch(API+"/firebase-web-config",{method:"GET",credentials:"same-origin",cache:"no-store"});
      const config=await response.json();
      if(!response.ok||config?.configured!==true||!config.firebase_config||!config.vapid_key)return false;
      if(!window.firebase.apps?.length)window.firebase.initializeApp(config.firebase_config);
      const registration=await navigator.serviceWorker.register("/firebase-messaging-sw.js",{scope:"/"});
      await navigator.serviceWorker.ready;
      registration.active?.postMessage({type:"LEAF_EARN_INIT_FCM"});
      const messaging=window.firebase.messaging();
      const token=await messaging.getToken({vapidKey:config.vapid_key,serviceWorkerRegistration:registration});
      if(token)await registerFcmToken(token,"web");
      return !!token;
    }catch(error){console.warn("Firebase Web Messaging token is not available yet.",error);return false}
  }
  // Native version gate: legacy APKs have Android bridge but no version method.
  const LEAF_REQUIRED_ANDROID_VERSION="1.1";
  const LEAF_LATEST_APK_URL="https://github.com/sycogreen/leaf-earn-android/releases/latest/download/LEAF-EARN.apk";
  function compareAppVersions(a,b){
    const aa=String(a||"").split(".").map(x=>parseInt(x,10)||0),bb=String(b||"").split(".").map(x=>parseInt(x,10)||0);
    for(let i=0;i<Math.max(aa.length,bb.length);i++){const x=aa[i]||0,y=bb[i]||0;if(x!==y)return x>y?1:-1;}
    return 0;
  }
  function showMandatoryAppUpdate(installedVersion){
    if(document.getElementById("leaf-mandatory-update"))return;
    const overlay=document.createElement("div");
    overlay.id="leaf-mandatory-update";
    overlay.style.cssText="position:fixed;inset:0;z-index:2147483647;background:rgba(8,20,13,.82);display:flex;align-items:center;justify-content:center;padding:22px;font-family:inherit;";
    overlay.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="leaf-update-title" style="width:100%;max-width:390px;background:#F8F6ED;border:1px solid #C6D4BE;border-radius:24px;padding:26px 22px;text-align:center;color:#173322;box-shadow:0 24px 80px rgba(0,0,0,.35)"><div style="width:58px;height:58px;margin:0 auto 14px;border-radius:18px;background:#E6EDE1;display:grid;place-items:center;font-size:30px">🌿</div><div style="font-size:11px;font-weight:800;letter-spacing:1.5px;color:#397A35">UPDATE REQUIRED</div><h2 id="leaf-update-title" style="font-size:24px;line-height:1.2;margin:9px 0 10px">A New Leaf Earn Version Is Ready</h2><p style="font-size:14px;line-height:1.55;color:#536457;margin:0 0 18px">Your app version '+(installedVersion?String(installedVersion):"older")+' is no longer supported. Update to Leaf Earn '+LEAF_REQUIRED_ANDROID_VERSION+' to continue.</p><a href="'+LEAF_LATEST_APK_URL+'" style="display:block;background:#244B35;color:#fff;text-decoration:none;font-weight:800;padding:15px 16px;border-radius:14px">Download Latest App</a><p style="font-size:11px;color:#748174;margin:13px 0 0">Install the update over your existing app. Do not uninstall it.</p></section>';
    document.body.appendChild(overlay);
    document.documentElement.style.overflow="hidden";
  }
  function enforceAndroidAppVersion(){
    // Ordinary mobile/desktop browsers are not affected.
    if(!window.Android)return;
    let installed="";
    try{
      // Older native bridges may not expose a version method. Do not block a valid install when version cannot be verified.
      if(typeof window.Android.getAppVersionName!=="function")return;
      installed=String(window.Android.getAppVersionName()||"").trim();
      if(installed&&compareAppVersions(installed,LEAF_REQUIRED_ANDROID_VERSION)<0)showMandatoryAppUpdate(installed);
    }catch(error){
      // Version-check failures must not lock users out of the app.
      console.warn("Could not verify Leaf Earn Android version",error);
    }
  }
  setTimeout(enforceAndroidAppVersion,0);
  function shouldPauseBackgroundRefresh(){if(state.modal)return true;const active=document.activeElement;if(active&&active.matches&&active.matches("input,textarea"))return true;return Array.from(document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]),textarea")).some(el=>String(el.value||"").trim().length>0)}
let refreshPromise=null,lastRefreshAt=0;async function refresh(){if(shouldPauseBackgroundRefresh())return;if(refreshPromise)return refreshPromise;refreshPromise=(async()=>{if(shouldPauseBackgroundRefresh())return;const savedRef=(()=>{try{return localStorage.getItem("leaf_pending_referral_code")||""}catch(e){return ""}})();const refQuery=new URLSearchParams(location.search).get("ref")||savedRef;const previous=state.data?.notifications||null;const [payload,publicAssets]=await Promise.all([api("/app"+(refQuery?"?ref="+encodeURIComponent(refQuery):""),"GET"),api("/public-assets","GET",null,true).catch(()=>({}))]);if(!payload.settings)payload.settings={};if(!payload.settings.cpx_research_logo_url)payload.settings.cpx_research_logo_url=publicAssets.cpx_research_logo_url||"";if(shouldPauseBackgroundRefresh())return;showNewSystemNotifications(previous,payload.notifications||[]);state.data=payload;lastRefreshAt=Date.now();render();if(!state.profile)loadProfile().catch(()=>{})})();try{return await refreshPromise}finally{refreshPromise=null}}
function pushScreenHistory(view,tab){const current=history.state?.leafIndex??0;history.pushState({leafEarn:true,leafIndex:current+1,view,tab},"",location.pathname+location.search+"#"+view)}
function trackExplore(view){const map={home:["home"],wallet:["wallet","rewards"],checkin:["checkin"],spin:["spin"],scratch:["scratch"],quiz:["quiz"],surveys:["surveys"],refer:["referrals"],leaderboard:["contest"],achievements:["achievements"]};for(const section of map[view]||[])api("/profile","POST",{action:"explore",section_key:section}).catch(()=>{});}
async function loadProfile(){if(shouldPauseBackgroundRefresh())return;try{const profile=await api("/profile","GET");if(shouldPauseBackgroundRefresh())return;state.profile=profile;applyTheme();if(state.view==="settings"){try{const blocked=await api("/messages?view=blocked","GET",null,true);if(shouldPauseBackgroundRefresh())return;state.blockedUsers=blocked.blocked_users||[]}catch(e){state.blockedUsers=[]}}if(state.data&&!shouldPauseBackgroundRefresh())render()}catch(error){toast(error.message||"Could not load your profile.")}}
function navTo(view){state.view=view;if(navItems.some(x=>x[0]===view))state.tab=view;state.modal="";pushScreenHistory(state.view,state.tab);render();trackExplore(view);if(view==="leaderboard")loadLeaderboard();if(view==="wallet")refresh().catch(err=>toast(err.message));if(view==="profile"||view==="settings"||view==="achievements")loadProfile()}
async function openNotificationDestination(raw,id){if(id){await postAction("notification_read",{id:Number(id)}).catch(()=>{});try{state.data=await api("/app","GET",null,true)}catch{}}const u=new URL(String(raw||"/?tab=home"),location.origin);if(u.origin!==location.origin)return;const tab=u.searchParams.get("tab")||"home",open=u.searchParams.get("open")||"",peer=u.searchParams.get("peer")||"";state.modal="";state.modalData=null;state.tab=["home","wallet","leaderboard","refer","profile"].includes(tab)?tab:"home";if(tab==="wallet"||open==="redemptions"||open==="ledger")state.view="wallet";else if(tab==="leaderboard")state.view="leaderboard";else if(tab==="refer")state.view="refer";else if(open==="tasks")state.view="tasks";else if(open==="surveys")state.view="surveys";else if(open==="checkin")state.view="checkin";else if(open==="spin")state.view="spin";else if(open==="scratch")state.view="scratch";else if(open==="announcements")state.view="notifications";else if(open==="achievements")state.view="achievements";else state.view="home";pushScreenHistory(state.view,state.tab);render();trackExplore(state.view);if(state.view==="leaderboard")loadLeaderboard();if(state.view==="wallet")refresh().catch(()=>{});if(state.view==="achievements")loadProfile();if(open==="chat")toast("Direct Messages are coming soon!");}
function setTab(tab){state.tab=tab;state.view=tab;state.modal="";pushScreenHistory(state.view,state.tab);render();trackExplore(tab);if(tab==="leaderboard")loadLeaderboard();if(tab==="wallet"||tab==="refer")refresh().catch(err=>toast(err.message));if(tab==="profile")loadProfile()}
window.addEventListener("popstate",event=>{
 const h=event.state||{};
 state.view=h.leafEarn?(h.view||"home"):"home";
 state.tab=h.leafEarn?(h.tab||"home"):"home";
 state.modal=h.leafEarn?(h.modal||""):"";
 state.modalData=state.modal==="connections"?(state.connectionModalData||null):null;
 if(state.view==="public-profile"&&(h.username||h.user_id)){
  const key=String(h.username||"").replace(/^@+/,"").toLowerCase(),id=String(h.user_id||"");
  state.publicProfileUsername=h.username||"";
  state.publicProfile=state.publicProfileCache.get(key||("id:"+id))||(state.publicProfile?.user_id===id&&id?state.publicProfile:null);
  if(!state.publicProfile)loadPublicProfile(h.username,id).then(()=>render()).catch(error=>toast(error.message||"Could not restore this profile."));
 }else{
  state.publicProfile=null;state.publicProfileUsername="";state.connectionModalData=null;
 }
 render();
 if(state.view==="leaderboard")loadLeaderboard();
});
const icon=(name)=>({home:'<svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',wallet:'<svg viewBox="0 0 24 24"><path d="M4 6h15a2 2 0 0 1 2 2v11H4a2 2 0 0 1-2-2V6a3 3 0 0 1 3-3h13"/><path d="M16 12h5M17 12h.01"/></svg>',leaderboard:'<svg viewBox="0 0 24 24"><path d="M8 20h8M12 3v17M6 7h12l-1 6H7zM4 20h16"/></svg>',refer:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c.3-3.5 2.2-5.5 5.5-5.5s5.2 2 5.5 5.5M16 7.5a2.7 2.7 0 1 1 0 5.4M17 15c2.3.3 3.5 2 3.7 5"/></svg>',profile:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3-6 8-6s8 2 8 6"/></svg>',notification:'<svg viewBox="0 0 24 24"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>',"message-circle":'<svg viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-12.8 7.3L3 20l1.2-4.4A8.5 8.5 0 1 1 21 11.5Z"/></svg>',checkin:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 9h18M8 14l2 2 5-5"/></svg>',spin:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M21 12h-7M12 21v-7M3 12h7"/></svg>',scratch:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 16 4-5 3 3 3-5"/></svg>',tasks:'<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',quiz:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3M12 17h.01"/></svg>',survey:'<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',target:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',trophy:'<svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/></svg>',watch_ad:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/></svg>'})[name]||'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>';
const featureIcon=(name)=>({spin:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3v6m9 3h-6m-3 9v-6m-9-3h6"/><circle cx="12" cy="12" r="2"/></svg>',quiz:'<svg viewBox="0 0 24 24"><path d="M5 4h14v16H5z"/><path d="m8 12 2.5 2.5L16 9"/></svg>',leaderboard:'<svg viewBox="0 0 24 24"><path d="M4 20h16M7 16V9h3v7m2 0V4h3v12m2 0v-5h3v5"/></svg>',refer:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c.3-3.5 2.2-5.5 5.5-5.5s5.2 2 5.5 5.5M16 7.5a2.7 2.7 0 1 1 0 5.4M17 15c2.3.3 3.5 2 3.7 5"/></svg>',google_play:'<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#34A853" d="M4 3.8v24.4c0 .8.9 1.3 1.6.8L20 16 5.6 3c-.7-.6-1.6 0-1.6.8Z"/><path fill="#4285F4" d="m20 16 5.3-4.8L7 1.2 20 16Z"/><path fill="#FBBC04" d="m20 16 5.3 4.8L7 30.8 20 16Z"/><path fill="#EA4335" d="m25.3 11.2 4.1 2.4c1.1.7 1.1 2.3 0 3l-4.1 2.4L20 16l5.3-4.8Z"/></svg>',upi:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 9h18l-4-4m4 4-4 4" fill="none" stroke="#F28C28" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 23H10l4 4m-4-4 4-4" fill="none" stroke="#138A52" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'})[name]||icon(name);
const navItems=[["home","home","Home"],["wallet","wallet","Wallet"],["leaderboard","leaderboard","Leaderboard"],["refer","refer","Refer"],["profile","profile","Profile"]];
const themeTokens={forest:{primary:"#15803D",dark:"#14532D",tint:"#F0FDF4",sage:"#86B99A",cream:"#F7FCF8",ink:"#173322"},ocean:{primary:"#0369A1",dark:"#0C4A6E",tint:"#F0F9FF",sage:"#7CB9D8",cream:"#F4FAFE",ink:"#102F43"},sunset:{primary:"#C2410C",dark:"#7C2D12",tint:"#FFF7ED",sage:"#FDBA74",cream:"#FFFAF5",ink:"#442315"},lavender:{primary:"#6D28D9",dark:"#4C1D95",tint:"#F5F3FF",sage:"#B9A2E8",cream:"#FAF9FF",ink:"#2E2050"},classic_white_lime:{primary:"#397A35",dark:"#244B35",tint:"#E6EDE1",sage:"#91A98B",cream:"#F8F6ED",ink:"#17291E"},mint_dew:{primary:"#16866B",dark:"#105B4B",tint:"#DFF7ED",sage:"#69B99A",cream:"#F2FCF7",ink:"#124B3C"},sunset_gold:{primary:"#B7791F",dark:"#704718",tint:"#FFF0CF",sage:"#D8A84B",cream:"#FFFAF1",ink:"#633C12"},diamond_mint_cyan:{primary:"#087E9A",dark:"#17445C",tint:"#DDF7FC",sage:"#83CBD8",cream:"#F4FCFF",ink:"#17445C"},emerald_night:{primary:"#087346",dark:"#103E2B",tint:"#D5F0DF",sage:"#247B51",cream:"#F3FBF5",ink:"#103E2B"},ocean_sapphire:{primary:"#1463A5",dark:"#123A63",tint:"#E2F1FF",sage:"#77B7E8",cream:"#F5FAFF",ink:"#163B5C"},rose_quartz:{primary:"#B85D78",dark:"#71364D",tint:"#FCE8EF",sage:"#D99AAF",cream:"#FFF7FA",ink:"#552B3C"},violet_dusk:{primary:"#7040B8",dark:"#3B1F6E",tint:"#F1EAFE",sage:"#A78BFA",cream:"#FAF8FF",ink:"#2F2050"},crimson_flare:{primary:"#B8323E",dark:"#671D2A",tint:"#FDE8E9",sage:"#E17A82",cream:"#FFF7F6",ink:"#521F27"},graphite_aurora:{primary:"#475569",dark:"#1F2937",tint:"#E8EDF4",sage:"#94A3B8",cream:"#F8FAFC",ink:"#1F2937"}};
function applyTheme(preferred){let cached="forest";try{cached=localStorage.getItem("leaf_profile_theme")||"forest"}catch(e){}const equipped=state.profile?.profile?.equipped_theme_id||state.data?.user?.equipped_theme_id,key=preferred||equipped||state.data?.user?.preferences?.profile_theme||cached,t=themeTokens[key]||themeTokens.forest,s=document.documentElement.style;s.setProperty("--forest",t.primary);s.setProperty("--forest-dark",t.dark);s.setProperty("--tint",t.tint);s.setProperty("--sage",t.sage);s.setProperty("--sage-light",t.tint);s.setProperty("--cream",t.cream);s.setProperty("--ink",t.ink);s.setProperty("--border",t.sage+"66");s.setProperty("--theme-primary",t.primary);s.setProperty("--theme-dark",t.dark);s.setProperty("--theme-tint",t.tint);s.setProperty("--theme-accent",t.sage);s.setProperty("--theme-card",t.cream);s.setProperty("--theme-surface",t.cream);document.body.dataset.theme=key;const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=t.cream;}
function header(){const d=state.data;const inner=!navItems.some(x=>x[0]===state.view);return `<header class="topbar"><div style="display:flex;align-items:center;gap:10px">${inner?'<button class="icon-btn" data-action="back" aria-label="Back">‹</button>':''}<button type="button" class="brand brand-home" data-action="brand-home" aria-label="Go to Leaf Earn Home"><img class="brand-full-logo" src="/assets/leaf-earn-brand.webp" alt="Leaf Earn" width="36" height="36"><span>Leaf Earn</span></button></div><div class="top-actions"><button class="coin-pill coin-pill-button" data-tab="wallet" type="button" title="Full balance: ${num(d.wallet.balance)} coins"><span class="coin-icon"><img src="/assets/leaf-coin.webp" alt=""></span><span class="coin-compact">${compactCoins(d.wallet.balance)}</span><small>COINS</small></button><button class="icon-btn inbox-top-btn" data-action="inbox-open" aria-label="Direct Messages · Coming Soon" title="Direct Messages · Coming Soon">${icon("message-circle")}</button><button class="icon-btn" data-action="notifications" aria-label="Notifications">${icon("notification")}${d.unread_notifications?'<i class="dot"></i>':''}</button></div></header>`}
function bottom(){const locked=isNavigationLocked(),profile=state.profile?.profile||{avatar_id:"leaf_striker"};return `<nav class="bottom-nav">${navItems.map(([id,ico,label])=>`<button class="nav-item ${state.tab===id?"active":""}" data-tab="${id}" ${locked?'disabled title="Please wait for cooldown to finish"':""}><span>${id==="profile"?`<span class="nav-profile-avatar">${socialAvatar(profile)}</span>`:featureIcon(ico)}</span>${label}</button>`).join("")}</nav>`}
function screenTitle(title,sub=""){return `<div class="screen-title"><h1>${title}</h1>${sub?'<p>'+sub+'</p>':''}</div>`}
function activityList(rows){if(!rows?.length)return '<div class="empty">◌<b>No activity yet</b>Your coin activity will appear here.</div>';return '<div class="activity-list">'+rows.map(t=>`<div class="activity-row"><div class="activity-label"><div><strong>${esc((t.description||t.type||"Coin activity").replace("Google Play Gift Card · ","Google Play Gift Card · "))}</strong><small>${time(t.created_at)} · ${esc(t.status||"completed")}</small></div></div><span class="${t.amount<0?"amount-minus":"amount-plus"} whitespace-nowrap shrink-0 flex items-center gap-1.5"><img class="coin-ledger-icon" src="/assets/leaf-coin.webp" alt="" width="16" height="16">${t.amount>0?"+":""}${num(t.amount)}</span></div>`).join("")+'</div>'}
function featureCard(id,icon,title,desc,reward,status="Available",disabled=false){return `<button class="earn-card" data-action="open" data-screen="${id}" ${disabled?"disabled":""}><span class="earn-icon">${icon}</span><strong>${title}</strong><small>${desc}</small><span class="reward">${reward} · ${status}</span></button>`}
function checkinStreak(){return Math.max(0,Number(state.data?.current_streak??0)||0)}
function renderHomeDiscovery(d){
 const tasks=(d.tasks||[]).filter(t=>!["pending","approved"].includes(String(t.submission_status||"").toLowerCase())).slice(0,12);
 const taskCards=tasks.map(t=>{
  const category=String(t.category||"");
  const video=/video/i.test(category)||!!t.thumbnail_url;
  const image=t.image_url||t.thumbnail_url;
  const media=image&&/^https:\/\//i.test(image)?'<img src="'+esc(image)+'" alt="" loading="lazy">':'<span class="home-discovery-icon">'+(video?'▶':category==="App Offers"?'▣':category==="Website / Signup"?'↗':'✦')+'</span>';
  return '<button type="button" class="home-discovery-card" data-action="task-open" data-id="'+Number(t.id)+'"><span class="home-discovery-media '+(video?'is-video':'')+'">'+media+(video?'<i class="home-video-play">▶</i>':'')+'</span><strong>'+esc(t.title)+'</strong><span class="home-discovery-meta"><small>'+esc(category)+'</small><b>'+(Number(t.reward_coins)>0?'+'+num(t.reward_coins)+' 🪙':'Info')+'</b></span></button>';
 }).join("");
 const surveyCards=[],cpxLogo=String(d.settings?.cpx_research_logo_url||"").trim();
 if(d.user?.age_verified&&d.settings?.cpx_surveys_enabled)surveyCards.push('<button type="button" class="home-discovery-card" data-action="open" data-screen="surveys"><span class="home-discovery-media" style="width:100%;aspect-ratio:1/1;height:auto;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#fff;border-radius:14px">'+(cpxLogo&&(/^https:\/\//i.test(cpxLogo)||/^data:image\/(webp|png|jpeg);base64,/i.test(cpxLogo))?'<img src="'+esc(cpxLogo)+'" alt="CPX Research" decoding="async" fetchpriority="high" style="display:block;width:100%;height:100%;aspect-ratio:1/1;object-fit:contain;padding:8px;box-sizing:border-box" onerror="console.warn(\'[Leaf Earn] CPX Research logo failed to load\',this.currentSrc||this.src);this.style.display=\'none\';this.nextElementSibling.style.display=\'inline-flex\'"><span class="home-discovery-icon" style="display:none">📊</span>':'<span class="home-discovery-icon">📊</span>')+'</span><strong>CPX Research</strong><span class="home-discovery-meta"><small>Survey Wall</small><b>Earn coins</b></span></button>');
 (d.tasks||[]).filter(t=>t.category==="Survey Wall"&&!t.submission_status).forEach(t=>surveyCards.push('<button type="button" class="home-discovery-card" data-action="task-open" data-id="'+Number(t.id)+'"><span class="home-discovery-media"><span class="home-discovery-icon">▤</span></span><strong>'+esc(t.title)+'</strong><span class="home-discovery-meta"><small>Survey Wall</small><b>Open →</b></span></button>'));
 (d.settings?.offerwall_partners||[]).forEach(p=>{
  if(!p.url||!/^https:\/\//i.test(p.url))return;
  const url=String(p.url).replaceAll("{user_id}",encodeURIComponent(d.user.id));
  surveyCards.push('<a class="home-discovery-card" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer"><span class="home-discovery-media"><span class="home-discovery-icon">▤</span></span><strong>'+esc(p.label||"Survey partner")+'</strong><span class="home-discovery-meta"><small>Survey Wall</small><b>Open ↗</b></span></a>');
 });
 const taskSection=taskCards?'<section class="home-discovery-section"><div class="section-head"><div><h2>🔥 Top Tasks</h2></div><button class="quiet-link" data-action="task-filter" data-category="">View all</button></div><div class="home-discovery-track">'+taskCards+'</div></section>':"";
 return taskSection+'<section class="home-discovery-section"><div class="section-head"><div><h2>📊 Top Surveys</h2></div></div><div class="home-discovery-track">'+(surveyCards.join("")||'<div class="home-discovery-empty">Survey partners are not available for this account right now.</div>')+'</div></section>';
}
function renderHome(){
 const d=state.data,streak=checkinStreak(),cards=[
  ["spin",featureIcon("spin"),"Spin & Win","A little luck, five times daily",Number(d.today.spin_used||0)>=5?"0 tries left":Math.max(0,5-Number(d.today.spin_used||0))+" "+(5-Number(d.today.spin_used||0)===1?"free try":"free tries")+" left",Number(d.today.spin_used||0)>=5?"Already Claimed":"Available"],
  ["scratch",icon("scratch"),"Scratch & Win","Reveal your reward",Number(d.today.scratch_used||0)>=5?"0 cards left":Math.max(0,5-Number(d.today.scratch_used||0))+" "+(5-Number(d.today.scratch_used||0)===1?"free card":"free cards")+" left",Number(d.today.scratch_used||0)>=5?"Already Claimed":"Available"],
  ["quiz",featureIcon("quiz"),"Easy Math Quiz","Solve questions to open your Daily Mystery Box","11 leaves daily"],
  ["refer",featureIcon("refer"),"Refer & Earn","Invite friends and earn 200 coins","200 coins per referral"],
  ["leaderboard",featureIcon("leaderboard"),"Weekly Coin Contest","Compete for weekly rewards","Up to 800 coins"],
  ["achievements",featureIcon("trophy"),"Achievements","Reach goals & claim bonus coins","Up to 2,000 bonus coins"]
 ];
 const nextPackage=[...d.packages].filter(p=>Number(p.coins_required)>Number(d.wallet.balance)).sort((a,b)=>Number(a.coins_required)-Number(b.coins_required))[0]||null;
 const target=Number(nextPackage?.coins_required||0),remaining=Math.max(0,target-Number(d.wallet.balance||0)),progress=target?Math.min(100,Number(d.wallet.balance||0)/target*100):0;
 return `<div class="greeting"><h1>Hello, ${esc(d.user.name)}</h1></div>
 <section class="hero home-hero-compact"><div class="home-hero-layout"><div class="hero-copy"><div class="home-hero-streak">🔥 ${streak} day streak</div><h2>Daily Rewards &amp; Streaks</h2><p>Check in daily, climb the leaderboard &amp; unlock gift cards.</p><button class="btn btn-light ${d.today.checkin_claimed?"hero-reward-claimed":""}" data-action="open" data-screen="checkin">${d.today.checkin_claimed?"Today's reward claimed ✓":"Claim Daily Reward"}</button><div class="contest-home-badge" data-action="open" data-screen="leaderboard">🏆 Weekly Contest · Win up to 800 Coins</div></div><div class="home-hero-gift" aria-hidden="true"><span class="home-hero-gift-emoji">🎁</span></div></div></section>
 <section class="goal-strip goal-strip-link cursor-pointer" data-tab="wallet" role="button" tabindex="0" aria-label="Open Wallet and view your next reward"><div class="goal-top"><span>YOUR NEXT REWARD</span><b>${remaining?num(remaining)+" coins to go":"Reward goal reached"}</b></div><div class="goal-track"><i style="width:${progress}%"></i></div><small>${target?"Next milestone: ₹"+num(nextPackage.value_inr)+" · "+num(target)+" coins":"All listed rewards are unlocked"}</small></section>
 <div class="section-head"><div><h2>Ways to earn</h2></div></div>
 <div class="earn-grid home-earn-grid">${cards.slice(0,2).map(c=>featureCard(...c)).join("")}</div>
 ${renderHomeDiscovery(d)}
 <!-- Legacy Home community and activity sections permanently removed. -->
 <section class="panel seed-box-card"><div class="seed-box-top"><div><div class="eyebrow">DAILY BONUS</div><h2>Daily Mystery Box</h2><p>Collect ${Number(d.settings?.mystery_box?.required_seeds||11)} leaves from quiz answers to unlock a surprise.</p></div><div class="seed-treasure" aria-hidden="true">🎁</div></div><div class="seed-progress-label"><b>${Number(d.engagement?.seed_count||0)} / ${Number(d.settings?.mystery_box?.required_seeds||11)} Leaves Collected</b><span>${d.engagement?.mystery_claimed?"Opened today":Number(d.engagement?.seed_count||0)>=Number(d.settings?.mystery_box?.required_seeds||11)?"Ready to open":"Keep answering quizzes"}</span></div><div class="seed-track"><i style="width:${Math.min(100,Number(d.engagement?.seed_count||0)/Number(d.settings?.mystery_box?.required_seeds||11)*100)}%"></i></div><div class="seed-dots">${Array.from({length:Number(d.settings?.mystery_box?.required_seeds||11)},(_,i)=>'<i class="'+(i<Number(d.engagement?.seed_count||0)?"filled":"")+'">'+leafIconMarkup("home-leaf-node-icon")+'</i>').join("")}</div><button class="btn" data-action="${d.engagement?.mystery_claimed?"mystery-box":Number(d.engagement?.seed_count||0)>=Number(d.settings?.mystery_box?.required_seeds||11)?"mystery-box":"quiz"}" ${d.engagement?.mystery_claimed?"disabled":""}>${d.engagement?.mystery_claimed?"Mystery Box opened today":Number(d.engagement?.seed_count||0)>=Number(d.settings?.mystery_box?.required_seeds||11)?"Unlock Daily Mystery Box →":`Collect all ${Number(d.settings?.mystery_box?.required_seeds||11)} leaves to unlock`}</button><small class="seed-note">Bonus reward: 15–100 gold leaf coins · Once per day</small></section>
 <section class="panel promo-entry home-promo-entry"><div class="eyebrow">BONUS COINS</div><h3>Redeem Promo Code</h3><div class="field"><input id="promo-code-input" maxlength="32" placeholder="Enter your promo code" autocomplete="off" autocapitalize="characters"></div><button class="btn" data-action="promo-apply">Apply code</button></section>
 <div class="section-head home-community-heading"><div><h2>Community bonus</h2></div></div>
 <div class="home-community-list">
 <div class="home-community-row"><div class="home-community-name"><span class="home-telegram-icon"><svg viewBox="0 0 24 24" role="img" aria-label="Telegram"><path d="M21.7 3.4 18.5 20c-.24 1.17-.9 1.46-1.82.91l-5.04-3.72-2.43 2.34c-.27.27-.5.5-1.02.5l.36-5.13 9.34-8.44c.41-.36-.09-.56-.63-.2L5.72 13.42.77 11.87c-1.08-.34-1.1-1.08.23-1.6L20.36 2.8c.9-.34 1.68.2 1.34.6Z" fill="currentColor"/></svg></span><strong>Join Telegram</strong></div>
 ${d.user.telegram_joined?'<button class="btn btn-sm" data-action="telegram-join">Join</button>':state.telegramReady?'<button class="btn btn-sm" data-action="telegram-claim">+ 🪙 10 coins</button>':'<button class="btn btn-sm" data-action="telegram-open">+ 🪙 10 coins</button>'}</div>
 </div>
 <!-- Daily opinion poll removed from Home. -->`;
}
function renderWallet(){
 const d=state.data,upiAvailable=d.settings?.upi_payouts_enabled===true,method=upiAvailable?(state.walletMethod||"google_play"):"google_play",upi=method==="upi";
 return '<section class="wallet-hero wallet-hero-stacked"><div class="wallet-balance-copy"><div class="eyebrow">AVAILABLE BALANCE</div><div class="wallet-total"><img class="wallet-balance-coin" src="/assets/leaf-coin.webp" alt="" width="38" height="38"><strong>'+num(d.wallet.balance)+'</strong></div><p>Gold Leaf Coins</p></div><div class="wallet-coin-stack" aria-hidden="true"><span class="wallet-stack-coin coin-back"><img src="/assets/leaf-coin.webp" alt=""></span><span class="wallet-stack-coin coin-mid"><img src="/assets/leaf-coin.webp" alt=""></span><span class="wallet-stack-coin coin-front"><img src="/assets/leaf-coin.webp" alt=""></span><i class="wallet-stack-sparkle sparkle-one">✦</i><i class="wallet-stack-sparkle sparkle-two">✧</i><i class="wallet-stack-sparkle sparkle-three">✦</i></div></section>'+
 '<div class="wallet-history-actions"><button type="button" class="wallet-history-action" data-action="wallet-history-open" data-history="withdrawals"><span class="wallet-history-action-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM15 3v5h4M9 12h7M9 16h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="wallet-history-action-copy"><strong>Withdrawal History</strong><small>Gift card &amp; UPI requests</small></span><span class="wallet-history-arrow">›</span></button><button type="button" class="wallet-history-action" data-action="wallet-history-open" data-history="coins"><span class="wallet-history-action-icon"><img src="/assets/leaf-coin.webp" alt="" width="26" height="26"></span><span class="wallet-history-action-copy"><strong>Coin History</strong><small>Latest 25 transactions</small></span><span class="wallet-history-arrow">›</span></button></div>'+
 '<div class="section-head"><div><div class="eyebrow">REWARDS &amp; PAYOUTS</div><h2>Choose how to redeem</h2><p>One coin balance. Pick your preferred payout method.</p></div></div>'+
 '<div class="payout-switch"><button data-action="wallet-method" data-method="google_play" class="'+(!upi?"active":"")+'">'+featureIcon("google_play")+' Google Play</button>'+(upiAvailable?'<button data-action="wallet-method" data-method="upi" class="'+(upi?"active":"")+'">'+featureIcon("upi")+' UPI transfer</button>':"")+'</div>'+
 '<div class="package-grid">'+d.packages.filter(p=>(p.payment_method||"google_play")===method).map(p=>'<article class="package-card gift-package"><div class="gift-banner '+(upi?"upi-banner":"play-banner")+'">'+(upi?featureIcon("upi"):'<span class="play-brand-mark">'+featureIcon("google_play")+'</span>')+'<div><strong>'+(upi?"Instant UPI Transfer":"Google Play Gift Card")+'</strong><small>'+(upi?"Fast, direct payout request":"Redeem with a Google Play code")+'</small></div></div><div class="value">₹'+num(p.value_inr)+'</div><p>'+(p.active?(upi||p.inventory_count===null||p.inventory_count>0?"Available for request":"Temporarily unavailable"):"Currently unavailable")+'</p><div class="coins-cost"><img class="coin-ledger-icon" src="/assets/leaf-coin.webp" alt="" width="18" height="18"> '+num(p.coins_required)+' coins</div><button class="btn '+(d.wallet.balance<p.coins_required||!p.active||(!upi&&p.inventory_count===0)?"btn-line":"")+'" data-action="redeem" data-id="'+p.id+'" '+(d.wallet.balance<p.coins_required||!p.active||(!upi&&p.inventory_count===0)?"disabled":"")+'">'+(d.wallet.balance<p.coins_required?"Not enough coins":upi?"Request UPI payout":"Request gift card")+'</button></article>').join("")+'</div>';
}
let leaderboardCountdownTimer=null;
function updateLeaderboardCountdown(){
 const node=document.getElementById("contest-countdown");
 if(!node||!state.leader?.ends_at)return;
 const ms=Math.max(0,new Date(state.leader.ends_at).getTime()-Date.now());
 const days=Math.floor(ms/86400000),hours=Math.floor(ms%86400000/3600000),mins=Math.floor(ms%3600000/60000);
 node.textContent=(days?days+"d ":"")+hours+"h "+mins+"m";
}
async function loadLeaderboard(){
 try{
  const result=await api("/leaderboard?period=contest","GET");
  if(shouldPauseBackgroundRefresh())return;
  state.leader=result;
  if(state.view==="leaderboard"){
   render();
   updateLeaderboardCountdown();
   if(leaderboardCountdownTimer)clearInterval(leaderboardCountdownTimer);
   leaderboardCountdownTimer=setInterval(updateLeaderboardCountdown,60000);
  }
 }catch(e){toast(e.message)}
}
const STARTER_AVATAR_META={leaf_striker:{name:"Leaf Striker",position:"0% 0%"},neon_visor:{name:"Neon Visor",position:"50% 0%"},pitch_ace:{name:"Pitch Ace",position:"100% 0%"},shadow_leaf:{name:"Shadow Leaf",position:"0% 50%"},beat_drop:{name:"Beat Drop",position:"50% 50%"},emerald_blade:{name:"Emerald Blade",position:"100% 50%"},sky_scout:{name:"Sky Scout",position:"0% 100%"},pixel_queen:{name:"Pixel Queen",position:"50% 100%"},mint_spark:{name:"Mint Spark",position:"100% 100%"}};
function avatarVisual(id){const item=STARTER_AVATAR_META[id]||STARTER_AVATAR_META.leaf_striker;const key=STARTER_AVATAR_META[id]?id:"leaf_striker";return '<span class="starter-avatar-art starter-avatar-'+key+'" role="img" aria-label="'+esc(item.name)+'"></span>'}
function socialAvatar(p){return avatarVisual(p?.avatar_id||"leaf_striker")}
const PROFILE_BANNER_IMAGES={obsidian_emerald:"https://i.ibb.co/bgS5yrbq/1795667835163.png",diamond_aurora:"https://i.ibb.co/x8tQgQv4/1795667856660.png",royal_velvet:"https://i.ibb.co/jv3XLsRX/1795667875427.png"};
function profileBannerLayer(id,lazy=false){const src=PROFILE_BANNER_IMAGES[String(id||"")];return src?'<img class="profile-banner-image" src="'+src+'" alt="" aria-hidden="true" loading="'+(lazy?"lazy":"eager")+'" decoding="async">':""}
const CREATOR_BADGE_IMAGE_URL="https://i.ibb.co/Wp30YhZT/1795599530081.png";
function creatorBadgeImage(extraClass=""){return '<img class="creator-badge-image '+extraClass+'" src="'+CREATOR_BADGE_IMAGE_URL+'" alt="Verified Creator" loading="eager" decoding="async">'}
function badgeSprite(id,tier=0,locked=false){const key=String(id||"").replace(/^secret_/,"");if(key==="creator_badge")return '<span class="leaf-badge-wrap creator-badge-art '+(locked?"is-locked":"")+'">'+creatorBadgeImage()+(locked?'<i class="badge-lock" aria-label="Locked">🔒</i>':'')+'</span>';const family=["streak_master","active_legend","spin_virtuoso","scratch_artist","brainiac","mystery_seeker","squad_builder","contest_conqueror","vault_wealth"].includes(key),n=Math.max(0,Math.min(3,Number(tier)||0)),roman={1:"I",2:"II",3:"III"};return '<span class="leaf-badge-wrap '+(family&&n?"tiered tier-"+n:"")+(locked?" is-locked":"")+'"><span class="leaf-badge-sprite badge-art-'+esc(key)+'"></span>'+(locked?'<i class="badge-lock" aria-label="Locked">🔒</i>':family&&n?'<i class="badge-tier-pill">'+roman[n]+'</i>':"")+'</span>'}
function secretBadgeSprite(id,open){return open?badgeSprite(id,0,false):'<span class="leaf-badge-wrap secret-hidden"><span class="secret-question">?</span><i class="badge-lock" aria-label="Locked">🔒</i></span>'}
function prettyBadgeName(id){const key=String(id||"").replace(/^secret_/,"");if(key==="creator_badge")return "Verified Creator";if(key==="diamond_guardian")return "Diamond Guardian";return key.replaceAll("_"," ").replace(/\b\w/g,x=>x.toUpperCase())}
function AvatarWithFrame(p={},size=40){p=p||{};const n=Math.max(1,Number(size)||40),rawFrame=String(p.frame_class||p.current_tier||({bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"})[p.equipped_frame_id]||"bronze").replace(/[^a-z]/g,""),frame=rawFrame;return '<span class="avatar-with-frame social-mini-avatar xp-avatar-frame tier-frame-'+esc(frame)+' sprite-frame sprite-frame-'+esc(frame)+'" style="position:relative;width:'+n+'px;height:'+n+'px;min-width:'+n+'px;min-height:'+n+'px;max-width:'+n+'px;max-height:'+n+'px;flex:0 0 '+n+'px;aspect-ratio:1/1;border-radius:50%;overflow:hidden;--avatar-icon-size:'+Math.round(n*.55)+'px"><span class="avatar-face">'+socialAvatar(p)+'</span></span>'}
function followsYouPill(p){return p.is_followed_by?'<span class="follows-you-pill">Follows you</span>':''}
function socialRow(p){return '<div class="social-user-row"><button class="social-user-main" data-action="open-public-profile" data-username="'+esc(p.username)+'">'+AvatarWithFrame(p,40)+'<span class="social-row-name"><strong>'+esc(p.display_name||"Leaf User")+'</strong><small>'+esc(p.username)+' '+followsYouPill(p)+' · '+(p.creator_badge?'<span class="creator-inline-tag">Verified Creator</span>':esc(({bronze:"BRONZE",silver:"SILVER",gold:"GOLD",diamond:"DIAMOND · DIAMOND KING",emerald:"EMERALD"})[p.current_tier||"bronze"]))+'</small></span></button><button class="btn btn-sm '+(p.is_following?'btn-line':'')+'" data-action="social-follow" data-username="'+esc(p.username)+'">'+(p.is_following?'Following':'Follow')+'</button></div>'}
function renderUserSearch(){const q=state.userSearchQuery||"",rows=state.userSearchResults||[];return '<section class="panel social-search-panel profile-search-panel"><div class="eyebrow">FIND YOUR LEAF CIRCLE</div><div class="profile-search-input-row"><input id="user-search-input" type="search" autocomplete="off" placeholder="Search users by name or @username..." value="'+esc(q)+'"><button type="button" class="profile-search-close" data-action="profile-search-close" aria-label="Close user search">×</button></div><div id="user-search-results">'+(q.length<2?'<small class="xp-hint">Type at least 2 characters to find public profiles.</small>':rows.length?rows.map(socialRow).join(""):'<small class="xp-hint">No matching public profiles found.</small>')+'</div></section>'}
async function searchUsers(q){state.userSearchQuery=q;const target=document.getElementById("user-search-results");if(!target)return;if(q.trim().length<2){state.userSearchResults=[];target.innerHTML='<small class="xp-hint">Type at least 2 characters to find public profiles.</small>';return}target.innerHTML='<small class="xp-hint">Searching public profiles…</small>';try{const result=await api("/social?action=search&q="+encodeURIComponent(q.trim()),"GET");state.userSearchResults=result.results||[];const current=document.getElementById("user-search-results");if(current)current.innerHTML=state.userSearchResults.length?state.userSearchResults.map(socialRow).join(""):'<small class="xp-hint">No matching public profiles found.</small>'}catch(error){const current=document.getElementById("user-search-results");if(current)current.innerHTML='<small class="xp-hint">Search is temporarily unavailable.</small>'}}
async function loadPublicProfile(username,userId=""){
 const key=String(username||"").replace(/^@+/,"").toLowerCase(),id=String(userId||"").trim();
 if(!key&&!id)throw new Error("profile_not_found");
 const endpoint=id?"/social?action=profile&user_id="+encodeURIComponent(id):"/social?action=profile&username="+encodeURIComponent("@"+key);
 const result=await api(endpoint,"GET");
 state.publicProfile=result.profile;
 state.publicProfileUsername=result.profile?.username||"";
 const cacheKey=key||("id:"+id);
 state.publicProfileCache.set(cacheKey,result.profile);
 return result.profile;
}
async function openPublicProfile(username,userId=""){
 try{
  const key=String(username||"").replace(/^@+/,"").toLowerCase(),id=String(userId||"").trim();
  const previous=history.state||{};
  const profile=await loadPublicProfile(key,id);
  const realHandle=String(profile?.username||"").replace(/^@+/,"").toLowerCase();
  state.modal="";state.modalData=null;state.view="public-profile";
  state.publicProfilePrevious=previous.view||"home";
  const historyKey=realHandle||("id:"+id);
  history.pushState({leafEarn:true,leafIndex:(previous.leafIndex||0)+1,view:"public-profile",tab:state.tab,username:profile?.username||"",user_id:profile?.user_id||id},"","#profile/"+encodeURIComponent(historyKey));
  render();
 }catch(error){toast(error.message||"Could not open this profile.")}
}
async function loadInboxCount(){try{const r=await api("/messages?view=inbox","GET");state.inboxUnread=Number(r.unread_count||0);if(state.data&&!shouldPauseBackgroundRefresh())render()}catch(e){}}
async function openInbox(){toast("Direct Messages are coming soon!");}
async function openMessageThread(username){toast("Direct Messages are coming soon!");}
function dmAppearanceKey(){return "leaf_dm_appearance_"+String(state.data?.user?.id||state.session?.id||"account")+"_"+String(state.messageTarget||"").replace(/^@+/,"").toLowerCase()}
function getDmAppearance(){const defaults={theme:"forest",background:"mint"};try{const saved=JSON.parse(localStorage.getItem(dmAppearanceKey())||"{}");return {theme:["forest","ocean","sunset","violet","rose","graphite"].includes(saved.theme)?saved.theme:defaults.theme,background:["mint","paper","night","aurora","linen"].includes(saved.background)?saved.background:defaults.background}}catch(e){return defaults}}
function saveDmAppearance(kind,value){const next={...getDmAppearance(),[kind]:value};try{localStorage.setItem(dmAppearanceKey(),JSON.stringify(next))}catch(e){}state.dmAppearance=next;}
async function openConnections(username,kind){
 try{
  const result=await api("/social?action=connections&username="+encodeURIComponent(username)+"&kind="+encodeURIComponent(kind),"GET");
  state.modal="connections";state.modalData={...result,username};state.connectionModalData=state.modalData;
  const current=history.state||{};
  if(state.view==="public-profile"&&state.publicProfile){
   const key=String(state.publicProfileUsername||username).replace(/^@+/,"").toLowerCase();
   history.pushState({leafEarn:true,leafIndex:(current.leafIndex||0)+1,view:"public-profile",tab:state.tab,username:state.publicProfileUsername,modal:"connections"},"","#profile/"+encodeURIComponent(key)+"/connections");
  }
  render();
 }catch(error){toast(error.message||"Could not load this list.")}
}
async function toggleSocialFollow(username){try{const profile=state.view==="public-profile"&&state.publicProfile?.username===username?state.publicProfile:null;const listItem=state.modalData?.results?.find(x=>x.username===username);const searchItem=(state.userSearchResults||[]).find(x=>x.username===username);const following=profile?profile.is_following:(listItem||searchItem)?.is_following;const result=await api("/social","POST",{action:following?"unfollow":"follow",username});if(profile){state.publicProfile={...profile,is_following:result.is_following,followers:result.followers,following:result.following};state.publicProfileCache.set(String(username).replace(/^@+/,"").toLowerCase(),state.publicProfile);render();return}if(listItem){state.modalData={...state.modalData,results:state.modalData.results.map(x=>x.username===username?{...x,is_following:result.is_following,followers:result.followers,following:result.following}:x)};if(state.modal==="connections")state.connectionModalData=state.modalData;render()}state.userSearchResults=(state.userSearchResults||[]).map(x=>x.username===username?{...x,is_following:result.is_following,followers:result.followers,following:result.following}:x);const box=document.getElementById("user-search-results");if(box)box.innerHTML=state.userSearchResults.map(socialRow).join("");if(state.view==="profile")loadProfile();}catch(error){toast(error.message||"Could not update follow status.")}}
function renderLeaderboard(){
 const l=state.leader;
 if(!l)return screenTitle("Weekly Coin Contest","Loading this week's contest…");
 const ms=Math.max(0,new Date(l.ends_at).getTime()-Date.now()),days=Math.floor(ms/86400000),hours=Math.floor(ms%86400000/3600000),mins=Math.floor(ms%3600000/60000);
 const clock=(days?days+"d ":"")+hours+"h "+mins+"m";
 const entries=Array.isArray(l.entries)?l.entries:[];
 const topEntries=entries.filter(u=>Number(u.rank)<=50);
 const podiumEntries=[1,2,3].map(rank=>topEntries.find(u=>Number(u.rank)===rank)||null);
 const listEntries=topEntries.filter(u=>Number(u.rank)>=4);
 const outsideTop=entries.find(u=>u.is_me&&Number(u.rank)>50);
 const prizeValues={1:800,2:600,3:500};
 const podiumSlot=(u,rank)=>{
  const medal=rank===1?"gold":rank===2?"silver":"bronze",reward=prizeValues[rank];
  if(!u)return '<div class="podium-slot podium-'+medal+' podium-open"><div class="podium-person"><div class="podium-avatar podium-avatar-'+medal+'"><span class="podium-open-icon">＋</span></div><strong>Open Spot</strong><small>Waiting for a player</small><span class="podium-prize">🪙 '+reward+'</span></div><div class="podium-step"><b>#'+rank+'</b><span>Open Spot · '+reward+' coins</span></div></div>';
  const handle=String(u.profile_username||"").trim();
  const name=esc(u.display_name||u.username||"Leaf User"),nameStyle=esc(u.name_style_id||"classic_forest"),avatarSize=rank===1?66:54;
  const crown=rank===1?'<svg class="podium-crown-svg" viewBox="0 0 64 48" role="img" aria-label="Champion crown"><defs><linearGradient id="championGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b0"/><stop offset=".32" stop-color="#f8d56d"/><stop offset=".68" stop-color="#c78a20"/><stop offset="1" stop-color="#fff0a0"/></linearGradient><filter id="championGlow" x="-40%" y="-50%" width="180%" height="200%"><feGaussianBlur stdDeviation="2.4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><path d="M8 13 19 23 31 5l13 18 12-10-5 26H13Z" fill="url(#championGold)" stroke="#fff0a6" stroke-width="1.6" stroke-linejoin="round" filter="url(#championGlow)"/><path d="M13 33h37l-2 7H15Z" fill="#b87918" stroke="#f9df8c" stroke-width="1.3"/><circle cx="8" cy="12" r="3.2" fill="#fff2a6"/><circle cx="31" cy="5" r="3.4" fill="#fff6c4"/><circle cx="56" cy="12" r="3.2" fill="#fff2a6"/><path d="m20 26 11-16 12 16" fill="none" stroke="#fff8d7" stroke-width="1.5" opacity=".85"/></svg>':'';
  return '<div class="podium-slot podium-'+medal+'"><div class="podium-person"><div class="podium-crown">'+crown+'</div><button type="button" class="podium-avatar podium-avatar-'+medal+'" data-action="open-public-profile" data-user-id="'+esc(u.profile_user_id||"")+'" data-username="'+esc(u.profile_username||"")+'">'+AvatarWithFrame({avatar_id:u.avatar_id,frame_class:u.frame_class||u.tier,current_tier:u.tier},avatarSize)+'</button><strong class="name-style-'+nameStyle+'" title="'+name+'">'+name+(u.is_me?' <i>You</i>':'')+'</strong><small>'+(handle?esc(handle):"Username unavailable")+'</small><b class="podium-coins"><img src="/assets/leaf-coin.webp" alt="" width="17" height="17">'+num(u.weekly_coins)+'</b><span class="podium-prize">'+(rank===1?"🏆 ":"")+num(reward)+'</span></div><div class="podium-step"><b>#'+rank+'</b><span>'+(rank===1?"CHAMPION":rank===2?"RUNNER-UP":"THIRD PLACE")+'</span></div></div>';
 };
 const renderRow=u=>{
  const handle=String(u.profile_username||"").trim().replace(/^@+/,"");
  const tierTitles={bronze:"The New Leaf",silver:"Sprout Hustler",gold:"Golden Harvester",diamond:"DIAMOND · DIAMOND KING",emerald:"The Legend"};
  const handleLine=(handle?"@"+esc(handle):"Username unavailable")+" · "+(u.creator_badge?'<span class="creator-inline-tag">Verified Creator</span>':esc(tierTitles[u.tier]||tierTitles.bronze));
  const movement=Number(u.rank_movement||0);
  const movementHtml=movement>0?'<span class="rank-movement rank-up" aria-label="Moved up '+movement+' places">▲ '+movement+'</span>':movement<0?'<span class="rank-movement rank-down" aria-label="Moved down '+Math.abs(movement)+' places">▼ '+Math.abs(movement)+'</span>':'<span class="rank-movement rank-flat" aria-label="No previous rank movement">—</span>';
  return '<button type="button" class="leaderboard-rank-row" data-action="open-public-profile" data-user-id="'+esc(u.profile_user_id||"")+'" data-username="'+esc(u.profile_username||"")+'"><span class="rank-number">#'+u.rank+'</span>'+AvatarWithFrame({avatar_id:u.avatar_id,frame_class:u.frame_class||u.tier},42)+'<span class="rank-player"><strong class="name-style-'+esc(u.name_style_id||"classic_forest")+'">'+esc(u.display_name||u.username||"Leaf User")+(u.is_me?' <i>You</i>':'')+'</strong><small>'+handleLine+'</small></span><span class="rank-score"><b><img src="/assets/leaf-coin.webp" alt="" width="17" height="17">'+num(u.weekly_coins)+'</b>'+movementHtml+'</span></button>';
 };
 const rows=listEntries.map(renderRow).join("");
 const myRank=Number(l.rank||entries.find(u=>u.is_me)?.rank||0);
 const myCoins=Number(l.own_weekly_coins||0);
 const footer=myRank>0?'Your current rank: <b>#'+myRank+'</b>':'Your weekly coins: <b>'+num(myCoins)+' / 100</b> to qualify';
 const prizeRows=[["#1","800"],["#2","600"],["#3","500"],["#4–#10","300 each"],["#11–#25","200 each"],["#26–#50","100 each"]];
 return '<main class="leaderboard-screen">'+screenTitle("Weekly Leaderboard","Climb the ranks. Earn your place.")+
 '<section class="leaderboard-podium-card"><div class="podium-card-top"><span class="podium-live-pill"><i></i> WEEKLY LIVE</span><span class="podium-countdown">Time remaining: <b id="contest-countdown">'+clock+'</b></span><button type="button" class="podium-prizes-link" data-action="contest-prizes">View All Prizes (#1–#50) ↗</button></div><div class="podium-heading"><span>THIS WEEK’S TOP PLAYERS</span><h2>Champions Circle</h2></div><div class="podium-stage">'+podiumSlot(podiumEntries[1],2)+podiumSlot(podiumEntries[0],1)+podiumSlot(podiumEntries[2],3)+'</div></section>'+
 '<section class="leaderboard-standings-card"><div class="leaderboard-list-head"><div><span class="eyebrow">THE CHASE</span><h2>Weekly Standings</h2></div><span>'+num(l.total||0)+' players</span></div><div class="leaderboard-list-sub">Ranks #4–#50 · Updated from qualified weekly scores</div>'+
 (rows||'<div class="leaderboard-empty"><span>🌱</span><b>The next spots are waiting</b><small>Earn 100 Gold Leaf Coins this week to auto-join the contest.</small></div>')+
 (outsideTop?'<div class="leaderboard-outside-note">Your position is outside the top 50. Current rank: #'+myRank+'</div>':'')+'</section>'+
 '<div class="leaderboard-progress-bar"><span><img src="/assets/leaf-coin.webp" alt="" width="20" height="20"></span><span>'+footer+'</span><small>'+(myRank>0?"IN THE RACE":"AUTO-ENTRY AT 100")+'</small></div></main>';
}
function renderRefer(){
 const d=state.data,code=String(d.user.referral_code||"").toUpperCase(),url="https://leaf-earn.hatchable.site/download?ref="+encodeURIComponent(code);
 const qualified=d.referrals.filter(x=>["qualified","completed","rewarded"].includes(x.status)).length;
 const rewarded=d.referrals.filter(x=>!!x.reward_key||x.status==="rewarded").length;
 const pending=d.referrals.filter(x=>!x.reward_key&&x.status!=="rewarded").length;
 const milestones=[[3,100],[10,400],[25,1000],[50,2000]],next=milestones.find(([goal])=>qualified<goal)||milestones[3],target=next[0],left=Math.max(0,target-qualified);
 const waText="Join me on Leaf Earn and claim 50 bonus coins on signup! I earn 200 coins after your 3 daily check-ins. Download here: "+url;
 return `${screenTitle("Refer & earn","")}
 <section class="ref-hero ref-hero-compact">
  <div class="ref-coin-glow"><img src="/assets/leaf-coin-gold.webp" alt="Gold Leaf Coin"></div>
  <h2>Invite Friends, Earn 200 Coins</h2>
  <div class="ref-split-rewards"><div><small>YOU GET</small><strong><img src="/assets/leaf-coin.webp" alt=""> 200 Coins</strong><em>After friend's 3 daily check-ins</em></div><div><small>FRIEND GETS</small><strong><img src="/assets/leaf-coin.webp" alt=""> 50 Coins</strong><em>Instant on signup</em></div></div>
  <div class="ref-code-label">YOUR INVITE CODE</div>
  <div class="ref-code-row"><strong>${esc(code)}</strong><button class="ref-code-copy" data-action="copy-code">Copy</button></div>
  <div class="ref-actions ref-actions-compact"><a class="ref-whatsapp-btn" href="https://wa.me/?text=${encodeURIComponent(waText)}" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path fill="currentColor" d="M20.5 3.5A11.8 11.8 0 0 0 12.1 0C5.6 0 .3 5.3.3 11.8c0 2.1.6 4.1 1.6 5.9L.2 24l6.5-1.7a11.8 11.8 0 0 0 5.4 1.3h.1c6.5 0 11.8-5.3 11.8-11.8 0-3.1-1.2-6.1-3.5-8.3ZM12.1 21.6h-.1a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.8 1 1-3.7-.2-.4a9.8 9.8 0 1 1 8.5 4.7Zm5.4-7.3c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.2-.2.3-.8.9-1 1.1-.2.2-.4.2-.7.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.5-1.7-1.7-2-.2-.3 0-.5.1-.6l.5-.6c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5 0-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 1.9-1.3.2-.7.2-1.2.1-1.3-.1-.1-.3-.2-.6-.4Z"/></svg> Share on WhatsApp</a><button class="ref-more-btn ref-copy-link-btn" data-action="copy-link" aria-label="Copy invite link" title="Copy invite link"><span>↗</span><small>Copy Link</small></button></div>
 </section>
 <div class="ref-stats"><div class="stat-card"><small>Invites Sent</small><strong>${d.referrals.length}</strong></div><div class="stat-card"><small>Qualified</small><strong>${qualified}</strong></div><div class="stat-card"><small>Rewards Credited</small><strong>${rewarded}</strong></div></div>
 <section class="panel ref-milestone-card"><div class="ref-milestone-head"><div><div class="eyebrow">INVITE MILESTONES</div><h3>Bonus rewards</h3></div><b>${qualified} qualified</b></div>
  <div class="ref-stepper">${milestones.map(([goal,reward])=>'<div class="ref-node '+(qualified>=goal?'reached':'')+'"><span>'+(qualified>=goal?'✓':goal)+'</span><b>'+goal+' Friends</b><small>+'+num(reward)+'</small></div>').join("")}</div>
  <div class="ref-progress-track"><i style="width:'+Math.min(100,qualified/target*100)+'%"></i></div><div class="ref-progress-caption">${qualified} / ${target} qualified friends · ${left} to go</div>
 </section>
 <section class="panel ref-how-strip"><div class="eyebrow">HOW IT WORKS</div><div class="ref-how-grid"><div><span>↗</span><b>1. Share Link</b></div><div><span>＋</span><b>2. Friend Joins</b></div><div><span>✓</span><b>3. 3 Check-ins = 200 Coins</b></div></div></section>
 <div class="section-head ref-activity-heading"><div><h2>Your invite activity</h2><p>${pending} pending · ${rewarded} rewarded</p></div></div>
 <div class="panel ref-history">${d.referrals.length?d.referrals.map(r=>{const done=!!r.reward_key||r.status==="rewarded";return '<div class="activity-row"><div><strong>'+esc(r.referred_username||"New member")+'</strong><small style="display:block">'+date(r.created_at)+' · '+Math.min(3,Number(r.checkin_days||0))+'/3 days</small></div><span class="ref-status-pill '+(done?"rewarded":"pending")+'">'+(done?"Rewarded":"Pending")+'</span></div>'}).join(""):'<div class="empty">Your first invite starts here. Share your code to see activity.</div>'}</div>
 <div class="notice" style="margin-top:12px">Referral rewards are subject to eligibility checks. Self-referrals and duplicate accounts are not eligible.</div>`;
}
function renderProfile(){
 const g=state.profile,pg=g&&g.profile,stats=g&&g.stats||{},defs=g&&g.badge_definitions||[],badgeRows=g&&g.badges||[];
 if(!pg)return '<div class="profile-page-heading"><h1>Your Leaf Profile</h1></div><div class="panel"><div class="loading">Loading profile…</div><button class="btn btn-line" data-action="profile-retry">Refresh profile</button></div>';
 const tier=pg.current_tier||"bronze",frame=({bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"})[pg.equipped_frame_id]||tier;
 const badgeMap=new Map(badgeRows.map(x=>[x.badge_family_id,x]));
 const unlockedCount=badgeRows.filter(x=>Number(x.current_tier)>0).length;
 const progress=(value,goal)=>Math.max(0,Math.min(100,Number(goal)?Number(value||0)/Number(goal)*100:100));
 const badgeCards=defs.map(def=>{const b=badgeMap.get(def.id)||{current_tier:0,progress_value:0};const tierNo=Number(b.current_tier||0),goal=def.thresholds[Math.min(tierNo,2)],pct=tierNo>=3?100:progress(b.progress_value,goal),title=tierNo?def.titles[tierNo-1]:"Locked";return '<article class="xp-badge-card tier-'+tierNo+'">'+badgeSprite(def.id,tierNo,tierNo===0)+'<div class="xp-badge-copy"><b>'+esc(def.name)+'</b><span>'+esc(title)+'</span><small>'+num(b.progress_value||0)+' / '+num(goal||def.thresholds[2])+'</small><div class="xp-progress"><i style="width:'+pct+'%"></i></div></div></article>'}).join("");
 const secretDefs=[["first_sprout","Complete your profile setup"],["early_pioneer","Joined during Leaf Earn’s first 30 days"],["all_rounder","Balance four core activities on five days"],["emerald_legend","Unlock the Emerald tier"],["profile_stylist","Set your style and pin three badges"],["curious_explorer","Explore every core section"],["perfect_week","Complete a seven-day activity streak"],["comeback_leaf","Return after a long break"],["hidden_treasure","Unlock Tier I in six core badge families"],["idea_innovator","A team-awarded achievement"],["bug_hunter","A team-awarded achievement"]];
 const secretCards=secretDefs.map(([id])=>{const b=badgeMap.get("secret_"+id),open=!!b&&Number(b.current_tier)>0,pct=open?100:Math.max(0,Math.min(95,Number(b&&b.progress_value||0)));return '<article class="xp-secret-card '+(open?"unlocked":"")+'">'+secretBadgeSprite(id,open)+'<b>'+(open?prettyBadgeName(id):"???")+'</b><small>'+(open?"Secret badge unlocked":"Secret badge · Keep exploring")+'</small><div class="xp-progress"><i style="width:'+pct+'%"></i></div></article>'}).join("");
 const banner=pg.profile_banner_id||"soft_mint_wave",nameStyle=pg.name_style_id||"classic_forest",streak=Number(stats.current_streak??stats.streak_days??0);
 const creatorPill=pg.creator_badge?'<span class="xp-creator-unlocked-pill">✓ Verified Creator · All Tiers Unlocked</span>':'';
 return '<div class="profile-page-heading"><h1>Your Leaf Profile</h1><div class="profile-heading-actions"><button type="button" class="profile-round-action" data-action="profile-search-toggle" aria-label="Find your Leaf Circle" title="Find your Leaf Circle">🔍</button><button type="button" class="profile-round-action" data-action="open" data-screen="settings" aria-label="Settings" title="Settings">⚙️</button></div></div>'+(state.userSearchOpen?renderUserSearch():"")+
 '<section class="xp-instagram-profile profile-card-theme-'+esc(pg.equipped_theme_id||"classic_white_lime")+'"><div class="xp-profile-cover banner-'+esc(banner)+'">'+profileBannerLayer(banner)+'</div><div class="xp-profile-main"><div class="xp-profile-avatar-stage">'+AvatarWithFrame({avatar_id:pg.avatar_id,frame_class:frame,current_tier:tier},84)+'</div><h2 class="xp-profile-display-name name-style-'+esc(nameStyle)+'">'+esc(pg.display_name)+'</h2><div class="xp-profile-handle">@'+esc(String(pg.username||"").replace(/^@/,""))+'</div>'+creatorPill+(pg.bio?'<p class="xp-profile-bio">'+esc(pg.bio)+'</p>':'')+'<small class="xp-profile-streak">🔥 '+num(streak)+' day streak · Member since '+date(state.profile?.account?.created_at)+'</small>'+(stats.weekly_rank?'<span class="xp-weekly-rank-pill">🏆 Rank #'+num(stats.weekly_rank)+'</span>':'')+'</div></section>'+
 '<div class="xp-instagram-metrics"><div><b>'+num(stats.lifetime_xp)+'</b><small>Leaf XP</small></div><div><b>'+num(unlockedCount)+'</b><small>Badges</small></div><button data-action="open-connections" data-kind="followers" data-username="'+esc(pg.username)+'"><b>'+num(pg.followers||0)+'</b><small>Followers</small></button><button data-action="open-connections" data-kind="following" data-username="'+esc(pg.username)+'"><b>'+num(pg.following||0)+'</b><small>Following</small></button></div>'+
 '<div class="xp-profile-primary-actions"><button class="btn xp-edit-profile-btn" data-action="edit-profile">Edit Profile</button><button class="xp-profile-chat-btn" data-action="profile-dm-soon" aria-label="Direct messages" title="Direct messages">💬</button></div>'+
 '<section class="panel xp-achievements xp-profile-badges"><div class="xp-badge-tabs"><button type="button" class="'+(state.profileBadgeTab!=="secret"?"active":"")+'" data-action="profile-badges-tab" data-badge-tab="achievements" aria-pressed="'+(state.profileBadgeTab!=="secret"?'true':'false')+'">Achievements</button><button type="button" class="'+(state.profileBadgeTab==="secret"?"active":"")+'" data-action="profile-badges-tab" data-badge-tab="secret" aria-pressed="'+(state.profileBadgeTab==="secret"?'true':'false')+'">Secret Badges</button></div><div class="xp-badge-grid '+(state.profileBadgeTab==="secret"?'hidden':'')+'">'+badgeCards+'</div><div class="xp-secret-grid '+(state.profileBadgeTab==="secret"?'':'hidden')+'">'+secretCards+'</div></section>';
}
function renderSettings(){
 const g=state.profile,pg=g&&g.profile,account=g&&g.account;
 if(!pg)return '<div class="profile-page-heading"><h1>Settings</h1></div><div class="panel"><div class="loading">Loading settings…</div><button class="btn btn-line" data-action="profile-retry">Refresh settings</button></div>';
 const p=pg.privacy_settings||{},n=pg.notification_settings||{};
 const toggle=(group,key,label,value,ico)=>'<label class="xp-clean-setting-row"><span class="xp-setting-icon">'+ico+'</span><span class="xp-setting-label">'+label+'</span><span class="xp-switch"><input type="checkbox" data-setting-group="'+group+'" data-setting-key="'+key+'" '+(value?'checked':'')+'><i></i></span></label>';
 const link=(label,ico,action,screen)=>'<button class="xp-clean-setting-row xp-clean-link" data-action="'+action+'" '+(screen?'data-screen="'+screen+'"':'')+'><span class="xp-setting-icon">'+ico+'</span><span class="xp-setting-label">'+label+'</span><span class="xp-setting-chevron">›</span></button>';
 const blocked=(state.blockedUsers||[]).length?state.blockedUsers.map(u=>'<div class="xp-blocked-user"><span>'+esc(u.display_name||u.username||"Leaf user")+' <small>'+esc(u.username||"")+'</small></span><button data-action="dm-unblock" data-username="'+esc(u.username||"")+'">Unblock</button></div>').join(""):'<div class="xp-settings-empty">No blocked users</div>';
 return '<div class="profile-page-heading"><h1>Settings</h1></div>'+
 '<section class="xp-settings-summary"><div class="xp-settings-avatar">'+AvatarWithFrame({avatar_id:pg.avatar_id,frame_class:({bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"})[pg.equipped_frame_id]||pg.current_tier||"bronze",current_tier:pg.current_tier||"bronze"},48)+'</div><div class="xp-settings-identity"><b>'+esc(pg.display_name||"Leaf Earn Member")+'</b><span>'+esc(account&&account.email||"")+'</span><small>Member since '+date(account&&account.created_at)+'</small></div><button class="xp-settings-edit" data-action="edit-profile" aria-label="Edit profile">✎</button></section>'+
 '<section class="xp-settings-group"><h3>App Update</h3><div class="xp-clean-setting-row"><span class="xp-setting-icon">⬇️</span><span class="xp-setting-label">Leaf Earn v1.1</span><a class="xp-settings-download" href="https://github.com/sycogreen/leaf-earn-android/releases/latest/download/LEAF-EARN.apk" target="_blank" rel="noopener noreferrer">Download APK</a></div></section>'+
 '<section class="xp-settings-group"><h3>Privacy &amp; Visibility</h3>'+toggle("privacy","is_public","Public profile",p.is_public!==false,"🌐")+toggle("privacy","show_on_leaderboard","Show display name on leaderboard",p.show_on_leaderboard!==false,"🏆")+toggle("privacy","show_featured_badges","Show featured badges",p.show_featured_badges!==false,"🏅")+toggle("privacy","show_profile_id","Show full Profile ID",p.show_profile_id===true,"🪪")+'<div class="xp-clean-setting-row"><span class="xp-setting-icon">💬</span><span class="xp-setting-label">Direct message privacy</span><span class="xp-coming-soon">Coming Soon</span></div>'+link("Blocked users","🚫","blocked-users-toggle")+'<div class="xp-blocked-list" '+(state.showBlockedUsers?'':'hidden')+'>'+blocked+'</div></section>'+
 '<section class="xp-settings-group"><h3>Notifications</h3>'+toggle("notification","checkin","Daily check-in",n.checkin!==false,"📅")+toggle("notification","achievements","Achievements",n.achievements!==false,"🏅")+toggle("notification","contest","Weekly contest",n.contest!==false,"🏆")+toggle("notification","referrals","Referrals",n.referrals!==false,"🌱")+toggle("notification","redemptions","Redemptions",n.redemptions!==false,"🎁")+toggle("notification","security","Security alerts",n.security!==false,"🛡️")+'</section>'+
 '<section class="xp-settings-group"><h3>Security &amp; Support</h3>'+link("Manage passkey on this device","🔐","passkey")+link("Terms & Conditions","📄","open","terms")+link("Privacy Policy","🔒","open","privacy")+link("Help & Support","💬","open","support")+link("About Leaf Earn","ℹ️","open","about")+link("Report a Bug","🐞","open","report")+link("Suggest an Idea","💡","open","suggest")+'</section>'+
 '<section class="xp-settings-account-actions"><button data-action="signout">Sign out on this device</button><button data-action="delete-account">Request account deletion</button></section>';
}

function renderBugReportScreen(){
 return screenTitle("Report a Bug","Tell the Leaf Earn team what happened.")+'<section class="panel report-problem-card"><form id="bug-report-form"><div class="field"><label for="bug-report-subject">Subject</label><input id="bug-report-subject" name="subject" maxlength="120" required placeholder="Briefly describe the problem"></div><div class="field"><label for="bug-report-description">Describe the issue</label><textarea id="bug-report-description" name="description" rows="5" maxlength="3000" required placeholder="What happened? Which screen or action were you using?"></textarea></div><div class="field"><label for="bug-report-screenshots">Screenshots (optional)</label><input id="bug-report-screenshots" type="file" accept="image/*" multiple><small>Up to 3 screenshots. Images are resized before upload.</small><div id="bug-screenshot-previews" style="display:flex;flex-wrap:wrap;gap:10px;margin-top:10px"></div></div><button class="btn" type="submit">Submit Report</button></form></section>';
}
function renderSuggestionScreen(){
 return screenTitle("Suggest an Idea","Share an improvement you would like to see in Leaf Earn.")+'<section class="panel"><form id="suggestion-form"><div class="field"><label for="suggestion-title">Suggestion title</label><input id="suggestion-title" name="title" maxlength="120" required placeholder="A short title for your idea"></div><div class="field"><label for="suggestion-description">Describe your idea</label><textarea id="suggestion-description" name="description" rows="5" maxlength="3000" required placeholder="Tell us what you would improve and how it could work…"></textarea></div><button class="btn" type="submit">Send Suggestion</button></form></section>';
}

function renderNotifications(){
 const ns=state.data.notifications||[],filter=state.notificationFilter||"all";const displayLeafTerminology=v=>String(v||"").replace(/\bseeds\b/gi,"leaves").replace(/\bseed\b/gi,"leaf");
 const category=n=>{const t=(String(n.type||"")+" "+String(n.title||"")+" "+String(n.body||"")).toLowerCase();if(/contest|weekly|champion|leaderboard|rank|position/.test(t))return "contests";if(/reward|coin|promo|survey|gift|redemption|referral|seed|leaf|bonus|credit/.test(t))return "rewards";return "all"};
 const filtered=filter==="all"?ns:ns.filter(n=>category(n)===filter);
 const icon=n=>{const t=(String(n.type||"")+" "+String(n.title||"")+" "+String(n.body||"")).toLowerCase();const svg=body=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+body+'</svg>';const bell=svg('<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>');if(/admin|announcement|announc|broadcast|notice from team/.test(t))return [svg('<path d="m3 11 18-5v12L3 13v-2Z"/><path d="M11 15 13 21h3l-2-7M5 14l1 5h3l-1-5"/>'),"announcement"];if(/contest/.test(t)&&/(dropped|drop|behind|fell|decreas|down in rank)/.test(t))return [svg('<path d="M3 5v14h18"/><path d="m6 9 4 3 4-4 5 6"/><path d="M15 14h4v-4"/>'),"rank"];if(/withdraw|redemption|gift.?card|payout|payment|rejected|approved|receipt/.test(t))return [svg('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h4M17 14v3M15.5 15.5h3"/>'),"redemption"];if(/weekly contest prize won|weekly contest prize credited|rank\s*#?1|contest.*(won|prize|credited)|referral|referred|invite|referrer/.test(t))return [svg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/>'),"contest"];if(/promo|coupon|gift|mystery box|bonus|ticket/.test(t))return [svg('<path d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8M3 7h18v5H3zM12 7v14M12 7H8.5a2.5 2.5 0 1 1 2.5-2.5V7Zm0 0h3.5A2.5 2.5 0 1 0 13 4.5V7Z"/>'),"promo"];if(/survey|cpx|task|coin|reward|credit|daily check.?in|check.?in|spin|scratch|quiz|earned|gold leaf coins?/.test(t))return ['<img src="/assets/leaf-coin-gold.webp" alt="" width="26" height="26" style="display:block;width:26px;height:26px;object-fit:contain">',"coin"];if(/contest|weekly|champion|leaderboard|rank|position/.test(t))return [svg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/>'),"contest"];if(/notification|push|device|enabled|account|profile|security|login|update|welcome|system/.test(t))return [bell,"system"];return [bell,"system"]};
 const body=n=>esc(displayLeafTerminology(n.body||"")).replace(/([+]?\d[\d,]*\s*(?:gold\s+leaf\s+coins?|coins?))/gi,'<strong class="notification-coin-highlight">$1</strong>');
 const filters=[["all","All"],["rewards","Rewards"],["contests","Contests"]];
 return `${screenTitle("Notifications","Stay up to date with your Leaf Earn activity.")}<div class="notification-toolbar"><button class="notification-read-all" data-action="read-all">✓ Mark all as read</button></div><nav class="notification-filters" aria-label="Notification categories">${filters.map(([id,label])=>'<button type="button" class="notification-filter '+(filter===id?'active':'')+'" data-action="notification-filter" data-filter="'+id+'" aria-pressed="'+(filter===id)+'">'+label+'</button>').join("")}</nav><section class="notification-list">${filtered.length?filtered.map(n=>{const [glyph,kind]=icon(n);return `<button class="notification-card ${n.is_read?"is-read":"is-unread"}" data-action="read-notice" data-id="${n.id}" data-path="${esc(n.deep_link||n.target_route||n.link_path||"/")}"><span class="notification-icon-badge ${kind}">${glyph}</span><span class="notification-card-copy"><strong>${esc(displayLeafTerminology(n.title))}</strong><small class="notification-body">${body(n)}</small><small class="notification-time">${time(n.created_at)}</small></span>${n.is_read?"":'<i class="notification-unread-dot" aria-label="Unread"></i>'}</button>`}).join(""):ns.length?'<div class="notification-empty">No notifications in this category yet.</div>':'<div class="notification-empty">🔔<b>All caught up</b>You don’t have any notifications yet.</div>'}</section>`;
}
function renderCheckin(){
 const d=state.data,streak=checkinStreak(),claimed=!!d.today.checkin_claimed,rewards=Array.isArray(d.settings?.checkin_rewards)?d.settings.checkin_rewards:[],cycleDay=streak>0?((streak-1)%7)+1:0,activeIndex=claimed?Math.max(0,cycleDay-1):streak%7;
 const dayCard=(v,i)=>{const done=claimed?i<=activeIndex:i<activeIndex,active=!claimed&&i===activeIndex,locked=!done&&!active;return `<article class="checkin-reward-card ${done?"is-claimed":active?"is-active":"is-locked"} ${i===6?"is-jackpot":""}"><span class="checkin-day-label">DAY ${i+1}</span>${done?'<span class="checkin-state-icon" aria-label="Claimed">✓</span>':active?'<span class="checkin-claim-pill">CLAIM</span>':'<span class="checkin-lock" aria-label="Locked">🔒</span>'}<strong class="checkin-reward-value">${num(v)} <small>coins</small></strong>${i===6?'<span class="checkin-jackpot-art" aria-hidden="true">🎁</span>':""}</article>`};
 return `${screenTitle("Daily Check-in","Build your streak. Collect your Gold Leaf Coins.")}<section class="checkin-hero"><div class="checkin-hero-copy"><span class="checkin-streak-pill">🔥 ${streak} Day Streak</span><h2>${claimed?"Streak secured!":"Your next reward awaits"}</h2><p>${claimed?'<span id="checkin-countdown">Next reward in 00:00:00</span>':"Show up today and keep your streak growing."}</p></div><div class="checkin-hero-art" aria-hidden="true"><span class="checkin-gift-glow">✦</span><img src="/assets/leaf-coin-gold.webp" alt="" width="86" height="86"><span class="checkin-hero-spark">✧</span></div></section><section class="checkin-rewards-section"><div class="checkin-section-heading"><div><span class="eyebrow">YOUR REWARD PATH</span><h2>7-Day Streak Rewards</h2></div><span class="checkin-cycle-tag">DAY ${activeIndex+1} OF 7</span></div><div class="checkin-reward-grid">${rewards.slice(0,6).map((v,i)=>dayCard(v,i)).join("")}${rewards.length>6?dayCard(rewards[6],6):""}</div><p class="checkin-rule-note">Rewards repeat every seven consecutive days. Missed days restart your streak.</p><button class="btn checkin-claim-cta" data-action="claim-daily" ${claimed?"disabled":""}>${claimed?"✓ Claimed • Come back tomorrow":"Check In Now!"}</button><button type="button" class="checkin-history-pill" data-action="checkin-history-open"><span class="checkin-history-icon">↻</span> Check-in History <span class="checkin-history-arrow">›</span></button></section>`;
}
function renderSpin(){
 const d=state.data,used=Math.min(5,Math.max(0,Number(d.today.spin_used)||0)),limit=5,left=limit-used;
 const wheelValues=[1,5,10,15,20,30],colors=["var(--theme-primary)","#FFFFFF","var(--theme-primary)","#FFFFFF","var(--theme-primary)","#FFFFFF"];
 return `${screenTitle("Spin & Win")}<div class="spin-stage"><div class="spin-attempts spin-daily"><span>${left} Spins Left Today</span><b class="spin-slot-row">${Array.from({length:5},(_,i)=>'<i class="spin-slot '+(i<left?'filled':'hollow')+'"></i>').join('')}</b></div><div class="wheel-wrap"><div class="wheel-pointer"></div><div class="wheel" id="spin-wheel" style="background:none;border:0;box-shadow:none;transform:rotate(${Number(state.currentRotation)||0}deg)"><svg class="leaf-wheel-svg" viewBox="0 0 260 260" width="260" height="260" role="img" aria-label="Six-segment prize wheel">${wheelValues.map((v,i)=>{const angle=60,start=-90+i*angle,a=start*Math.PI/180,b=(start+angle)*Math.PI/180,x1=130+130*Math.cos(a),y1=130+130*Math.sin(a),x2=130+130*Math.cos(b),y2=130+130*Math.sin(b),mid=(start+angle/2)*Math.PI/180,iconX=130+59*Math.cos(mid),iconY=130+59*Math.sin(mid),tx=130+91*Math.cos(mid),ty=130+91*Math.sin(mid);let labelRotation=mid*180/Math.PI;if(labelRotation>90||labelRotation< -90)labelRotation+=180;return '<path d="M130 130 L'+x1+' '+y1+' A130 130 0 0 1 '+x2+' '+y2+' Z" fill="'+colors[i]+'" stroke="#FFFFFF" stroke-width="2.5"/><image href="/assets/leaf-coin-gold.webp" x="'+(iconX-9)+'" y="'+(iconY-9)+'" width="18" height="18" preserveAspectRatio="xMidYMid meet"/><text x="'+tx+'" y="'+ty+'" transform="rotate('+labelRotation+' '+tx+' '+ty+')" text-anchor="middle" dominant-baseline="middle" font-size="15" font-weight="900" fill="'+(i%2===0?'#FFFFFF':'var(--theme-dark)')+'" style="paint-order:stroke;stroke:'+(i%2===0?'var(--theme-primary)':'#FFFFFF')+';stroke-width:1.4px;stroke-linejoin:round">'+v+'</text>';}).join("")}</svg></div><button type="button" class="wheel-center-badge" id="spin-center-button" data-action="spin" aria-label="Spin the prize wheel" ${used>=limit||state.spinInProgress?"disabled":""}><span>SPIN</span></button></div><button class="btn spin-now" id="spin-button" data-action="spin" ${used>=limit||state.spinInProgress?"disabled":""}>${used>=limit?"Daily Spins Complete":"Spin Now ("+(limit-used)+" Left)"}</button><!-- no ad cooldown or reset timer UI --></div><!-- Spin history removed from this screen. --><!-- Spin history list intentionally removed. --><!-- Spin odds are published under Profile > Terms & Rules. -->`;
}
function renderScratch(){
 const used=Math.min(5,Math.max(0,Number(state.data.today.scratch_used)||0)),left=5-used;
 return `${screenTitle("Scratch & Win")}<div class="scratch-stage"><div class="spin-attempts spin-daily scratch-daily"><span>${left} Cards Left Today</span><b class="spin-slot-row">${Array.from({length:5},(_,i)=>'<i class="spin-slot '+(i<left?'filled':'hollow')+'"></i>').join('')}</b></div><div class="scratch-card scratch-premium" id="scratch-card"><div class="scratch-card-back"><div class="scratch-emblem"><img src="/assets/leaf-coin-gold.webp" alt="Gold Leaf Coin"></div><div id="scratch-result"><strong>YOUR REWARD</strong><p>Gold Leaf Coins</p></div><div class="scratch-prompt">✨ Scratch Here to Reveal</div></div><canvas id="scratch-canvas" class="scratch-canvas" aria-label="Scratch the foil to reveal your reward"></canvas></div><button class="btn spin-now scratch-reveal-button" data-action="scratch" ${used>=5?"disabled":""}>${used>=5?"All Cards Used Today":"Reveal Card ("+left+" Left)"}</button></div>`;
}
function renderOfferwallPartners(){
 const partners=state.data.settings.offerwall_partners||[];
 if(!partners.length)return "";
 const cards=partners.map(partner=>{const url=String(partner.url||"").replaceAll("{user_id}",encodeURIComponent(state.data.user.id));return "<a class=\"activity-row offerwall-partner-link\" href=\""+esc(url)+"\" target=\"_blank\" rel=\"noopener noreferrer\"><span><strong>"+esc(partner.label)+"</strong><small>Partner offers and surveys ↗</small></span><b>Open</b></a>"}).join("");
 return "<section class=\"panel offerwall-partner-list\"><div class=\"eyebrow\">PARTNER OFFERWALLS</div><h3>Offers &amp; Surveys</h3><p>Open a partner offer wall to browse available activities.</p>"+cards+"</section>";
}
function renderCpaleadPanel(){return "";}
function openCpaleadOfferwall(){return;}
function renderTasks(category=""){
 const tasks=state.data.tasks.filter(t=>!category||t.category===category);
 const cats=["All","YouTube / Video Watch","Other Video Platform","App Offers","Website / Signup","Survey Wall"];
 const statusLabel=s=>({pending:"Pending Verification",approved:"Completed",rejected:"Rejected"})[s]||String(s).replaceAll("_"," ");
 return `${screenTitle(category||"Task marketplace","Only submit legitimate, policy-compliant activity. Rewards need verification.")}<div class="tabs">${cats.map(c=>`<button data-action="task-filter" data-category="${c==="All"?"":c}" class="${(category||"")=== (c==="All"?"":c)?"active":""}">${c}</button>`).join("")}</div><div class="panel">${tasks.length?tasks.map(t=>`<div class="activity-row" style="align-items:flex-start"><div style="flex:1"><div style="display:flex;gap:7px;align-items:center;flex-wrap:wrap"><strong>${esc(t.title)}</strong><span class="tag neutral">${esc(t.category)}</span></div><p style="margin:5px 0;color:var(--muted);font-size:11px;line-height:1.45">${esc(t.description)}</p><small style="color:var(--muted)">⏱ ${t.estimated_minutes} min · ✦ ${num(t.reward_coins)} coins</small>${t.submission_status?'<div style="margin-top:5px"><span class="tag pending">'+esc(statusLabel(t.submission_status))+'</span></div>':""}</div>${t.submission_status?'<span class="tag">'+esc(statusLabel(t.submission_status))+'</span>':`<button class="btn btn-sm" data-action="task-open" data-id="${t.id}">Start</button>`}</div>`).join(""):'<div class="empty">▱<b>No tasks available in this category</b>Check again when new partner inventory is added.</div>'}</div><div class="notice" style="margin-top:12px">Leaf Earn does not reward fake reviews, artificial ratings, fraudulent installs or prohibited engagement. Partner tasks appear only after a legitimate source is configured.</div>`;
}
function renderWatchAd(){
 const used=Number(state.data.today.ads_used||0),left=Math.max(0,5-used);
 return screenTitle("Watch & earn","Five daily slots · verified rewarded videos")+'<div class="panel ad-reward-panel"><div class="ad-reward-icon">▶</div><h2>Rewarded video slots</h2><p>Watch an available rewarded video. Coins are added only after the official Unity Ads completion callback.</p><div class="attempt-track"><i style="width:'+used/5*100+'%"></i></div><div class="attempt-head" style="margin:12px 0 16px"><span>Slots used today</span><b>'+used+' / 5</b></div><button class="btn" style="width:100%" data-action="watch-ad" '+(left<=0?'disabled':'')+'>'+(left<=0?'Daily limit reached':'Watch rewarded ad')+'</button><small class="ad-demo-note">A reward is issued only after the ad provider confirms completion. If an ad is skipped, unavailable or fails, no reward is credited.</small></div>';
}
function renderQuiz(){
 const qs=state.data.quizzes,seedCount=Math.min(11,Number(state.data.engagement?.seed_count||0)),required=Number(state.data.settings?.mystery_box?.required_seeds||11);
 return `${screenTitle("Easy Math Quiz","Keep solving fresh math questions until you collect 11 verified leaves. Incorrect answers do not use up a leaf slot.")}<div class="panel"><div class="attempt-head"><span class="tag">LEAVES COLLECTED</span><b>${seedCount} / ${required}</b></div><div class="attempt-track"><i style="width:${Math.min(100,seedCount/required*100)}%"></i></div><div class="seed-progress-label"><b>${seedCount} / ${required} Leaves Collected</b><span>Daily Mystery Box</span></div><div class="seed-track"><i style="width:${Math.min(100,seedCount/required*100)}%"></i></div><p style="margin:8px 0 16px">Limits reset at midnight India time. Leaf claims have a 30-second cooldown.</p>${qs.length?qs.map((q,i)=>`<div style="padding:5px 0 17px;margin-bottom:14px;border-bottom:1px solid var(--border)"><div class="eyebrow">QUESTION ${i+1} · ${num(q.reward_coins)} COINS</div><h3 style="font-size:15px;line-height:1.45">${esc(q.question)}</h3>${q.attempted?(state.data.engagement?.seed_claimed_questions?.includes(Number(q.id))?'<span class="tag neutral">Answer saved · Leaf claimed</span>':'<div class="quiz-seed-claim"><span class="tag neutral">Answer saved</span><button class="btn btn-sm" data-action="seed-claim" data-question="'+q.id+'">Claim +1 Leaf (Watch rewarded ad)</button></div>'):seedCount>=required?'<span class="tag pending">11 leaves collected</span>':q.options.map((o,j)=>`<button class="btn btn-line" style="display:block;width:100%;text-align:left;margin:7px 0" data-action="quiz-answer" data-question="${q.id}" data-index="${j}">${String.fromCharCode(65+j)}. ${esc(o)}</button>`).join("")}</div>`).join(""):'<div class="empty">Your next Easy Math question is being prepared. Please refresh in a moment.</div>'}</div></div><div class="section-head"><div><h2>Quiz history</h2><p>Past answers and accuracy.</p></div></div><div class="panel">${state.data.quiz_history.length?state.data.quiz_history.map(a=>`<div class="activity-row"><span>Question #${a.question_id}</span><span class="tag ${a.is_correct?"":"rejected"}">${a.is_correct?"Correct":"Incorrect"} · +${num(a.reward_coins)}</span></div>`).join(""):'<div class="empty">Your quiz attempts will appear here.</div>'}</div>`;
}
function renderQuizLegacy(){
 const q=state.data.quizzes[0],seedCount=Number(state.data.engagement?.seed_count||0);
 const progress='<div class="seed-tracker-card"><div class="seed-progress-label"><b>'+seedCount+' / 11 Leaves Collected</b><span>Daily Mystery Box</span></div><div class="seed-progress-row"><div class="seed-progress-track" role="progressbar" aria-label="Leaves collected" aria-valuemin="0" aria-valuemax="11" aria-valuenow="'+Math.min(11,Math.max(0,seedCount))+'"><i style="width:'+Math.min(100,Math.max(0,seedCount)/11*100)+'%"></i></div><span class="seed-tracker-gift" aria-hidden="true"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h18v12H3zM2 5h20v4H2zM12 5v16"/><path d="M12 5H7.5a2.5 2.5 0 1 1 2.5-2.5C10 4 12 5 12 5Zm0 0h4.5A2.5 2.5 0 1 0 14 2.5C14 4 12 5 12 5Z"/></svg></span></div><small class="seed-tracker-caption">'+(seedCount>=11?'Mystery Box unlocked!':'Collect all 11 leaves to unlock your surprise')+'</small></div>';
 if(seedCooldownRemaining()>0)return screenTitle("Quiz & trivia","One moment — your next question is getting ready.")+'<div class="panel quiz-seed-claim-screen"><div class="quiz-sprout">'+leafIconMarkup("quiz-seed-image")+'</div><h2>Leaf collected!</h2><p id="seed-cooldown-countdown">Next question unlocks in '+seedCooldownRemaining()+'s...</p></div>';if(seedCount>=11&&!q)return screenTitle("Easy Math Quiz","Your eleven daily leaves are collected.")+'<div class="panel quiz-seed-success"><div class="quiz-sprout">'+leafIconMarkup("quiz-seed-image")+'</div><h2>Eleven leaves collected!</h2><p>Your Daily Mystery Box is unlocked. Open it from the Home screen.</p>'+progress+'<button class="btn" data-action="open" data-screen="home">Go to Daily Mystery Box</button></div>';
 if(q?.attempted&&q.is_correct)return screenTitle("Quiz & trivia","Correct answer — now claim your leaf.")+'<section class="quiz-seed-claim-screen"><div class="quiz-seed-hero"><div class="quiz-correct-pill">✓ CORRECT ANSWER</div><div class="quiz-seed-emblem"><span class="quiz-seed-glow"></span>'+leafIconMarkup("quiz-seed-image")+'</div><h2>Correct! Claim +1 Leaf</h2><p>Watch a verified rewarded ad to collect your leaf. Quiz answers award no coins directly.</p></div>'+progress+'<button class="btn quiz-seed-ad-cta" data-action="seed-claim" data-question="'+q.id+'"><span class="quiz-ad-play" aria-hidden="true">▶</span>Watch rewarded ad to claim leaf</button><small class="ad-demo-note quiz-ad-compliance">A leaf is issued only after the ad provider confirms completion.</small></section>';
 if(seedCount>=11&&!q)return screenTitle("Easy Math Quiz","You've collected all eleven leaves for today.")+'<div class="panel">'+progress+'<p>Come back tomorrow for a fresh set of questions.</p></div>';
 if(!q)return screenTitle("Easy Math Quiz","Your next question is being prepared.")+'<div class="panel">'+progress+'<p>Please refresh in a moment to load your next question.</p></div>';
 const options=Array.isArray(q.options)?q.options:[];
 return screenTitle("Easy Math Quiz","Solve one question at a time. A correct answer unlocks one leaf claim.")+'<div class="panel"><div class="attempt-head"><span class="tag">QUESTION '+q.sequence+'</span><b>'+seedCount+' / 11 leaves</b></div>'+progress+'<h2 class="math-question">'+esc(q.question)+'</h2><div class="math-options">'+options.map((o,i)=>'<button class="btn btn-line" data-action="quiz-answer" data-question="'+q.id+'" data-index="'+i+'">'+String.fromCharCode(65+i)+'. '+esc(o)+'</button>').join("")+'</div><small>One correct answer unlocks one leaf claim after a verified rewarded ad. No direct quiz coin reward.</small></div>';
}
function renderAchievements(){
 const rows=state.data.achievements||[],g=state.profile||{},defs=g.badge_definitions||[],badgeRows=g.badges||[],badgeMap=new Map(badgeRows.map(x=>[x.badge_family_id,x]));
 const badgeCards=defs.map(def=>{const b=badgeMap.get(def.id)||{current_tier:0,progress_value:0},tierNo=Number(b.current_tier||0),goal=def.thresholds[Math.min(tierNo,2)],pct=tierNo>=3?100:Math.max(0,Math.min(100,Number(goal)?Number(b.progress_value||0)/Number(goal)*100:0));return '<article class="xp-badge-card tier-'+tierNo+'">'+badgeSprite(def.id,tierNo,tierNo===0)+'<div class="xp-badge-copy"><b>'+esc(def.name)+'</b><span>'+esc(tierNo?def.titles[tierNo-1]:"Locked")+'</span><small>'+num(b.progress_value||0)+' / '+num(goal||def.thresholds[2])+'</small><div class="xp-progress"><i style="width:'+pct+'%"></i></div></div></article>'}).join("");
 const secretDefs=["first_sprout","early_pioneer","all_rounder","emerald_legend","profile_stylist","curious_explorer","perfect_week","comeback_leaf","hidden_treasure","idea_innovator","bug_hunter"];
 const secretCards=secretDefs.map(id=>{const b=badgeMap.get("secret_"+id),open=!!b&&Number(b.current_tier)>0;return '<article class="xp-secret-card '+(open?"unlocked":"")+'">'+secretBadgeSprite(id,open)+'<b>'+(open?id.replaceAll("_"," ").replace(/\b\w/g,x=>x.toUpperCase()):"???")+'</b><small>'+(open?"Secret achievement unlocked":"Secret Achievement — Keep exploring")+'</small></article>'}).join("");
 const lifetime=rows.filter(a=>a.kind==="coins"),referrals=rows.filter(a=>a.kind==="referrals");
 const card=a=>{const unlocked=Number(a.progress||0)>=Number(a.goal);const pct=Math.max(0,Math.min(100,Number(a.progress||0)/Number(a.goal||1)*100));const label=a.kind==="coins"?"Earn "+num(a.goal)+" lifetime coins":"Invite "+num(a.goal)+" verified friends (3/3 check-ins each)";return '<article class="panel achievement-card"><div class="eyebrow">'+(a.kind==="coins"?"LIFETIME EARNINGS":"VERIFIED REFERRALS")+'</div><h3>'+label+'</h3><div class="attempt-track" role="progressbar" aria-valuemin="0" aria-valuemax="'+a.goal+'" aria-valuenow="'+Math.min(Number(a.progress||0),Number(a.goal))+'"><i style="width:'+pct+'%"></i></div><small>'+num(Math.min(Number(a.progress||0),Number(a.goal)))+' / '+num(a.goal)+' '+(a.kind==="coins"?"coins earned":"verified friends")+'</small><div class="achievement-reward">Bonus: <b>+'+num(a.reward)+' Coins</b></div>'+(a.claimed?'<span class="tag">Claimed ✓</span>':unlocked?'<button class="btn btn-sm" data-action="achievement-claim" data-key="'+esc(a.key)+'">Claim</button>':'<span class="tag pending">In progress</span>')+'</article>'};
 return screenTitle("Achievements &amp; Milestones","Verified milestones and your Leaf XP badge collection.")+'<section class="achievement-section"><div class="section-head"><div><div class="eyebrow">LIFETIME EARNINGS</div><h2>Lifetime coin milestones</h2></div></div><div class="achievement-grid">'+lifetime.map(card).join("")+'</div></section><section class="achievement-section"><div class="section-head"><div><div class="eyebrow">VERIFIED REFERRALS</div><h2>Friend check-in milestones</h2><p>Only friends with three distinct verified daily check-ins count.</p></div></div><div class="achievement-grid">'+referrals.map(card).join("")+'</div></section><section class="panel xp-achievements"><div class="xp-section-head"><div><div class="eyebrow">LEAF XP COLLECTION</div><h3>Badge Families</h3></div><span class="xp-count">'+badgeRows.filter(x=>Number(x.current_tier)>0).length+' unlocked</span></div><div class="xp-badge-grid">'+badgeCards+'</div><div class="eyebrow" style="margin-top:18px">HIDDEN DISCOVERIES</div><div class="xp-secret-grid">'+secretCards+'</div></section>';
}
function renderChallenges(){
 const d=state.data,done=Number(d.today.checkin_claimed)+Number(d.today.spin_used>0)+Number(d.today.scratch_used>0)+d.quizzes.filter(q=>q.attempted).length;
 return `${screenTitle("Daily challenges","Simple goals to keep your activities balanced.")}<div class="panel"><div class="eyebrow">TODAY'S PROGRESS</div><h2 style="font-size:28px;margin:6px 0">${done} completed</h2><div class="progress"><i style="width:${Math.min(100,done/6*100)}%"></i></div><div class="activity-list" style="margin-top:12px">${[["Daily check-in","checkin",d.today.checkin_claimed],["Free spin","spin",d.today.spin_used>0],["Free scratch","scratch",d.today.scratch_used>0],["Answer a quiz","quiz",d.quizzes.some(q=>q.attempted)]].map(x=>`<button class="activity-row" data-action="open" data-screen="${x[1]}" style="width:100%;background:white;border:0;text-align:left;color:inherit"><span>${x[0]}</span><span class="tag ${x[2]?"":"pending"}">${x[2]?"Done":"Go"} →</span></button>`).join("")}</div></div><p style="color:var(--muted);font-size:11px;margin-top:12px">Challenge progress is calculated from verified activity records. No extra coins are added for duplicate actions.</p>`;
}
function renderAchievementsLegacy(){
 const n=Number(state.data.wallet.lifetime_earned),milestones=[100,500,1000,2500,5000,10000];
 return `${screenTitle("Your milestones","Celebrate progress made through verified activities.")}<div class="earn-grid">${milestones.map((v,i)=>`<div class="earn-card"><span class="earn-icon">${n>=v?"🏅":"✧"}</span><strong>${num(v)} coins earned</strong><small>${n>=v?"Milestone reached":"Keep collecting verified rewards."}</small><span class="reward">${n>=v?"Unlocked":"Locked"}</span></div>`).join("")}</div>`;
}
function renderLegal(screen){
 const content={
 privacy:["Privacy policy","Leaf Earn collects account email and authentication identifiers; display name and referral code; age-eligibility status; wallet balance and transaction records; check-in, quiz, spin, scratch, ad and partner-task activity; redemption requests and payout details submitted by users; direct-message content; user blocks and safety reports; and device, app, diagnostic and security data where available. We use this information to authenticate accounts, maintain the coin ledger, verify rewards, review redemptions, investigate user reports, enforce blocks and community rules, prevent abuse, provide support and meet legal obligations. Safety reports and related message excerpts may be reviewed by authorized moderators and retained as reasonably necessary for safety, disputes and legal compliance. Hosting, authentication, advertising, survey, offerwall and fulfilment providers may process relevant technical or activity data under their own privacy policies. We do not sell personal data. Information is retained as reasonably necessary for service operation, security, disputes and legal compliance. Users may request account deletion through in-app support; some records may need to be retained. Leaf Earn is intended for adults aged 18 or older. Never send passwords or OTPs to support."],
 terms:["Terms & conditions","Leaf Earn is intended only for people aged 18 or older. Users must provide accurate account information and maintain one account per individual. Users must not post or send spam, scams, threats, harassment, abusive material, illegal content or content that violates another person's rights. Users can report accounts or individual direct messages and block other users in the chat interface. Reports are reviewed by the Leaf Earn moderation team; we may remove content, restrict messaging, suspend or terminate accounts when appropriate. Users must not retaliate against people who submit reports or attempt to evade blocks. Cloned apps, emulators, bots, scripts, auto-clickers, VPN or location manipulation, fake referrals and manipulated ad or offer completions are prohibited. Gold Leaf Coins are virtual loyalty points, not cash, deposits, investments or guaranteed income. Coins cannot be transferred, sold or traded outside the Service. Rewards are credited only after the relevant activity and provider verification is completed; skipped ads, rejected surveys, incomplete tasks or missing partner callbacks may receive no credit. Third-party ads, surveys and offerwalls are governed by their providers’ rules and privacy policies. Redemption options, coin costs, availability and processing conditions are those displayed in Wallet when a request is submitted. Requests may be reviewed, delayed, rejected or refunded; submitting a request does not guarantee immediate delivery. Users are responsible for accurate payout details. Leaf Earn may restrict verified abusive activity subject to applicable law. These terms do not remove rights that cannot legally be excluded. Governed by the laws of India."],
 about:["About Leaf Earn","Welcome to Leaf Earn — your daily rewards and skill-based activity companion. Leaf Earn is a transparent digital rewards platform built around one Gold Leaf Coin balance. Our mission is to make reward activity clear: supported credits and debits appear in your wallet transaction history. Earn through daily check-ins, quiz challenges, spin and scratch activities, eligible rewarded ads, configured partner offers and referrals where available. Quiz answers can contribute leaves toward the Daily Mystery Box. Offer and survey availability depends on country, device and advertiser eligibility. Eligible adult users can request the reward options currently displayed in Wallet, including Google Play gift cards and UPI payouts where enabled. Every request is subject to verification and fulfilment; a request is not a guaranteed instant payout. Leaf Earn aims to provide a clean, lightweight white-and-emerald experience, clear coin records and anti-abuse controls. Features, reward values and availability may change; check in-app rules before participating."],
 support:["Help & support","For account access, task verification or redemption questions, first check Wallet → Transaction History for coin movements and Wallet → Redemption History for request status. Rewarded ads must be watched through to completion and are credited only after the completion result is verified. Partner offerwalls and surveys may take time to report completion and can reject tasks that do not meet advertiser conditions. Promo codes must be active, within their usage limit and unused on your account. When contacting support, include your registered email, Leaf Earn user ID and relevant transaction or redemption reference. Never share your password, OTP or passkey approval with anyone claiming to be support. Use the support email configured by the Leaf Earn team."]
 };
 const [title,body]=content[screen]||content.about;
 const d=state.data,spinRewards=d.settings.spin_rewards||[],spinTotal=spinRewards.reduce((s,x)=>s+Number(x.weight||0),0);
 const spinRules=screen==="terms"?'<details class="panel spin-odds-details" style="margin-top:14px;padding:14px"><summary style="cursor:pointer;font-weight:800;color:#245b3a;list-style:none">ⓘ Spin Reward Odds &amp; Rules <span style="float:right">＋</span></summary><p style="font-size:11px;color:var(--muted);margin:10px 0">Each spin is selected by the server using the published reward weights. These percentages reflect the current configured odds.</p>'+spinRewards.map(item=>'<div class="activity-row"><span><img src="/assets/leaf-coin.webp" alt="" width="18" height="18" style="vertical-align:middle"> '+num(item.coins)+' Gold Leaf Coins</span><b>'+((spinTotal?Number(item.weight||0)/spinTotal*100:0).toFixed(2))+'%</b></div>').join('')+'<small style="display:block;margin-top:8px;color:var(--muted)">Daily limit: 5 spins. Actual rewards are confirmed by the server and recorded in Spin History.</small></details>':'';
 const supportEmail=state.data.settings.app_config.support_email||"";
 const supportLine=screen==="support"?(supportEmail?'<p style="margin-top:12px"><a href="mailto:'+esc(supportEmail)+'">'+esc(supportEmail)+'</a></p>':'<p style="margin-top:12px;color:var(--muted)">Support contact is being configured by the Leaf Earn team.</p>'):"";
 const page=screen==="support"?"help":screen;
 const view=screenTitle(title,"Complete Leaf Earn information for users, partners and compliance review.")+'<article class="legal-inapp" id="legal-document"><div class="empty">Loading document…</div></article><button class="btn btn-line" style="width:100%;margin-top:12px" data-action="back">Back to Profile</button>';
 fetch("/"+page+".html",{credentials:"same-origin"}).then(response=>{if(!response.ok)throw new Error("Document unavailable");return response.text()}).then(markup=>{const parsed=new DOMParser().parseFromString(markup,"text/html"),doc=parsed.querySelector(".legal"),target=document.getElementById("legal-document");if(!doc||!target||state.view!==screen)return;doc.querySelector('a[href="/login"]')?.remove();target.innerHTML=doc.innerHTML;document.querySelectorAll(".app-shell a,.app-shell div,.app-shell span").forEach(el=>{if(!el.children.length&&/built on hatchable/i.test(el.textContent||""))el.remove()})}).catch(()=>{const target=document.getElementById("legal-document");if(target)target.innerHTML="<p>We could not load this document. Please try again.</p>"});
 return view;
}
// Legacy referral onboarding screen removed; referral entry now lives on /login.
function renderPublicProfile(){
 const m=state.publicProfile||{};
 const tierNames={bronze:"THE NEW LEAF",silver:"SPROUT HUSTLER",gold:"GOLDEN HARVESTER",diamond:"DIAMOND KING",emerald:"THE LEGEND"};
 const tier=m.current_tier||"bronze",frame=m.frame_class||"bronze",banner=m.profile_banner_id||"soft_mint_wave",nameStyle=m.name_style_id||"classic_forest",streak=Number(m.current_streak??m.active_streak??0);
 const featured=(m.featured_badges||[]).slice(0,3).map(b=>{
   const id=String(b.id||"").replace(/^secret_/,"");
   return '<article class="public-badge-card">'+badgeSprite(id,Number(b.tier)||1,false)+'<b>'+esc(prettyBadgeName(id))+'</b></article>';
 }).join("");
 const actions=m.is_own
   ? '<button class="btn" data-action="edit-own-public-profile">Edit Profile</button><button class="btn btn-line inbox-action" data-action="inbox-open">Direct Messages · Coming Soon</button><button class="btn btn-line" data-action="open" data-screen="settings">Settings</button>'
   : '<button class="btn" data-action="social-follow" data-username="'+esc(m.username)+'">'+(m.is_following?"Following":"Follow")+'</button><button class="btn btn-line" data-action="message-open" data-username="'+esc(m.username)+'">Message</button>';
 return '<main class="public-profile-page"><button class="btn btn-line public-profile-back" data-action="back-public-profile">← Back</button><section class="public-profile-card profile-card-theme-'+esc(m.equipped_theme_id||"classic_white_lime")+'"><div class="public-profile-banner banner-'+esc(banner)+'">'+profileBannerLayer(banner)+'</div><div class="public-profile-content"><div class="public-avatar-stage">'+AvatarWithFrame(m,84)+'</div><h1 class="name-style-'+esc(nameStyle)+'">'+esc(m.display_name||"Leaf User")+'</h1><div class="public-profile-handle">'+esc(m.username||"")+' '+followsYouPill(m)+(m.creator_badge?'<span class="creator-badge-pill">'+creatorBadgeImage()+'Verified Creator</span>':'')+'</div>'+(m.creator_badge?'':'<span class="public-profile-tier tier-'+esc(tier)+'">'+esc(({bronze:"BRONZE",silver:"SILVER",gold:"GOLD",diamond:"DIAMOND",emerald:"EMERALD"})[tier]||tier.toUpperCase())+' · '+esc(tierNames[tier]||"THE NEW LEAF")+'</span>')+(m.bio?'<p class="public-profile-bio">'+esc(m.bio)+'</p>':'')+'<small class="public-profile-streak">🔥 '+num(streak)+' day streak · Member for '+num(m.account_age_days||0)+' days</small>'+(m.weekly_rank?'<span class="xp-weekly-rank-pill">🏆 Rank #'+num(m.weekly_rank)+'</span>':'')+'<div class="public-profile-actions '+(m.is_own?"own-actions":"")+'">'+actions+'</div></div></section><div class="public-profile-stats"><div><small>Leaf XP</small><b>'+num(m.lifetime_xp||0)+'</b></div><div><small>Badges</small><b>'+num(m.badges_unlocked||0)+'</b></div><button data-action="open-connections" data-kind="followers" data-username="'+esc(m.username)+'"><small>Followers</small><b>'+num(m.followers||0)+'</b></button><button data-action="open-connections" data-kind="following" data-username="'+esc(m.username)+'"><small>Following</small><b>'+num(m.following||0)+'</b></button></div>'+(m.featured_badges?.length?'<section class="public-featured-badges"><div class="public-featured-head"><div class="eyebrow">PROFILE SHOWCASE</div><h2>Featured Badges</h2></div><div class="public-badge-grid">'+featured+'</div></section>':'')+'</main>';
}
function dmTimestamp(value){
 const d=new Date(value);if(!Number.isFinite(d.getTime()))return "";
 return new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",hour:"numeric",minute:"2-digit",hour12:true}).format(d).replace(/\s+/g," ").replace(/\b(am|pm)\b/i,x=>x.toUpperCase());
}
function dmDateKey(value){const d=new Date(value);if(!Number.isFinite(d.getTime()))return "";return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(d)}
function dmDateLabel(value){const d=new Date(value);if(!Number.isFinite(d.getTime()))return "";return new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",day:"2-digit",month:"short",year:"numeric"}).format(d)}
function dmReceipt(x){
 const seen=!!x.read_at,at=seen?x.read_at:x.created_at,mins=Math.max(0,Math.floor((Date.now()-new Date(at).getTime())/60000));
 if(seen)return mins<1?"Seen just now":"Seen";
 const age=mins<1?"just now":mins<60?mins+"m ago":mins<1440?Math.floor(mins/60)+"h ago":Math.floor(mins/1440)+"d ago";
 return "Sent "+age;
}
function renderScreen(){
 switch(state.view){
 case "home":return renderHome();case "wallet":return renderWallet();case "wallet-withdrawals":return renderWalletHistoryPage("withdrawals");case "wallet-coins":return renderWalletHistoryPage("coins");case "leaderboard":return renderLeaderboard();case "refer":return renderRefer();case "profile":return renderProfile();case "public-profile":return renderPublicProfile();case "settings":return renderSettings();case "report":return renderBugReportScreen();case "suggest":return renderSuggestionScreen();case "notifications":return renderNotifications();case "checkin":return renderCheckin();case "spin":return renderSpin();case "scratch":return renderScratch();case "tasks":return renderTasks(state.taskCategory||"");case "surveys":return '<iframe class="leaf-cpx-survey-frame" src="/surveys" title="CPX Research Surveys" allow="clipboard-read; clipboard-write" referrerpolicy="strict-origin-when-cross-origin" style="display:block;width:100%;height:100dvh;min-height:100vh;border:0;background:#fff"></iframe>';case "quiz":return renderQuizLegacy();case "watch-ad":return renderWatchAd();case "challenges":return renderChallenges();case "achievements":return renderAchievements();case "privacy":case "terms":case "about":case "support":return renderLegal(state.view);default:return renderHome();
 }
}
// Age and referral onboarding now complete inside the authenticated Create Account flow on /login.
function renderWalletHistoryPage(kind){
 const d=state.data||{};
 const coinsView=kind==="coins";
 const title=coinsView?"Coin History":"Withdrawal History";
 if(coinsView){
  const latest=(d.transactions||[]).slice().sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0)).slice(0,25);
  return '<section class="wallet-history-fullpage"><header class="wallet-history-page-header"><button type="button" class="wallet-history-back" data-action="wallet-history-back" aria-label="Back to Wallet">←</button><h1>'+title+'</h1></header><div class="wallet-history-page-content"><div class="lifetime-earned-summary"><span class="lifetime-earned-label">LIFETIME EARNED COINS</span><strong><img src="/assets/leaf-coin.webp" alt="" width="24" height="24">'+num(d.wallet?.lifetime_earned??d.wallet?.total_earned??0)+'</strong></div><p class="wallet-history-page-subtitle">Showing the most recent '+latest.length+' of up to 25 transactions</p><div class="wallet-coin-history">'+activityList(latest)+'</div></div></section>';
 }
 const filter=state.walletHistoryFilter||"all",all=(d.redemptions||[]).slice().sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
 const pending=["pending","under_review","approved","processing"],filtered=all.filter(r=>filter==="all"||(filter==="success"?r.status==="completed":filter==="pending"?pending.includes(r.status):r.status==="rejected"));
 const labels={pending:"Pending review",under_review:"Under review",approved:"Approved",processing:"Processing",completed:"Fulfilled",rejected:"Rejected"};
 const rows=filtered.map(r=>{const upi=r.payment_method==="upi",status=r.status||"pending",kind=status==="completed"?"success":status==="rejected"?"rejected":"pending";return '<article class="redemption-user-card wallet-history-redemption"><div class="redemption-user-head"><div><strong>'+(upi?"UPI payout":"Google Play Gift Card")+' · ₹'+num(r.gift_value_inr)+'</strong><small>'+esc(time(r.created_at))+' · Request ID '+esc(String(r.id).slice(0,12))+'</small></div><span class="tag '+kind+'">'+esc(labels[status]||status.replaceAll("_"," "))+'</span></div><div class="redemption-user-coins"><img class="coin-ledger-icon" src="/assets/leaf-coin.webp" alt="" width="18" height="18"> '+num(r.coin_cost)+' coins · '+(status==="rejected"?"refunded":"deducted / held")+'</div>'+(r.gift_card_code?'<div class="issued-code"><small>Your Google Play gift-card code</small><b>'+esc(r.gift_card_code)+'</b></div>':"")+(upi&&r.upi_id?'<p class="redemption-note">UPI ID: '+esc(r.upi_id)+'</p>':"")+(r.admin_note?'<p class="redemption-note">Admin note: '+esc(r.admin_note)+'</p>':"")+(r.fulfillment_reference?'<p class="redemption-note">Payment reference: '+esc(r.fulfillment_reference)+'</p>':"")+(r.refunded_at?'<div class="refund-label">✓ Exact coin amount refunded to your wallet · '+esc(time(r.refunded_at))+'</div>':status==="rejected"?'<div class="redemption-note">Request rejected. Check your wallet balance for the refund posting.</div>':status!=="completed"?'<div class="request-progress">Your request is in the admin review queue.</div>':"")+'</article>'}).join("");
 return '<section class="wallet-history-fullpage"><header class="wallet-history-page-header"><button type="button" class="wallet-history-back" data-action="wallet-history-back" aria-label="Back to Wallet">←</button><h1>'+title+'</h1></header><div class="wallet-history-page-content"><div class="redemption-filter-tabs wallet-history-tabs">'+[["all","All"],["success","Success"],["pending","Pending"],["rejected","Rejected"]].map(([id,label])=>'<button type="button" class="btn btn-sm '+(filter===id?"":"btn-line")+'" data-action="wallet-history-filter" data-filter="'+id+'">'+label+'</button>').join("")+'</div><div class="wallet-history-results">'+(rows||'<div class="empty"><b>No requests found</b>There are no withdrawal requests in this filter.</div>')+'</div></div></section>';
}
function passkeyInAndroidWebView(){
 const ua=navigator.userAgent||"";
 return /Android/i.test(ua)&&(/\bwv\b|;\s*wv\)|Version\/[\d.]+.*Chrome/i.test(ua)||!!window.Android);
}
function passkeyNeedsChrome(err){
 return passkeyInAndroidWebView()||/NotSupportedError|SecurityError|secure context|web.?authn.*(unsupported|blocked)|not supported/i.test(String(err?.name||"")+" "+String(err?.message||""));
}
async function refreshPasskeyManager(){
 state.modalData={...(state.modalData||{}),loading:true,error:""};render();
 const auth=window.hatchable?.auth;
 try{
  if(passkeyInAndroidWebView()||!window.isSecureContext||!window.PublicKeyCredential){
   state.modalData={loading:false,unsupported:true,passkeys:[],error:""};render();return;
  }
  if(!auth){throw new Error("Hatchable authentication is unavailable. Refresh Leaf Earn and try again.");}
  const listFn=typeof auth.listPasskeys==="function"?auth.listPasskeys:null;
  if(!listFn){
   state.modalData={loading:false,unsupported:false,statusUnavailable:true,passkeys:[],error:"Hatchable does not expose passkey listing in this session. You can still try adding a passkey; an existing passkey will not be removed or overwritten."};render();return;
  }
  const result=await listFn.call(auth);
  const passkeys=Array.isArray(result)?result:(Array.isArray(result?.passkeys)?result.passkeys:(Array.isArray(result?.credentials)?result.credentials:(result?.has_passkey||result?.hasPasskey?[result.passkey||result]:[])));
  state.modalData={loading:false,unsupported:false,statusUnavailable:false,passkeys,error:"",removeSupported:typeof auth.removePasskey==="function"||typeof auth.deletePasskey==="function"};
 }catch(err){
  state.modalData={loading:false,unsupported:passkeyNeedsChrome(err),statusUnavailable:true,passkeys:[],error:passkeyNeedsChrome(err)?"":(err?.message||"Could not check passkey status. Try again.")};
 }
 render();
}
async function openPasskeyManager(){
 state.modal="passkey-manager";state.modalData={loading:true,passkeys:[]};render();
 await refreshPasskeyManager();
}
async function addPasskeyFromManager(){
 const auth=window.hatchable?.auth;
 if(passkeyInAndroidWebView()||!window.isSecureContext||!window.PublicKeyCredential){
  state.modalData={...(state.modalData||{}),unsupported:true,loading:false};render();return;
 }
 try{
  if(!auth?.registerPasskey)throw new Error("Hatchable passkey registration is unavailable. Refresh Leaf Earn and try again.");
  state.modalData={...(state.modalData||{}),busy:true,error:""};render();
  const result=await auth.registerPasskey({name:"Leaf Earn device passkey"});
  if(result){state.modalData={...(state.modalData||{}),success:"Passkey registration completed."};}
  else{state.modalData={...(state.modalData||{}),success:"Passkey setup was cancelled. No changes were made."};}
  await refreshPasskeyManager();
  if(state.modalData?.statusUnavailable&&result)state.modalData={...state.modalData,success:"Passkey registration was accepted. Refresh status if the device list is available."};
  render();
 }catch(err){
  state.modalData={...(state.modalData||{}),busy:false,unsupported:passkeyNeedsChrome(err),error:passkeyNeedsChrome(err)?"":(err?.message||"Passkey setup could not be completed.")};
  render();
 }
}
async function removePasskeyFromManager(id){
 const auth=window.hatchable?.auth;
 const removeFn=typeof auth?.removePasskey==="function"?auth.removePasskey:(typeof auth?.deletePasskey==="function"?auth.deletePasskey:null);
 if(!removeFn||!id){state.modalData={...(state.modalData||{}),error:"Passkey removal is not available through the current Hatchable authentication API."};render();return;}
 if(!confirm("Remove this passkey from your account? You may need email OTP or another sign-in method next time."))return;
 try{state.modalData={...(state.modalData||{}),busy:true,error:""};render();await removeFn.call(auth,id);await refreshPasskeyManager();state.modalData={...(state.modalData||{}),success:"Passkey removed."};render();}
 catch(err){state.modalData={...(state.modalData||{}),busy:false,error:err?.message||"Could not remove this passkey."};render();}
}
function openPasskeyInChrome(){
 const url=location.href;
 if(/Android/i.test(navigator.userAgent||"")){
  const target="intent://"+location.host+location.pathname+location.search+location.hash+"#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url="+encodeURIComponent(url)+";end";
  location.href=target;return;
 }
 const opened=window.open(url,"_blank","noopener,noreferrer");
 if(!opened)state.modalData={...(state.modalData||{}),error:"Allow pop-ups to open Leaf Earn in your browser, or copy the page address into Chrome."};
 render();
}

function modalHtml(){
 if(!state.modal)return "";
 const d=state.data,m=state.modalData||{};
 if(state.modal==="passkey-manager"){
  const passkeys=Array.isArray(m.passkeys)?m.passkeys:[],unsupported=!!m.unsupported;
  const cards=passkeys.map((pk,index)=>{
   const label=esc(pk.label||pk.name||pk.device_name||pk.authenticator_name||"Registered passkey");
   const created=pk.created_at||pk.createdAt||pk.created||pk.created_on;
   const id=pk.id||pk.credential_id||pk.credentialId||"";
   return '<article class="pk-device"><div class="pk-device-icon">🔐</div><div class="pk-device-copy"><b>'+label+'</b><small>'+(created?'Added '+esc(time(created)):'Registered passkey')+'</small></div><span class="pk-active">Active</span>'+'<button type="button" class="pk-remove" data-action="passkey-remove" data-passkey-id="'+esc(id)+'" '+(!m.removeSupported||!id||m.busy?'disabled':'')+' title="'+(m.removeSupported&&id?'Remove this passkey':'Passkey removal is not exposed by Hatchable in this session')+'">Remove Passkey</button></article>';
  }).join("");
  const status=unsupported?'<div class="pk-browser-notice"><b>Open Leaf Earn in Chrome</b><p>Passkey setup is only supported in Chrome browser on Android. Open Leaf Earn in Chrome to add or manage your Passkey</p><button type="button" class="pk-primary" data-action="passkey-open-chrome">Open in Chrome</button></div>':
   m.loading?'<div class="pk-loading">Checking your passkey status…</div>':
   m.statusUnavailable?'<div class="pk-status-note">Passkey status could not be confirmed. '+esc(m.error||"")+'</div>':
   passkeys.length?'<div class="pk-status-line"><span class="pk-active">Active</span><b>'+passkeys.length+' passkey'+(passkeys.length===1?"":"s")+' registered</b></div>'+cards:
   '<div class="pk-empty"><span>🔑</span><b>No passkey registered yet</b><small>Add a passkey to sign in using your device screen lock or biometric unlock.</small></div>';
  const notice=(m.error&&!unsupported?'<p class="pk-error" role="alert">'+esc(m.error)+'</p>':"")+(passkeys.length&&!m.removeSupported?'<p class="pk-status-note">Hatchable has not exposed a passkey removal method in this session, so Remove Passkey is disabled.</p>':"");
  const success=m.success?'<p class="pk-success" role="status">'+esc(m.success)+'</p>':"";
  const controls=unsupported?"":'<button type="button" class="pk-primary" data-action="passkey-add" '+(m.loading||m.busy?'disabled':'')+'>'+(passkeys.length?'Add Passkey on This Device':'Set Up Passkey (Fingerprint / Screen Lock)')+'</button>'+(m.statusUnavailable?'<button type="button" class="pk-secondary" data-action="passkey-refresh" '+(m.loading?'disabled':'')+'>Check Status Again</button>':'');
  return '<style>.pk-backdrop{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:18px;background:rgba(8,24,15,.68);backdrop-filter:blur(8px)}.pk-modal{width:min(100%,410px);max-height:min(82vh,620px);overflow:auto;padding:23px 20px 20px;border:1px solid #dce9dc;border-radius:24px;background:#fff;color:#183d2b;box-shadow:0 24px 70px rgba(0,0,0,.28)}.pk-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:17px}.pk-head h3{margin:3px 0 0;font-size:21px;font-weight:900}.pk-eyebrow{font-size:9px;font-weight:900;letter-spacing:1.5px;color:#63836a}.pk-close{width:34px;height:34px;border:0;border-radius:50%;background:#f0f5ef;color:#315b3d;font-size:22px}.pk-intro{margin:0 0 17px;color:#687b6d;font-size:12px;line-height:1.55}.pk-status-line{display:flex;align-items:center;gap:9px;margin:0 0 12px}.pk-active{display:inline-flex;align-items:center;padding:5px 9px;border-radius:30px;background:#e5f7e9;color:#18743c;font-size:10px;font-weight:900}.pk-status-line b{font-size:12px}.pk-device{display:flex;align-items:center;gap:10px;padding:12px;margin:9px 0;border:1px solid #e3ece2;border-radius:15px;background:#f9fcf8}.pk-device-icon{width:36px;height:36px;display:grid;place-items:center;border-radius:11px;background:#eaf4e8;font-size:18px}.pk-device-copy{min-width:0;flex:1}.pk-device-copy b,.pk-device-copy small{display:block;overflow-wrap:anywhere}.pk-device-copy b{font-size:12px}.pk-device-copy small{margin-top:4px;color:#7b8b7d;font-size:10px}.pk-remove{border:1px solid #f0c9c5;border-radius:9px;padding:7px 9px;background:#fff7f6;color:#a33e32;font-size:10px;font-weight:800}.pk-empty,.pk-loading{padding:20px 12px;text-align:center;border:1px dashed #d8e5d6;border-radius:15px;background:#f8fbf7}.pk-empty>span{display:block;font-size:26px;margin-bottom:7px}.pk-empty b,.pk-empty small{display:block}.pk-empty b{font-size:13px}.pk-empty small{margin-top:6px;color:#718071;font-size:11px;line-height:1.5}.pk-loading{color:#607663;font-size:12px}.pk-primary,.pk-secondary{width:100%;min-height:46px;margin-top:12px;border-radius:13px;font-size:12px;font-weight:900}.pk-primary{border:0;background:linear-gradient(120deg,#244b35,#477b55);color:#fff;box-shadow:0 6px 16px #244b3525}.pk-secondary{border:1px solid #d8e5d6;background:#f5f8f2;color:#315b3d}.pk-primary:disabled,.pk-secondary:disabled{opacity:.55}.pk-status-note{padding:12px;border-radius:12px;background:#f6f8f5;color:#627463;font-size:11px;line-height:1.5}.pk-browser-notice{padding:15px;border:1px solid #f0d7a5;border-radius:15px;background:#fffaf0}.pk-browser-notice b{font-size:13px;color:#77521a}.pk-browser-notice p{margin:8px 0 0;color:#705e42;font-size:12px;line-height:1.55}.pk-error,.pk-success{padding:10px 12px;border-radius:11px;font-size:11px;line-height:1.5}.pk-error{background:#fff2f0;color:#a33e32}.pk-success{background:#edf8ef;color:#18743c}.pk-foot{margin:14px 0 0;color:#859286;font-size:10px;line-height:1.45;text-align:center}</style><div class="pk-backdrop" data-action="dismiss-modal"><section class="pk-modal" role="dialog" aria-modal="true" aria-labelledby="pk-title"><header class="pk-head"><div><div class="pk-eyebrow">ACCOUNT SECURITY</div><h3 id="pk-title">Passkey Management</h3></div><button type="button" class="pk-close" data-action="close-modal" aria-label="Close">×</button></header><p class="pk-intro">Manage the passkeys linked to your Leaf Earn sign-in. Passkeys use your device screen lock or supported biometric unlock.</p>'+status+notice+success+controls+'<p class="pk-foot">Keep another sign-in method available before removing a passkey.</p></section></div>';
 }
 if(state.modal==="wallet-withdrawals"){
  const filter=state.walletHistoryFilter||"all",all=(d.redemptions||[]).slice().sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
  const pending=["pending","under_review","approved","processing"],filtered=all.filter(r=>filter==="all"||(filter==="success"?r.status==="completed":filter==="pending"?pending.includes(r.status):r.status==="rejected"));
  const labels={pending:"Pending review",under_review:"Under review",approved:"Approved",processing:"Processing",completed:"Fulfilled",rejected:"Rejected"};
  const rows=filtered.map(r=>{const upi=r.payment_method==="upi",status=r.status||"pending",kind=status==="completed"?"success":status==="rejected"?"rejected":"pending";return '<article class="redemption-user-card wallet-history-redemption"><div class="redemption-user-head"><div><strong>'+(upi?"UPI payout":"Google Play Gift Card")+' · ₹'+num(r.gift_value_inr)+'</strong><small>'+esc(time(r.created_at))+' · Request ID '+esc(String(r.id).slice(0,12))+'</small></div><span class="tag '+kind+'">'+esc(labels[status]||status.replaceAll("_"," "))+'</span></div><div class="redemption-user-coins"><img class="coin-ledger-icon" src="/assets/leaf-coin.webp" alt="" width="18" height="18"> '+num(r.coin_cost)+' coins · '+(status==="rejected"?"refunded":"deducted / held")+'</div>'+(r.gift_card_code?'<div class="issued-code"><small>Your Google Play gift-card code</small><b>'+esc(r.gift_card_code)+'</b></div>':"")+(upi&&r.upi_id?'<p class="redemption-note">UPI ID: '+esc(r.upi_id)+'</p>':"")+(r.admin_note?'<p class="redemption-note">Admin note: '+esc(r.admin_note)+'</p>':"")+(r.fulfillment_reference?'<p class="redemption-note">Payment reference: '+esc(r.fulfillment_reference)+'</p>':"")+(r.refunded_at?'<div class="refund-label">✓ Exact coin amount refunded to your wallet · '+esc(time(r.refunded_at))+'</div>':status==="rejected"?'<div class="redemption-note">Request rejected. Check your wallet balance for the refund posting.</div>':status!=="completed"?'<div class="request-progress">Your request is in the admin review queue.</div>':"")+'</article>'}).join("");
  return '<div class="modal-backdrop wallet-history-backdrop" data-action="dismiss-modal"><section class="modal wallet-history-modal" role="dialog" aria-modal="true"><div class="modal-head"><div><div class="eyebrow">YOUR REQUESTS</div><h3>Withdrawal History</h3></div><button class="close-btn" data-action="close-modal">×</button></div><div class="redemption-filter-tabs wallet-history-tabs">'+[["all","All"],["success","Success"],["pending","Pending"],["rejected","Rejected"]].map(([id,label])=>'<button type="button" class="btn btn-sm '+(filter===id?"":"btn-line")+'" data-action="wallet-history-filter" data-filter="'+id+'">'+label+'</button>').join("")+'</div><div class="wallet-history-results">'+(rows||'<div class="empty"><b>No requests found</b>There are no withdrawal requests in this filter.</div>')+'</div></section></div>';
 }
 if(state.modal==="wallet-coins"){
  const latest=(d.transactions||[]).slice().sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0)).slice(0,25);
  return '<div class="modal-backdrop wallet-history-backdrop" data-action="dismiss-modal"><section class="modal wallet-history-modal" role="dialog" aria-modal="true"><div class="modal-head"><div><div class="eyebrow">LATEST ACTIVITY</div><h3>Coin History</h3><small>Showing the most recent '+latest.length+' of up to 25 transactions</small></div><button class="close-btn" data-action="close-modal">×</button></div><div class="wallet-coin-history">'+activityList(latest)+'</div></section></div>';
 }
 if(state.modal==="checkin-history"){
  const rows=(d.checkins||[]).slice().sort((a,b)=>String(b.checkin_date||"").localeCompare(String(a.checkin_date||"")));
  const content=rows.length?rows.map(x=>'<div class="checkin-history-row"><span><b>'+esc(date(x.checkin_date))+'</b><small>Day '+num(x.day_number)+' · Daily Check-in</small></span><strong>+'+num(x.reward_coins)+' coins</strong></div>').join(""):'<div class="empty"><b>No check-ins yet</b>Your check-in history will appear here after your first claim.</div>';
  return '<div class="modal-backdrop wallet-history-backdrop" data-action="dismiss-modal"><section class="modal wallet-history-modal checkin-history-modal" role="dialog" aria-modal="true" aria-labelledby="checkin-history-title"><div class="modal-head"><div><div class="eyebrow">YOUR STREAK JOURNEY</div><h3 id="checkin-history-title">Check-in History</h3><small>Past daily check-in rewards</small></div><button type="button" class="close-btn" data-action="close-modal" aria-label="Close">×</button></div><div class="checkin-history-list">'+content+'</div></section></div>';
 }
 if(state.modal==="contest-prizes"){
  const prizes=[["#1","800 coins"],["#2","600 coins"],["#3","500 coins"],["#4–#10","300 coins each"],["#11–#25","200 coins each"],["#26–#50","100 coins each"]];
  return '<div class="modal-backdrop wallet-history-backdrop" data-action="dismiss-modal"><section class="modal contest-prizes-modal" role="dialog" aria-modal="true" aria-labelledby="contest-prizes-title"><div class="modal-head"><div><div class="eyebrow">WEEKLY REWARDS</div><h3 id="contest-prizes-title">All 50 Prize Spots</h3></div><button type="button" class="close-btn" data-action="close-modal" aria-label="Close">×</button></div><p class="contest-prizes-intro">Qualified participants are ranked by eligible coins earned during the current IST week.</p>'+prizes.map(([rank,reward])=>'<div class="contest-prize-row"><b>'+rank+'</b><span>'+reward+'</span></div>').join("")+'<small class="contest-prizes-foot">Automatic entry begins at 100 eligible weekly coins. Prizes are subject to the contest rules and final eligibility checks.</small></section></div>';
 }
 if(state.modal==="public-profile"){
  const badgeNames={creator_badge:"Verified Creator",streak_master:"Streak Master",active_legend:"Active Legend",spin_virtuoso:"Spin Virtuoso",scratch_artist:"Scratch Artist",brainiac:"Brainiac",mystery_seeker:"Mystery Seeker",squad_builder:"Squad Builder",contest_conqueror:"Contest Conqueror",vault_wealth:"Vault & Wealth",secret_first_sprout:"First Sprout",secret_early_pioneer:"Early Pioneer",secret_emerald_legend:"Emerald Legend"};
  const featured=(m.featured_badges||[]).map(b=>'<span class="xp-public-badge">'+esc(badgeNames[b.id]||b.id.replaceAll("_"," "))+' · T'+Number(b.tier)+'</span>').join("");
  return '<div class="modal-backdrop social-modal-backdrop" data-action="dismiss-modal"><section class="modal social-public-modal" role="dialog" aria-modal="true"><div class="modal-head"><h3>Public Profile</h3><button class="close-btn" data-action="close-modal">×</button></div><div class="xp-profile-hero tier-frame-'+esc(m.frame_class||"bronze")+'">'+AvatarWithFrame(m,84)+'<div class="xp-profile-identity"><h2>'+esc(m.display_name)+'</h2><div class="xp-handle">'+esc(m.username)+' '+followsYouPill(m)+(m.creator_badge?'<span class="creator-badge-pill">'+creatorBadgeImage()+'Verified Creator</span>':'')+'</div>'+(m.creator_badge?'<span class="creator-tier-pill">'+creatorBadgeImage()+'Verified Creator</span>':'<span class="xp-tier-pill">'+esc(({bronze:"THE NEW LEAF",silver:"SPROUT HUSTLER",gold:"GOLDEN HARVESTER",diamond:"DIAMOND · DIAMOND KING",emerald:"THE LEGEND"})[m.current_tier||"bronze"])+'</span>')+(m.bio?'<p>'+esc(m.bio)+'</p>':'')+'</div></div><div class="social-public-theme theme-'+esc(m.equipped_theme_id||"classic_white_lime")+'"></div><div class="xp-social-stats"><button data-action="open-connections" data-kind="followers" data-username="'+esc(m.username)+'"><small>Followers</small><b>'+num(m.followers)+'</b></button><button data-action="open-connections" data-kind="following" data-username="'+esc(m.username)+'"><small>Following</small><b>'+num(m.following)+'</b></button></div><div class="xp-stats-grid"><div class="xp-stat"><small>Lifetime Leaf XP</small><b>'+num(m.lifetime_xp)+'</b></div><div class="xp-stat"><small>Badges unlocked</small><b>'+num(m.badges_unlocked)+'</b></div><div class="xp-stat"><small>Active days</small><b>'+num(m.active_days)+'</b></div></div>'+(m.featured_badges?.length?'<section class="panel xp-public-featured"><b>Featured Badges</b><div>'+featured+'</div></section>':'')+'<button class="btn" style="width:100%;margin-top:14px" data-action="social-follow" data-username="'+esc(m.username)+'">'+(m.is_following?'Following · Tap to unfollow':'Follow')+'</button></section></div>';
 }
 if(state.modal==="inbox"){
  const rows=(m.conversations||[]).map(x=>'<button type="button" class="dm-inbox-row" data-action="open-message-thread" data-username="'+esc(x.username)+'">'+AvatarWithFrame(x,44)+'<span class="dm-inbox-copy"><strong>'+esc(x.display_name||"Leaf User")+'</strong><small>'+esc(x.username)+'</small><span>'+esc(x.last_message||"Start a conversation")+'</span></span><span class="dm-inbox-meta"><small>'+esc(time(x.last_message_at))+'</small>'+(x.unread_count?'<i class="dm-unread-dot"></i>':'')+'</span></button>').join("");
  return '<div class="modal-backdrop social-modal-backdrop" data-action="dismiss-modal"><section class="modal dm-inbox-modal" role="dialog" aria-modal="true"><div class="modal-head"><h3>Messages / Inbox</h3><button class="close-btn" data-action="close-modal">×</button></div>'+(rows||'<div class="empty">No conversations yet. Open a public profile and tap Message to start.</div>')+'</section></div>';
 }
 if(state.modal==="dm-safety-menu"){
  return '<div class="modal-backdrop dm-safety-backdrop" data-action="dm-safety-close"><section class="dm-safety-menu" role="dialog" aria-modal="true" aria-label="Chat safety options"><button type="button" data-action="dm-report-open">⚑ &nbsp; Report User / Message</button><button type="button" class="danger" data-action="dm-block-user">⊘ &nbsp; Block User</button><button type="button" data-action="dm-safety-close">Cancel</button></section></div>';
 }
 if(state.modal==="dm-guidelines"){
  return '<div class="modal-backdrop social-modal-backdrop"><section class="modal dm-report-modal" role="dialog" aria-modal="true"><div class="modal-head"><h3>Community Guidelines</h3></div><p class="xp-hint">Before sending your first direct message, please agree to keep Leaf Earn safe and respectful.</p><ul class="dm-guidelines-list"><li>No spam, scams, fraud or misleading links.</li><li>No harassment, threats, hate or abusive messages.</li><li>No impersonation, illegal content or infringement of others\' rights.</li><li>Respect blocks and do not retaliate against people who report content.</li></ul><p class="xp-hint">You can report a user or message and block an account from the chat menu. Reports may be reviewed by authorised moderators. Read the <a href="/terms" target="_blank" rel="noopener">Terms &amp; Community Rules</a>.</p><form id="dm-guidelines-form"><label class="xp-setting-row"><span>I have read and agree to the Community Guidelines.</span><input type="checkbox" name="accept_rules" required></label><button class="btn" type="submit">Agree &amp; Continue</button><button class="btn btn-line" type="button" data-action="close-modal">Not now</button></form></section></div>';
 }
 if(state.modal==="dm-report"){
  const messageId=Number(state.dmReportMessageId)||0;
  return '<div class="modal-backdrop social-modal-backdrop"><section class="modal dm-report-modal" role="dialog" aria-modal="true"><div class="modal-head"><h3>Report User / Message</h3><button class="close-btn" data-action="close-modal">×</button></div><p class="xp-hint">Reports are reviewed by the Leaf Earn moderation team. Choose the closest reason.</p><form id="dm-report-form"><input type="hidden" name="message_id" value="'+messageId+'"><div class="field"><label for="dm-report-reason">Reason</label><select id="dm-report-reason" name="reason" required><option value="">Select a reason</option><option value="spam">Spam</option><option value="abuse_harassment">Abuse / Harassment</option><option value="scam">Scam</option><option value="other">Other</option></select></div><div class="field"><label for="dm-report-details">Additional details (optional)</label><textarea id="dm-report-details" name="details" rows="3" maxlength="1000" placeholder="Add context to help the review"></textarea></div><button class="btn" type="submit">Submit Report</button></form></section></div>';
 }
 if(state.modal==="dm-appearance"){
  const appearance=getDmAppearance(),themes=[["forest","Forest"],["ocean","Ocean"],["sunset","Sunset"],["violet","Violet"],["rose","Rose"],["graphite","Graphite"]],backgrounds=[["mint","Mint Breeze"],["paper","Soft Paper"],["night","Midnight"],["aurora","Aurora Glow"],["linen","Warm Linen"]];
  return '<div class="modal-backdrop dm-appearance-backdrop" data-action="dm-appearance-close"><section class="dm-appearance-sheet" role="dialog" aria-modal="true" aria-label="Chat appearance"><div class="dm-appearance-head"><div><small>PERSONALISE THIS CHAT</small><h3>Chat appearance</h3></div><button type="button" data-action="dm-appearance-close" aria-label="Close">×</button></div><b class="dm-appearance-label">Chat theme</b><div class="dm-choice-grid dm-theme-choices">'+themes.map(([id,label])=>'<button type="button" class="dm-choice dm-choice-theme dm-choice-'+id+(appearance.theme===id?" selected":"")+'" data-action="dm-set-theme" data-value="'+id+'"><i></i><span>'+label+'</span></button>').join("")+'</div><b class="dm-appearance-label">Chat background</b><div class="dm-choice-grid dm-background-choices">'+backgrounds.map(([id,label])=>'<button type="button" class="dm-choice dm-choice-bg dm-bg-choice-'+id+(appearance.background===id?" selected":"")+'" data-action="dm-set-bg" data-value="'+id+'"><i></i><span>'+label+'</span></button>').join("")+'</div><button type="button" class="dm-appearance-done" data-action="dm-appearance-close">Done</button></section></div>';
 }
 if(state.modal==="dm-actions"){
  const id=Number(state.dmActionId),msg=(m.messages||[]).find(x=>Number(x.id)===id);
  if(!msg){state.modal="messages";return ""}
  const edit=msg.from_me&&Date.now()-new Date(msg.created_at).getTime()<=900000?'<button type="button" data-action="dm-edit" data-id="'+id+'"><i>✎</i><span>Edit message</span></button>':"";
  const unsend=msg.from_me?'<button type="button" data-action="dm-unsend" data-id="'+id+'" class="danger"><i>×</i><span>Unsend for everyone</span></button>':"";
  const reportMessage=!msg.from_me?'<button type="button" data-action="dm-report-open" data-id="'+id+'"><i>⚑</i><span>Report message</span></button>':"";
  return '<div class="modal-backdrop dm-actions-backdrop" data-action="dm-actions-close"><section class="dm-actions-sheet" role="dialog" aria-modal="true" aria-label="Message actions"><div class="dm-actions-handle"></div><div class="dm-actions-preview">'+esc(msg.body)+'</div><div class="dm-actions-list"><button type="button" data-action="dm-reply" data-id="'+id+'"><i>↩</i><span>Reply</span></button><button type="button" data-action="dm-copy" data-id="'+id+'"><i>▢</i><span>Copy message</span></button><button type="button" data-action="dm-forward" data-id="'+id+'"><i>➦</i><span>Forward</span></button>'+edit+reportMessage+'<button type="button" data-action="dm-delete-me" data-id="'+id+'"><i>⌫</i><span>Delete for me</span></button>'+unsend+'</div><button type="button" class="dm-actions-cancel" data-action="dm-actions-close">Cancel</button></section></div>';
 }
 if(state.modal==="dm-forward"){
  const rows=(state.dmForwardResults||[]).map(x=>'<button type="button" class="dm-forward-user" data-action="dm-forward-to" data-username="'+esc(x.username)+'">'+AvatarWithFrame(x,36)+'<span><b>'+esc(x.display_name||"Leaf User")+'</b><small>'+esc(x.username)+'</small></span></button>').join("");
  return '<div class="modal-backdrop social-modal-backdrop"><section class="modal dm-forward-modal" role="dialog" aria-modal="true"><div class="modal-head"><h3>Forward message</h3><button class="close-btn" data-action="dm-forward-cancel">×</button></div><div class="field"><label>Find a Leaf Earn user</label><input id="dm-forward-search" type="search" value="'+esc(state.dmForwardQuery||"")+'" placeholder="Search name or @username"></div><div id="dm-forward-results">'+(rows||'<div class="empty">Search for a user to forward this message.</div>')+'</div></section></div>';
 }
 if(state.modal==="messages"){
  const messages=m.messages||[],latestOutgoing=messages.reduce((last,x,i)=>x.from_me?i:last,-1);let lastDate="";
  const rows=messages.map((x,i)=>{const key=dmDateKey(x.created_at),separator=key!==lastDate?'<div class="dm-date-separator"><span>'+esc(dmDateLabel(x.created_at))+'</span></div>':"";lastDate=key;const reply=x.reply_body?'<div class="dm-reply-preview">'+esc(x.reply_body)+'</div>':"";const edit=x.from_me&&Date.now()-new Date(x.created_at).getTime()<=900000?'<button type="button" data-action="dm-edit" data-id="'+x.id+'">Edit</button>':"";const unsend=x.from_me?'<button type="button" data-action="dm-unsend" data-id="'+x.id+'">Unsend</button>':"";return separator+'<div class="dm-bubble '+(x.from_me?"mine":"theirs")+'" data-message-id="'+x.id+'">'+reply+'<p>'+esc(x.body)+'</p><div class="dm-message-meta"><time>'+esc(dmTimestamp(x.created_at))+'</time>'+(x.edited?'<small>(edited)</small>':'')+'<button type="button" class="dm-action-trigger" data-action="dm-actions-open" data-id="'+x.id+'" aria-label="Message actions">⋯</button></div></div>'+(x.from_me&&i===latestOutgoing?'<div class="dm-receipt-row"><span class="dm-receipt">'+esc(dmReceipt(x))+'</span></div>':"")}).join("");
  const reply=state.dmReply?'<div class="dm-reply-compose"><span><b>Replying to</b><small>'+esc(state.dmReply.body)+'</small></span><button type="button" data-action="dm-reply-cancel">×</button></div>':"";const appearance=getDmAppearance();
  return '<div class="modal-backdrop social-modal-backdrop"><section class="modal dm-modal dm-theme-'+appearance.theme+' dm-bg-'+appearance.background+' '+(state.dmFullscreen?"dm-modal-fullscreen":"")+'" role="dialog" aria-modal="true"><div class="modal-head dm-chat-header"><button class="dm-chat-profile-link" data-action="message-header-profile" aria-label="Open public profile">'+AvatarWithFrame({avatar_id:m.recipient?.avatar_id,frame_class:m.recipient?.frame_class},44)+'<span><h3>'+esc(m.recipient?.display_name||"Messages")+'</h3><small>'+esc(m.recipient?.username||state.messageTarget||"")+'</small></span></button><button class="dm-appearance-trigger" type="button" data-action="dm-appearance-open" aria-label="Chat appearance" title="Chat appearance">◐</button><button class="close-btn dm-safety-trigger" type="button" data-action="dm-safety-open" aria-label="Chat safety options" title="Chat safety options">⋮</button><button class="close-btn" data-action="dm-fullscreen" aria-label="Toggle fullscreen">'+(state.dmFullscreen?"⊖":"⛶")+'</button><button class="close-btn" data-action="close-modal">×</button></div><div class="dm-thread" id="dm-thread">'+(rows||'<div class="empty">Start a respectful conversation.</div>')+'</div>'+reply+'<form id="message-form" class="dm-compose"><textarea name="body" maxlength="1000" rows="2" placeholder="Write a message…" required></textarea><button class="btn" type="submit">Send</button></form></section></div>';
 }
 if(state.modal==="connections"){
  return '<div class="modal-backdrop social-modal-backdrop" data-action="dismiss-modal"><section class="modal social-connections-modal" role="dialog" aria-modal="true" onclick="event.stopPropagation()"><div class="modal-head"><h3>'+esc(m.kind==="following"?"Following":"Followers")+'</h3><button class="close-btn" data-action="close-modal">×</button></div>'+(m.results?.length?m.results.map(socialRow).join(""):'<div class="empty">No public '+esc(m.kind||"followers")+' to show yet.</div>')+'</section></div>';
 }
 if(state.modal==="offerwall")return "";
 if(state.modal==="reward-cooldown"){
  const end=Number(m.cooldownEndTime||0),left=Math.max(0,Math.ceil((end-Date.now())/1000)),progress=Math.max(0,Math.min(100,((end-Date.now())/10000)*100));
  const label=String(m.rewardLabel||"Coins"),isSeed=/leaf|seed/i.test(label),headline=isSeed?"+"+num(m.reward)+" Leaf":"+"+num(m.reward)+" Gold Leaf Coins",buttonReady=isSeed?"Collect +"+num(m.reward)+" Leaf • Continue":"Collect +"+num(m.reward)+" Coins • Continue";
  return `<style>
  .le-reward-wait-backdrop{position:fixed;inset:0;z-index:100000;display:flex;align-items:flex-end;justify-content:center;padding:0 12px calc(12px + env(safe-area-inset-bottom));background:rgba(0,0,0,.42);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
  .le-reward-wait-sheet{--reward-accent:var(--theme-primary,var(--forest,#15803d));--reward-dark:var(--theme-dark,var(--forest-dark,#14532d));--reward-tint:var(--theme-tint,var(--tint,#f8faf8));--reward-card:var(--theme-card,var(--card,#fff));--reward-ink:var(--theme-dark,var(--ink,#173322));position:relative;isolation:isolate;overflow:hidden;width:min(100%,440px);padding:12px 22px 20px;border:1px solid color-mix(in srgb,var(--reward-accent) 22%,transparent);border-radius:28px 28px 24px 24px;background:var(--reward-card);box-shadow:0 18px 54px rgba(0,0,0,.28);text-align:center;color:var(--reward-ink);animation:leRewardSheetIn .36s cubic-bezier(.2,.85,.25,1) both}
  @keyframes leRewardSheetIn{from{transform:translateY(100%)}to{transform:translateY(0)}}
  .le-reward-handle{width:42px;height:4px;margin:0 auto 15px;border-radius:9px;background:color-mix(in srgb,var(--reward-ink) 24%,transparent)}
  .le-reward-emblem-wrap{position:relative;width:112px;height:112px;margin:0 auto 10px;display:grid;place-items:center;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,#e7b83f 26%,var(--reward-tint)) 0%,color-mix(in srgb,#e7b83f 12%,transparent) 54%,transparent 72%);filter:drop-shadow(0 7px 16px rgba(186,137,34,.18))}
  .le-reward-emblem{position:relative;z-index:1;width:82px;height:82px;object-fit:contain;border-radius:50%;filter:drop-shadow(0 5px 8px rgba(119,78,9,.28));animation:leCoinCelebrate .65s cubic-bezier(.2,1.3,.4,1) both}
  @keyframes leCoinCelebrate{from{transform:scale(.62) rotate(-14deg);opacity:0}to{transform:scale(1) rotate(0);opacity:1}}
  .le-reward-spark{position:absolute;color:#c99a32;font-size:17px;line-height:1;text-shadow:0 1px 7px rgba(226,183,75,.35);animation:leSparkle 2s ease-in-out infinite}
  .le-reward-spark.s1{top:10px;left:5px}.le-reward-spark.s2{top:17px;right:3px;font-size:13px;animation-delay:.5s}.le-reward-spark.s3{bottom:9px;left:14px;font-size:12px;animation-delay:1s}.le-reward-spark.s4{bottom:15px;right:12px;animation-delay:.25s}
  @keyframes leSparkle{0%,100%{transform:scale(.72) rotate(0);opacity:.48}50%{transform:scale(1.16) rotate(18deg);opacity:1}}
  .le-reward-status{display:inline-flex;align-items:center;gap:6px;margin:0 auto 9px;padding:6px 11px;border:1px solid color-mix(in srgb,var(--reward-accent) 24%,transparent);border-radius:99px;background:color-mix(in srgb,var(--reward-accent) 10%,var(--reward-card));color:var(--reward-accent);font-size:9px;font-weight:950;letter-spacing:1.35px}
  .le-reward-headline{margin:0;color:var(--reward-ink);font-size:clamp(23px,6vw,28px);line-height:1.16;font-weight:950;letter-spacing:-.8px}
  .le-reward-subtitle{margin:7px 0 17px;color:color-mix(in srgb,var(--reward-ink) 65%,transparent);font-size:12px;font-weight:650}
  .le-reward-continue{position:relative;isolation:isolate;overflow:hidden;width:100%;min-height:56px;padding:0 16px;border:1px solid color-mix(in srgb,var(--reward-accent) 20%,transparent);border-radius:17px;background:color-mix(in srgb,var(--reward-accent) 11%,var(--reward-card));color:var(--reward-accent);font-size:14px;font-weight:900;letter-spacing:.05px;transition:background .3s ease,color .3s ease,box-shadow .3s ease,transform .2s ease}
  .le-reward-continue:before{content:"";position:absolute;z-index:-1;inset:0 auto 0 0;width:var(--wait-progress,0%);border-radius:inherit;background:linear-gradient(90deg,color-mix(in srgb,var(--reward-accent) 20%,var(--reward-card)),color-mix(in srgb,var(--reward-accent) 12%,var(--reward-card)));transition:width .2s linear}
  .le-reward-continue:disabled{cursor:wait;box-shadow:none}
  .le-reward-continue.is-ready{border-color:var(--reward-accent);background:var(--theme-primary,var(--reward-accent));color:var(--theme-button-text,#fff);box-shadow:0 8px 22px color-mix(in srgb,var(--reward-accent) 28%,transparent);transform:translateY(-1px)}
  .le-reward-continue.is-ready:before{width:100%;background:transparent}
  .le-reward-wait-sheet .le-reward-handle{background:color-mix(in srgb,var(--reward-ink) 24%,transparent)}
  @media(prefers-reduced-motion:reduce){.le-reward-wait-sheet,.le-reward-emblem,.le-reward-spark{animation:none}.le-reward-continue,.le-reward-continue:before{transition:none}}
  </style><div class="le-reward-wait-backdrop" role="dialog" aria-modal="true" aria-label="Reward confirmed"><section class="le-reward-wait-sheet"><div class="le-reward-handle"></div><div class="le-reward-emblem-wrap"><span class="le-reward-spark s1">✦</span><span class="le-reward-spark s2">✧</span><span class="le-reward-spark s3">✧</span><span class="le-reward-spark s4">✦</span>${isSeed?leafIconMarkup("le-reward-emblem"):'<img class="le-reward-emblem" src="/assets/leaf-coin-gold.webp" alt="Gold Leaf Coin" width="82" height="82">' }</div><div class="le-reward-status">✓ REWARD CONFIRMED</div><h2 class="le-reward-headline">${headline}</h2><p class="le-reward-subtitle">${isSeed?"Your leaf has been added successfully.":"Your Gold Leaf Coins have been credited successfully."}</p><button class="le-reward-continue ${left===0?"is-ready":""}" id="le-reward-continue" data-action="cooldown-continue" style="--wait-progress:${progress}%" ${left>0?"disabled":""}>${left>0?"Continue in "+left+"s...":buttonReady}</button></section></div>`;
 }
 /* Simulated reward-ad preview removed: only the native Unity callback can unlock a reward. */
 if(state.modal==="reward-cooldown"||state.modal==="ad-cooldown"){state.modal="";state.modalData=null;state.showCooldownModal=false;return "";}
 if(state.modal==="reward-cooldown"){
  const fact=cooldownFacts[(Number(m.factIndex)||0)%cooldownFacts.length];
  const cooldownSecondsLeft=m.ready?0:Math.max(0,Math.ceil((Number(m.cooldownEndTime||m.endsAt||0)-Date.now())/1000));
  if(cooldownSecondsLeft===0&&Number(m.cooldownEndTime||m.endsAt||0)>0)m.secondsLeft=0;
  return `<style>
  .reward-cooldown-backdrop{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;overflow:auto;padding:18px;background:radial-gradient(circle at 50% 10%,rgba(74,222,128,.24),transparent 44%),rgba(8,24,15,.78);backdrop-filter:blur(10px)}
  .reward-cooldown-card{width:min(100%,400px);padding:25px 22px 22px;border:1px solid rgba(255,255,255,.8);border-radius:28px;background:linear-gradient(160deg,#fff 0%,#f2faf2 100%);box-shadow:0 28px 90px rgba(0,0,0,.3);text-align:center;color:#183d2b}
  .reward-checkmark{width:58px;height:58px;margin:0 auto 10px;border-radius:20px;display:grid;place-items:center;background:#def6e4;color:#168347;font-size:30px;font-weight:900;animation:rewardPop .5s cubic-bezier(.2,1.5,.4,1) both;box-shadow:inset 0 0 0 1px #c9ecd2}
  @keyframes rewardPop{from{transform:scale(.5) rotate(-18deg);opacity:0}to{transform:scale(1) rotate(0);opacity:1}}
  .reward-cooldown-ring{width:150px;height:150px;margin:18px auto 14px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#22a45a 0%,#e6efe8 0);position:relative;box-shadow:0 10px 28px rgba(22,101,52,.13)}
  .reward-cooldown-ring:before{content:"";position:absolute;inset:10px;border-radius:50%;background:#fff;box-shadow:inset 0 0 0 1px #e5eee6}
  .reward-cooldown-number{position:relative;z-index:1;font-size:46px;line-height:1;font-weight:900;letter-spacing:-2px;color:#17452d;font-variant-numeric:tabular-nums}
  .reward-cooldown-unit{position:relative;z-index:1;display:block;margin-top:5px;font-size:10px;font-weight:800;letter-spacing:2px;color:#6c8875;line-height:1.2}
  .reward-fact-card{padding:15px;text-align:left;border:1px solid #dcecdf;border-radius:18px;background:linear-gradient(135deg,#f6fcf5,#fff);min-height:116px}
  .reward-fact-tag{font-size:9px;font-weight:900;letter-spacing:1.5px;color:#388456}
  .reward-fact-title{margin:6px 0 5px;font-size:15px;font-weight:850;color:#214b32}
  .reward-fact-body{margin:0;font-size:12px;line-height:1.5;color:#718477}
  .reward-next-fact{margin-top:10px;border:0;background:transparent;color:#277446;font-size:12px;font-weight:850;padding:8px 12px}
  .reward-continue{width:100%;margin-top:14px;padding:14px 18px;border:0;border-radius:15px;background:linear-gradient(110deg,#15803d,#22a45a);color:white;font-size:14px;font-weight:900;box-shadow:0 8px 20px rgba(21,128,61,.2)}
  .reward-continue:disabled{background:#cbd8ce;color:#718477;box-shadow:none}
  @media(prefers-reduced-motion:reduce){.reward-checkmark{animation:none}}
  </style><div class="reward-cooldown-backdrop" role="dialog" aria-modal="true" aria-label="Reward credited and cooldown"><section class="reward-cooldown-card"><div class="reward-checkmark">✓</div><div style="font-size:9px;font-weight:900;letter-spacing:2px;color:#4d8660">REWARD CONFIRMED</div><h2 style="margin:7px 0 5px;font-size:23px;font-weight:900;letter-spacing:-.6px">+${num(m.reward)} ${esc(m.rewardLabel||"Gold Leaf Coins")} Credited!</h2><p style="margin:0;color:#698071;font-size:12px;line-height:1.5">Your reward has been recorded successfully.</p><div class="reward-cooldown-ring" id="ad-cooldown-ring"><div style="position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px"><span class="reward-cooldown-number" id="ad-cooldown-number">${String(cooldownSecondsLeft).padStart(2,"0")}</span><span class="reward-cooldown-unit">SECONDS</span></div></div><p id="ad-cooldown-message" style="margin:0 0 13px;color:#557562;font-size:12px;font-weight:750">${cooldownSecondsLeft>0?"Preparing your reward in "+cooldownSecondsLeft+"s...":"You can continue on this screen."}</p><div class="reward-fact-card"><div class="reward-fact-tag">${esc(fact.tag)}</div><div class="reward-fact-title">${esc(fact.title)}</div><p class="reward-fact-body">${esc(m.revealed&&fact.answer?fact.answer:fact.body)}</p>${fact.answer?'<button class="reward-next-fact" data-action="cooldown-reveal">'+(m.revealed?'Hide Answer':'Tap to Reveal Answer')+'</button>':''}</div><button class="reward-next-fact" data-action="cooldown-next-fact">Next Riddle / Fact ↗</button><button class="reward-continue" id="cooldown-continue" data-action="cooldown-continue" ${cooldownSecondsLeft>0?"disabled":""}>${cooldownSecondsLeft>0?"Continue in "+cooldownSecondsLeft+"s...":"Continue on this screen"}</button></section></div>`;
 }
 if(state.modal==="ad-cooldown")return `<style>
 .ad-cooldown-backdrop{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:22px;background:radial-gradient(circle at 50% 15%,rgba(74,222,128,.22),transparent 42%),rgba(8,24,15,.78);backdrop-filter:blur(9px)}
 .ad-cooldown-card{width:min(100%,390px);padding:30px 24px 25px;border:1px solid rgba(255,255,255,.75);border-radius:28px;background:linear-gradient(160deg,#fff 0%,#f1faef 100%);box-shadow:0 28px 90px rgba(0,0,0,.28);text-align:center;color:#183d2b}
 .ad-cooldown-mark{width:54px;height:54px;margin:0 auto 13px;border-radius:18px;display:grid;place-items:center;background:#e0f4e3;color:#247344;font-size:27px;box-shadow:inset 0 0 0 1px #cce8d1}
 .ad-cooldown-ring{width:158px;height:158px;margin:22px auto 18px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#4ade80 100%,#e6efe8 0);position:relative;box-shadow:0 10px 28px rgba(22,101,52,.13)}
 .ad-cooldown-ring:before{content:"";position:absolute;inset:10px;border-radius:50%;background:#fff;box-shadow:inset 0 0 0 1px #e5eee6}
 .ad-cooldown-number{position:relative;z-index:1;font-size:47px;line-height:1;font-weight:900;letter-spacing:-2px;color:#17452d;font-variant-numeric:tabular-nums}
 .ad-cooldown-unit{position:relative;z-index:1;margin-top:-30px;font-size:10px;font-weight:800;letter-spacing:2px;color:#6c8875}
 .ad-cooldown-progress{height:7px;margin:18px 0 12px;border-radius:20px;background:#e3eee4;overflow:hidden}
 .ad-cooldown-progress i{display:block;width:100%;height:100%;border-radius:20px;background:linear-gradient(90deg,#166534,#4ade80);transform-origin:left;animation:adCooldownShrink 30s linear forwards}
 @keyframes adCooldownShrink{to{transform:scaleX(0)}}
 @media(prefers-reduced-motion:reduce){.ad-cooldown-progress i{animation:none}}
 </style><div class="ad-cooldown-backdrop" role="dialog" aria-modal="true" aria-label="Reward ad cooldown"><section class="ad-cooldown-card"><div class="ad-cooldown-mark">✓</div><div style="font-size:10px;font-weight:900;letter-spacing:2px;color:#4d8660">REWARD CONFIRMED</div><h2 style="margin:8px 0 5px;font-size:25px;font-weight:900;letter-spacing:-.7px">Nice work!</h2><p style="margin:0;color:#698071;font-size:13px;line-height:1.55">Your rewarded video was completed successfully.</p><div style="display:inline-flex;align-items:center;gap:7px;margin-top:15px;padding:9px 14px;border-radius:30px;background:#e7f6e8;color:#1c6538;font-weight:900;font-size:14px">＋${num(m.reward)} coins added</div><div class="ad-cooldown-ring" id="ad-cooldown-ring"><div style="display:grid;justify-items:center"><span class="ad-cooldown-number" id="ad-cooldown-number">30</span><span class="ad-cooldown-unit">SECONDS</span></div></div><h3 style="margin:0;font-size:16px;font-weight:850">Take a quick breather</h3><p style="margin:7px 0 0;color:#718477;font-size:12px;line-height:1.5">Your next rewarded slot will be available when this timer finishes.</p><div class="ad-cooldown-progress"><i></i></div><small style="color:#8a9b8d;font-size:10px">Please keep Leaf Earn open until the countdown ends.</small></section></div>`;
 if(state.modal==="scratch-win")return `<div class="modal-backdrop spin-win-backdrop" role="dialog" aria-modal="true"><section class="modal spin-win-card"><div class="spin-win-confetti">✦ ✧ ✦ ✧ ✦</div><div class="spin-win-coin"><img src="/assets/leaf-coin-gold.webp" alt="Gold Leaf Coin"></div><div class="spin-win-kicker">SCRATCH REWARD UNLOCKED</div><h2>YOU WON!</h2><div class="spin-win-prize">+${num(m.reward)} <small>Gold Leaf Coins</small></div><button class="btn spin-collect" data-action="scratch-collect">Collect &amp; Next Card</button></section></div>`;if(state.modal==="spin-win")return `<div class="modal-backdrop spin-win-backdrop" role="dialog" aria-modal="true"><section class="modal spin-win-card"><div class="spin-win-confetti">✦ ✧ ✦ ✧ ✦</div><div class="spin-win-coin"><img src="/assets/leaf-coin-gold.webp" alt="Gold Leaf Coin"></div><div class="spin-win-kicker">REWARD UNLOCKED</div><h2>YOU WON!</h2><div class="spin-win-prize">+${num(m.reward)} <small>Gold Leaf Coins</small></div><button class="btn spin-collect" data-action="spin-collect">Collect & Continue</button></section></div>`;if(state.modal==="mystery-win")return `<div class="modal-backdrop mystery-backdrop" role="dialog" aria-modal="true"><div class="modal mystery-win-card"><div class="mystery-confetti">✦ ✧ ✦</div><div class="mystery-chest">🎁</div><div class="eyebrow">DAILY MYSTERY BOX OPENED</div><h2>You grew your balance!</h2><p>Your surprise reward is</p><div class="mystery-reward">+${num(m.reward)} <small>GOLD LEAF COINS</small></div><button class="btn" data-action="close-modal" style="width:100%">Awesome</button></div></div>`;
 if(state.modal==="redeem"){const isUpi=m.payment_method==="upi";return `<div class="modal-backdrop" data-action="dismiss-modal"><div class="modal" onclick="void(0)"><div class="modal-head"><h3>${isUpi?"Confirm UPI payout":"Confirm gift-card request"}</h3><button class="close-btn" data-action="close-modal" ${state.redemptionSubmitting?"disabled":""}>×</button></div><p>Request ₹<b>${num(m.value_inr)}</b> for <b>${num(m.coins_required)} coins</b> using ${isUpi?"UPI transfer":"Google Play Gift Card"}?</p>${isUpi?'<div class="field" style="margin-top:15px"><label for="upi-id">Your UPI ID</label><input id="upi-id" type="text" maxlength="120" placeholder="name@bank" autocomplete="off" autocapitalize="none" required></div>':""}<div class="redeem-error" id="redeem-error" role="alert" aria-live="polite">${esc(state.redemptionError||"")}</div><button class="btn redeem-confirm" data-action="confirm-redeem" data-id="${m.id}" style="width:100%;color:#fff" ${state.redemptionSubmitting?"disabled":""}>${state.redemptionSubmitting?"Submitting…":"Confirm request"}</button></div></div>`;}
 if(state.modal==="offerwall")return `<div class="offerwall-fullscreen" role="dialog" aria-modal="true" aria-label="Leaf Earn partner offers" style="position:fixed;inset:0;z-index:99999;background:#f4faF3;display:flex;flex-direction:column;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)">
 <header style="flex:0 0 auto;background:#fff;border-bottom:1px solid #e1ebdf;box-shadow:0 3px 14px rgba(25,65,42,.06);padding:10px 14px 12px">
  <div style="display:flex;align-items:center;gap:12px;min-height:48px">
   <button type="button" data-action="close-modal" aria-label="Back to Leaf Earn" style="width:42px;height:42px;flex:0 0 42px;border:1px solid #dce8dc;border-radius:14px;background:#f6fbf4;color:#20583b;font-size:25px;line-height:1">‹</button>
   <div style="width:54px;height:54px;flex:0 0 54px;border-radius:12px;background:transparent;display:grid;place-items:center;overflow:hidden"><img src="/assets/leaf-earn-brand.webp" alt="Leaf Earn logo" style="width:100%;height:100%;object-fit:contain;border-radius:12px"></div>
   <div style="min-width:0;flex:1"><div style="font-size:17px;font-weight:800;letter-spacing:-.3px;color:#193d2c">Leaf Earn</div><div style="font-size:11px;color:#718276;margin-top:2px">PARTNER REWARDS</div></div>
   <span style="font-size:10px;font-weight:700;letter-spacing:.4px;color:#26734a;background:#e9f5e7;border-radius:20px;padding:7px 9px;white-space:nowrap">CPALEAD</span>
  </div>
  <div style="padding:11px 2px 0;display:flex;align-items:center;justify-content:space-between;gap:10px">
   <div style="min-width:0"><div style="font-size:14px;font-weight:750;color:#244333">Discover offers</div><div style="font-size:11px;line-height:1.4;color:#758477;margin-top:3px">Complete eligible partner offers to earn coins</div></div>
   <a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer" style="flex:0 0 auto;text-decoration:none;border:1px solid #dce8dc;border-radius:12px;padding:9px 11px;background:#fff;color:#24583d;font-size:11px;font-weight:700">Open in browser ↗</a>
  </div>
 </header>
 <div style="flex:1;min-height:0;background:#f8fafc;position:relative">
  <iframe src="${esc(m.url)}" title="CPALead partner offers" allow="clipboard-read; clipboard-write" referrerpolicy="strict-origin-when-cross-origin" style="position:absolute;inset:0;width:100%;height:100%;border:0;background:#f8fafc"></iframe>
 </div>
 <footer style="flex:0 0 auto;padding:8px 14px calc(8px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #e3ece1;text-align:center;color:#879489;font-size:10px">Offer availability varies by country, device and advertiser eligibility</footer>
 </div>`;
 if(state.modal==="task")return `<div class="modal-backdrop" data-action="dismiss-modal"><div class="modal" onclick="void(0)"><div class="modal-head"><h3>${esc(m.title)}</h3><button class="close-btn" data-action="close-modal">×</button></div><p>${esc(m.description)}</p><p style="margin:10px 0">Reward: <b>${num(m.reward_coins)} coins</b> · ${m.estimated_minutes} min</p>${m.requirements?'<div class="notice">'+esc(m.requirements)+'</div>':""}${m.external_url&&/^https:\/\//i.test(m.external_url)?'<p style="margin:12px 0"><a class="quiet-link" href="'+esc(m.external_url)+'" target="_blank" rel="noopener noreferrer">Open partner activity ↗</a></p>':""}${m.category==="YouTube / Video Watch"?'<div class="notice">This YouTube video is informational only. Leaf Earn cannot reward paid views or treat elapsed time as proof of a valid view.</div><form id="task-form" style="display:none"><div class="field"><label>Completion note or provider reference (if required)</label>':'<form id="task-form"><div class="field"><label>Completion note or provider reference (if required)</label>'}<textarea name="proof_text" rows="3" placeholder="Add a brief completion note"></textarea></div><button class="btn" style="width:100%">Submit for verification</button></form></div></div>`;
 if(state.modal==="edit-profile"){
  const g=state.profile||{},p=g.profile||{},c=g.cosmetics||{},unlockedFrames=c.unlocked_frames||["bronze_basic"],unlockedThemes=c.unlocked_themes||["classic_white_lime"],unlockedAvatars=c.unlocked_avatars||["leaf_striker"];
  // Avatar picker visuals always come from the current nine-cell starter sheet.
  const avatarIds=g.preset_avatars||Object.keys(STARTER_AVATAR_META),frames=["bronze_basic","silver_metallic","gold_radiant","diamond_frame","emerald_crown"],themes=["classic_white_lime","mint_dew","sunset_gold","diamond_mint_cyan","emerald_night","ocean_sapphire","rose_quartz","violet_dusk","crimson_flare","graphite_aurora"];
  const tierOrder=["bronze","silver","gold","diamond","emerald"],currentTier=p.current_tier||"bronze",unlockedTierIds=p.unlocked_tiers||["bronze"],tierAllowed=t=>p.creator_badge===true||tierOrder.indexOf(currentTier)>=tierOrder.indexOf(t)||unlockedTierIds.includes(t);
  const frameLabel=x=>({bronze_basic:"Bronze",silver_metallic:"Silver",gold_radiant:"Gold",diamond_frame:"Diamond King",emerald_crown:"Emerald"})[x]||x;
  const themeLabel=x=>({classic_white_lime:"Classic White-Lime",mint_dew:"Mint Dew",sunset_gold:"Sunset Gold",diamond_mint_cyan:"Diamond Ice",emerald_night:"Emerald Night",ocean_sapphire:"Ocean Sapphire",rose_quartz:"Rose Quartz",violet_dusk:"Violet Dusk",crimson_flare:"Crimson Flare",graphite_aurora:"Graphite Aurora"})[x]||x;
  const frameTier={bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"},themeTier={classic_white_lime:"bronze",mint_dew:"silver",ocean_sapphire:"silver",sunset_gold:"gold",rose_quartz:"gold",diamond_mint_cyan:"diamond",violet_dusk:"diamond",crimson_flare:"diamond",emerald_night:"emerald",graphite_aurora:"emerald"},bannerTier={mint_breeze:"bronze",cyber_emerald_matrix:"silver",royal_gold_nebula:"gold",sovereign_crown_velvet:"emerald",soft_mint_wave:"bronze",emerald_forest:"silver",royal_gold_dusk:"gold",midnight_aura:"diamond",obsidian_emerald:"emerald",diamond_aurora:"diamond",royal_velvet:"gold"},nameStyleTier={classic_forest:"bronze",silver_shimmer:"silver",royal_gold:"gold",diamond_king:"diamond",emerald_legend:"emerald"};
  const unlockedFrameSet=new Set(unlockedFrames),unlockedThemeSet=new Set(unlockedThemes),unlockedAvatarSet=new Set(unlockedAvatars);
  const tile=(group,id,title,selected,owned,visual,extra="")=>'<label class="cosmetic-tile '+(selected?"selected ":"")+(owned?"":"locked")+'"><input type="radio" name="'+group+'" value="'+esc(id)+'" '+(selected?"checked ":"")+'><span class="cosmetic-visual '+extra+'">'+visual+(owned?"":'<i class="cosmetic-lock">🔒</i>')+'</span><b>'+esc(title)+'</b></label>';
  const unlockedBadges=(g.badges||[]).filter(x=>Number(x.current_tier)>0),featured=p.featured_badge_ids||[];
  const featuredSlots=[0,1,2].map(i=>{const id=featured[i],b=unlockedBadges.find(x=>x.badge_family_id===id);return '<div class="cosmetic-feature-slot">'+(id?badgeSprite(id,b?.current_tier||0,false)+'<b>'+esc(prettyBadgeName(id))+'</b>':'<span class="cosmetic-empty-slot">＋</span><small>Empty</small>')+'</div>'}).join("");
  return '<div class="modal-backdrop"><div class="modal xp-customise-modal"><div class="modal-head"><h3>Profile Customisation Hub</h3><button class="close-btn" data-action="close-modal">×</button></div><form id="profile-form">'+
   '<div class="xp-live-preview profile-card-theme-'+esc(p.equipped_theme_id||"classic_white_lime")+'"><div class="eyebrow">LIVE PREVIEW</div><div class="xp-preview-banner banner-'+esc(p.profile_banner_id||"soft_mint_wave")+'" id="xp-preview-banner">'+profileBannerLayer(p.profile_banner_id||"soft_mint_wave")+'</div><div class="xp-preview-avatar sprite-frame sprite-frame-'+(({bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"})[p.equipped_frame_id]||"bronze")+'" id="xp-preview-avatar"><span class="avatar-face">'+avatarVisual(p.avatar_id)+'</span></div><b id="xp-preview-name" class="name-style-'+esc(p.name_style_id||"classic_forest")+'">'+esc(p.display_name||"Leaf User")+'</b><small id="xp-preview-handle">'+esc(p.username||"@leaf_user")+'</small><small id="xp-preview-bio">'+esc(p.bio||"")+'</small>'+(p.creator_badge?'<span class="creator-tier-pill">'+creatorBadgeImage()+'Verified Creator</span>':'<span class="xp-tier-pill">'+esc(({bronze:"BRONZE",silver:"SILVER",gold:"GOLD",diamond:"DIAMOND · DIAMOND KING",emerald:"EMERALD"})[p.current_tier||"bronze"])+'</span>')+'</div>'+
   '<div class="field"><label>Display name · 3–20 characters</label><input name="display_name" maxlength="20" minlength="3" value="'+esc(p.display_name||"")+'" required></div>'+
   '<div class="field"><label>@Username · lower-case handle</label><input name="username" maxlength="21" value="'+esc(p.username||"")+'" '+(p.username_can_change===false?'readonly':'')+' required><small>'+(p.username_can_change===false?'Username changes are on a 30-day cooldown. Available: '+date(p.username_change_available_at):'You can change your username once every 30 days.')+'</small></div>'+
   '<div class="field"><label>Bio · up to 80 characters</label><textarea name="bio" rows="2" maxlength="80" placeholder="A short line about you">'+esc(p.bio||"")+'</textarea></div>'+
   '<section class="cosmetic-section"><div class="cosmetic-section-head"><b>Preset Avatars</b><small>Choose your profile identity</small></div><div class="cosmetic-avatar-grid">'+avatarIds.map(id=>tile("avatar_id",id,prettyBadgeName(id),id===(p.avatar_id||"leaf_striker"),!!STARTER_AVATAR_META[id]||unlockedAvatarSet.has(id)||tierAllowed(({golden_leaf:"silver",diamond_guardian:"diamond",emerald_crown:"emerald"})[id]||"bronze"),avatarVisual(id))).join("")+'</div></section>'+
   '<section class="cosmetic-section"><div class="cosmetic-section-head"><b>Tier Avatar Frames</b><small>Unlock with Profile Tiers</small></div><div class="cosmetic-frame-grid">'+frames.map(id=>tile("equipped_frame_id",id,frameLabel(id),id===(p.equipped_frame_id||"bronze_basic"),unlockedFrameSet.has(id)||tierAllowed(frameTier[id]),'<span class="avatar-with-frame sprite-frame sprite-frame-'+frameTier[id]+' cosmetic-frame-avatar"><span class="avatar-face">'+avatarVisual(p.avatar_id)+'</span></span>')).join("")+'</div></section>'+
   '<section class="cosmetic-section"><div class="cosmetic-section-head"><b>Card Themes</b><small>Visual style for your profile cards</small></div><div class="cosmetic-theme-grid">'+themes.map(id=>tile("equipped_theme_id",id,themeLabel(id),id===(p.equipped_theme_id||"classic_white_lime"),unlockedThemeSet.has(id)||tierAllowed(themeTier[id]),'<span class="theme-swatch theme-'+id+'"></span>')).join("")+'</div></section>'+
   '<section class="cosmetic-section"><div class="cosmetic-section-head"><b>Profile Banner / Background</b><small>Higher tiers unlock more looks</small></div><div class="cosmetic-banner-grid">'+[["soft_mint_wave","Mint Breeze · Starter"],["cyber_emerald_matrix","Cyber Emerald Matrix · Silver"],["royal_gold_nebula","Royal Gold Nebula · Gold"],["diamond_aurora","Diamond Prism Aurora · Diamond King"],["obsidian_emerald","Obsidian Dragon Fire · Emerald"],["sovereign_crown_velvet","Sovereign Crown Velvet · Emerald / Creator"],["royal_velvet","Sovereign Royal Velvet · Gold / Creator Pass"]].map(([id,title])=>tile("profile_banner_id",id,title,id===(p.profile_banner_id||"soft_mint_wave"),tierAllowed(bannerTier[id]),'<span class="banner-swatch banner-'+id+'">'+profileBannerLayer(id,true)+'</span>')).join("")+'</div></section>'+
   ''+
   '<section class="cosmetic-section"><div class="cosmetic-section-head"><b>Premium Name Styles & Colors</b><small>One style per unlocked tier</small></div><div class="cosmetic-name-grid">'+[["classic_forest","Classic Forest","bronze"],["silver_shimmer","Silver Shimmer","silver"],["royal_gold","Royal Gold","gold"],["diamond_king","Diamond King","diamond"],["emerald_legend","Emerald Legend","emerald"]].map(([id,title,t])=>tile("name_style_id",id,title,id===(p.name_style_id||"classic_forest"),tierAllowed(nameStyleTier[id]),'<span class="name-style-'+id+'">Leaf</span>')).join("")+'</div></section>'+
   '<section class="cosmetic-section"><div class="cosmetic-section-head"><b>Featured Badges</b><small>Choose up to 3</small></div><div class="cosmetic-feature-slots">'+featuredSlots+'</div><div class="xp-feature-picker">'+unlockedBadges.map(b=>'<label><input type="checkbox" name="featured_badge_ids" value="'+esc(b.badge_family_id)+'" '+(featured.includes(b.badge_family_id)?'checked':'')+'>'+badgeSprite(b.badge_family_id,b.current_tier,false)+'<span>'+esc(prettyBadgeName(b.badge_family_id))+'</span></label>').join("")+'</div><small>Only badges already unlocked on this account can be pinned.</small></section>'+
   '<div class="notice">Locked frames, themes and avatars can be previewed here, but the server will not save them until their tier unlocks.</div><button class="btn" type="submit" style="width:100%;margin-top:14px">Apply Changes</button></form></div></div>';
 }
 if(state.modal==="delete")return '<div class="modal-backdrop" data-action="dismiss-modal"><div class="modal" onclick="void(0)"><div class="modal-head"><h3>Request account deletion</h3><button class="close-btn" data-action="close-modal">×</button></div><p>This sends a request to the Leaf Earn admin team. Your account remains active until the request is reviewed and processed. Financial and audit records, disputes and pending redemptions may need to be retained where required.</p><form id="deletion-request-form"><div class="field"><label>Why would you like to delete your account?</label><div style="display:grid;gap:9px;margin-top:8px">'+["Not earning enough rewards","Too many ads / tasks unavailable","Privacy concerns","Created a duplicate account","Other"].map((reason,i)=>'<label style="display:flex;gap:10px;align-items:center;padding:11px 12px;border:1px solid var(--border);border-radius:12px;background:#fbfcfa"><input type="radio" name="reason" value="'+reason+'" '+(i===0?"required":"")+' style="accent-color:var(--forest)"><span>'+reason+'</span></label>').join("")+'</div></div><div class="field"><label for="deletion-explanation">Additional details (optional)</label><textarea id="deletion-explanation" name="explanation" rows="3" maxlength="2000"></textarea></div><div class="field"><label>Email re-authentication</label><button type="button" class="btn btn-line" data-action="send-delete-code">Send verification code</button><div id="deletion-reauth-code-wrap" hidden style="margin-top:10px"><label for="deletion-reauth-code">6-digit verification code</label><input id="deletion-reauth-code" name="reauth_code" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div></div><div class="field"><label for="deletion-confirmation">Type DELETE to confirm</label><input id="deletion-confirmation" name="confirmation" autocomplete="off" required></div><label class="xp-setting-row"><span>I understand that pending redemptions and legally required financial/audit records may be retained.</span><input type="checkbox" name="acknowledge_retention" value="yes" required></label><button class="btn btn-danger" type="submit" style="width:100%;margin-top:10px">Submit Deletion Request</button></form></div></div>';
 return "";
}
function render(){
 if(state.modal==="ad-cooldown"){state.modal="";state.modalData=null;state.showCooldownModal=false;}
 if(state.data)applyTheme();
 if(!state.data){root.innerHTML="";return}
 if(state.data.maintenance){root.innerHTML='<div style="min-height:100vh;display:grid;place-items:center;padding:20px"><div class="panel" style="max-width:440px;text-align:center"><div style="font-size:48px">🌿</div><h1>We’ll be right back</h1><p>Leaf Earn is undergoing scheduled maintenance. Your coin ledger and requests remain safely stored.</p><button class="btn" style="margin-top:14px" onclick="location.reload()">Try again</button></div></div>';return}
 if(state.data.needs_age_verification||state.data.needs_referral_code){
  const next=location.pathname+location.search;
  location.replace("/login?complete=1&next="+encodeURIComponent(next));
  return;
 }
 if(state.view==="scratch")requestAnimationFrame(initScratchCanvas);
 // Onboarding carousel removed; render the Home dashboard directly.
 if(state.view==="surveys"){root.style.cssText="position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;margin:0;padding:0;overflow:hidden;z-index:40";if(!root.querySelector(".leaf-cpx-survey-frame"))root.innerHTML='<div class="app-shell leaf-app leaf-cpx-fullscreen" data-view="surveys" style="position:fixed;inset:0;width:100vw;height:100dvh;margin:0;padding:0;border:0;border-radius:0;z-index:40;overflow:hidden;background:#fff"><iframe class="leaf-cpx-survey-frame" src="/surveys" title="CPX Research Surveys" allow="clipboard-read; clipboard-write" referrerpolicy="strict-origin-when-cross-origin" style="position:fixed;inset:0;width:100vw;height:100dvh;margin:0;padding:0;border:0;border-radius:0;z-index:40;background:#fff;display:block"></iframe><button type="button" data-action="cpx-home" aria-label="Return to Home" style="position:fixed;bottom:10px;left:10px;z-index:2147483647;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;margin:0;min-height:0;padding:8px 14px;border:1px solid #E5E7EB;border-radius:12px;background:#FFFFFF;color:var(--ink,#244B35);font:700 13px/1 DM Sans,system-ui,sans-serif;box-shadow:0 4px 12px rgba(0,0,0,.08);-webkit-tap-highlight-color:transparent">← Home</button><button type="button" data-action="cpx-refresh" aria-label="Refresh Surveys" style="position:fixed;bottom:10px;right:10px;z-index:2147483647;min-width:0;height:auto;padding:8px 14px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;margin:0;gap:7px;border:1px solid #E5E7EB;border-radius:12px;background:#FFFFFF;color:var(--ink,#244B35);font:700 13px/1 DM Sans,system-ui,sans-serif;box-shadow:0 4px 12px rgba(0,0,0,.08);-webkit-tap-highlight-color:transparent"><svg class="cpx-refresh-icon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6.5L20 12M4 12l2 5.5A7 7 0 0 0 18.4 15"/></svg><span>Refresh Surveys</span></button></div>'}else if(state.view==="wallet-withdrawals"||state.view==="wallet-coins"){root.removeAttribute("style");root.innerHTML='<div class="app-shell leaf-app wallet-history-page-shell" data-view="'+state.view+'"><main class="wallet-history-page-main">'+renderScreen()+'</main></div>'}else{root.removeAttribute("style");root.innerHTML='<div class="app-shell leaf-app" data-view="'+state.view+'">'+header()+'<main>'+renderScreen()+'</main>'+bottom()+modalHtml()+'</div>'}if(state.view==="quiz"&&seedCooldownRemaining()>0)startSeedCooldown();
}
window.retryLeafEarn=async()=>{root.innerHTML='<div class="loading">Loading your Leaf Earn profile…</div>';state.data=null;state.view="home";state.tab="home";lastRefreshAt=0;refreshPromise=null;await boot()};
async function boot(){
 applyTheme();
 const finishSplash=()=>{const splash=document.getElementById("launch-splash");if(splash){splash.style.opacity="0";splash.addEventListener("transitionend",()=>splash.remove(),{once:true});setTimeout(()=>splash.remove(),300)}};
 try{
  const auth=window.hatchable?.auth;
  if(!auth?.getSession){finishSplash();location.replace("/login?next="+encodeURIComponent(location.pathname+location.search));return}
  const session=await auth.getSession();
  if(!session?.user){finishSplash();location.replace("/login?next="+encodeURIComponent(location.pathname+location.search));return}
  state.session=session.user;
  // First-time eligible accounts complete referral setup before Home; returning accounts continue directly.
  const launchParams=new URLSearchParams(location.search);
  const ref=launchParams.get("ref");
  const launchNotificationId=Number(launchParams.get("notification_id")||0);
  const launchTab=launchParams.get("tab")||"";
  const launchOpen=launchParams.get("open")||"";
  const launchPeer=launchParams.get("peer")||"";
  if(launchNotificationId>0)await api("/app","POST",{action:"notification_read",id:launchNotificationId}).catch(()=>{});
  const sharedProfileMatch=location.hash.match(/^#profile\/([^/?#]+)/);
  const sharedProfile=sharedProfileMatch?decodeURIComponent(sharedProfileMatch[1]):"";
  const payload=await api("/app"+(ref?"?ref="+encodeURIComponent(ref):""));
  requestNativeFcmToken();
  registerFirebaseWebToken().catch(()=>{});
  if(payload.needs_age_verification)state.data={needs_age_verification:true};
  else {
   state.data=payload;
   if(!payload.needs_referral_code){
    state.tab=["home","wallet","leaderboard","refer","profile"].includes(launchTab)?launchTab:"home";
    if(launchTab==="wallet"||launchOpen==="redemptions"||launchOpen==="ledger")state.view="wallet";
    else if(launchTab==="leaderboard")state.view="leaderboard";
    else if(launchTab==="refer")state.view="refer";
    else if(launchOpen==="tasks")state.view="tasks";
    else if(launchOpen==="surveys")state.view="surveys";
    else if(launchOpen==="checkin")state.view="checkin";
    else if(launchOpen==="spin")state.view="spin";
    else if(launchOpen==="scratch")state.view="scratch";
    else if(launchOpen==="announcements")state.view="notifications";
    else if(launchOpen==="achievements")state.view="achievements";
    else state.view="home";
   }
   const cleanUrl=new URL(location.href);cleanUrl.searchParams.delete("notification_id");
   history.replaceState({leafEarn:true,leafIndex:0,view:state.view,tab:state.tab},"",cleanUrl.pathname+cleanUrl.search+"#"+state.view);
  }
  render();
  if(!payload.needs_age_verification&&launchOpen==="achievements")loadProfile();
  if(!payload.needs_age_verification&&launchOpen==="chat"){
   toast("Direct Messages are coming soon!");
  }
  if(sharedProfile&&!payload.needs_age_verification)await openPublicProfile("@"+sharedProfile);
  loadInboxCount().catch(()=>{});
  finishSplash();
 }catch(e){
  root.innerHTML='<div class="loading" role="alert">'+esc(friendlyMessage(e.message||"Could not load Leaf Earn."))+' <button class="btn" onclick="window.retryLeafEarn()">Retry</button></div>';
  finishSplash();
 }
}
async function postAction(action,extra={}){
 if(state.busy)return null;state.busy=true;
 try{const r=await api("/app","POST",{action,...extra});if(r.ok===false)throw new Error(r.error||"Action could not be completed");return r}
 finally{state.busy=false}
}
function isNavigationLocked(){return false}
function setNavigationLock(){navigationLockUntil=0;try{localStorage.removeItem("leaf_nav_lock_until")}catch(e){}}
let rewardCooldownTimer=null;
let adCooldownTimer=null;
const cooldownFacts=[
 {tag:"DID YOU KNOW?",title:"Leaves have tiny breathing pores",body:"Most leaves exchange gases through tiny openings called stomata. Many open and close as conditions change."},
 {tag:"QUICK BRAIN RIDDLE",title:"What gets wetter as it dries?",body:"Think it over, then tap below to reveal the answer.",answer:"A towel."},
 {tag:"LEAF EARN TIP",title:"Check your activity history",body:"Your wallet transaction list is the best place to confirm that a reward was successfully recorded."},
 {tag:"DID YOU KNOW?",title:"A sunflower tracks the sun when young",body:"Young sunflowers can follow the sun across the sky; mature flower heads usually face east."},
 {tag:"QUICK BRAIN RIDDLE",title:"I have keys but no locks. What am I?",body:"Think it over, then tap below to reveal the answer.",answer:"A piano."}
];
function startUnifiedCooldown(reward,source="reward",rewardLabel="Coins"){
 if(adCooldownTimer){clearInterval(adCooldownTimer);adCooldownTimer=null;}
 const amount=Math.max(0,Number(reward)||0),label=String(rewardLabel||"Coins"),isSeed=/leaf|seed/i.test(label);
 state.showCooldownModal=false;state.modal="reward-cooldown";
 state.modalData={reward:amount,rewardLabel:label,source:String(source||"reward"),cooldownEndTime:Date.now()+10000};
 navigationLockUntil=0;try{localStorage.removeItem("leaf_nav_lock_until")}catch(e){}
 render();
 adCooldownTimer=setInterval(()=>{
  if(state.modal!=="reward-cooldown"||!state.modalData){clearInterval(adCooldownTimer);adCooldownTimer=null;return;}
  const end=Number(state.modalData.cooldownEndTime),remaining=Math.max(0,end-Date.now()),left=Math.max(0,Math.ceil(remaining/1000)),progress=Math.max(0,Math.min(100,((10000-remaining)/10000)*100));
  const button=document.getElementById("le-reward-continue");
  if(button){button.style.setProperty("--wait-progress",progress+"%");button.disabled=left>0;button.classList.toggle("is-ready",left===0);button.textContent=left>0?"Continue in "+left+"s...":(isSeed?"Collect +"+num(amount)+" Leaf • Continue":"Collect +"+num(amount)+" Coins • Continue");}
  if(left<=0){clearInterval(adCooldownTimer);adCooldownTimer=null;}
 },100);
}
function startAdCooldown(reward){startUnifiedCooldown(reward,"rewarded-ad","Gold Leaf Coins")}
function startRewardCooldown(reward,source,label){startUnifiedCooldown(reward,source,label)}
async function closeRewardCooldown(){const source=String(state.modalData?.source||"");if(adCooldownTimer){clearInterval(adCooldownTimer);adCooldownTimer=null;}state.modal="";state.modalData=null;state.showCooldownModal=false;render();await refresh().catch(()=>{});if(source==="scratch"&&state.view==="scratch")initScratchCanvas();}
function onSpinComplete(result){startUnifiedCooldown(Number(result.coins)||0,"spin","Coins");refresh().catch(()=>{});}
function onScratchComplete(result){startUnifiedCooldown(Number(result.coins)||0,"scratch","Coins");refresh().catch(()=>{});}
let seedCooldownTimer=null;
function seedCooldownRemaining(){return Math.max(0,Math.ceil((Number(localStorage.getItem("leaf_seed_cooldown_until")||0)-Date.now())/1000))}
function startSeedCooldown(button){setNavigationLock(30);const buttons=[...document.querySelectorAll('[data-action="seed-claim"]')];if(button&&!buttons.includes(button))buttons.push(button);let left=seedCooldownRemaining()||30;localStorage.setItem("leaf_seed_cooldown_until",String(Date.now()+left*1000));buttons.forEach(x=>{x.disabled=true;x.textContent="Next leaf in "+left+"s..."});if(seedCooldownTimer)clearInterval(seedCooldownTimer);seedCooldownTimer=setInterval(()=>{left--;const countdown=document.getElementById("seed-cooldown-countdown");if(countdown)countdown.textContent="Next question unlocks in "+left+"s...";if(left<=0){clearInterval(seedCooldownTimer);seedCooldownTimer=null;localStorage.removeItem("leaf_seed_cooldown_until");buttons.forEach(x=>{if(x.isConnected){x.disabled=false;x.textContent="Claim +1 Leaf (Watch rewarded ad)"}});if(state.view==="quiz")refresh();return}buttons.forEach(x=>{if(x.isConnected)x.textContent="Next leaf in "+left+"s..."})},1000)}
async function runRewardAction(action,extra={}){
 const startView=state.view,button=document.querySelector('[data-action="'+(action==="claim_daily"?"claim-daily":action==="quiz_answer"?"quiz-answer":action==="watch_ad"?"watch-ad":action)+'"]');
 if(button)button.disabled=true;
 if(action==="claim_daily"||action==="claim-daily"){
  try{const r=await postAction("claim_daily");startRewardCooldown(r.reward,"daily-checkin","Coins");refresh().catch(()=>{})}
  catch(e){toast(e.message);if(button)button.disabled=false}
  return;
 }
 if(action==="spin"){
  if(state.spinInProgress)return;
  state.spinInProgress=true;
  document.querySelectorAll('[data-action="spin"]').forEach(el=>{el.disabled=true;el.setAttribute("aria-busy","true")});
  let wheel=null,currentRotation=Number(state.currentRotation)||0;
  try{
   wheel=document.getElementById("spin-wheel");
   if(wheel){
    wheel.style.transition="none";
    wheel.style.transform="rotate("+currentRotation+"deg)";
    void wheel.offsetWidth;
   }
   // Server chooses and credits the reward; the client maps that exact value to the fixed visual slice order.
   const r=await postAction("spin");
   if(!r||r.ok===false||r.credited!==true)throw new Error(r?.message||r?.error||"Spin could not be completed.");
   const visualOrder=[1,5,10,15,20,30];
   const winningIndex=visualOrder.indexOf(Number(r.coins));
   if(winningIndex===-1||!wheel){
    // The server has already credited this reward. Never leave a credited spin without its confirmation just because the visual wheel is unavailable or its configured reward is not on this wheel.
    state.spinInProgress=false;
    onSpinComplete(r);
    return;
   }
   // SVG slices are drawn clockwise from -90deg (12 o'clock); slice i is centered at -60+60*i.
   // Rotate the winning slice center to the fixed top pointer, then add six complete turns.
   const sliceCenterAngle=-60+(winningIndex*60);
   const targetStopAngle=(( -90-sliceCenterAngle)%360+360)%360;
   const delta=((targetStopAngle-(currentRotation%360))+360)%360;
   const nextRotation=currentRotation+(6*360)+delta;
   wheel.style.transition="none";
   wheel.style.transform="rotate("+currentRotation+"deg)";
   void wheel.offsetWidth;
   wheel.style.transition="transform 4s cubic-bezier(0.15, 0.85, 0.25, 1)";
   wheel.style.willChange="transform";
   await new Promise(resolve=>{
    let finished=false;
    const fallback=setTimeout(done,5200);
    const onEnd=e=>{if(e.target===wheel&&e.propertyName==="transform")done()};
    function onVisibility(){if(document.visibilityState==="visible")setTimeout(done,180)}
    function done(){if(finished)return;finished=true;clearTimeout(fallback);wheel.removeEventListener("transitionend",onEnd);document.removeEventListener("visibilitychange",onVisibility);resolve()}
    wheel.addEventListener("transitionend",onEnd);
    document.addEventListener("visibilitychange",onVisibility);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{wheel.style.transform="rotate("+nextRotation+"deg)"}));
   });
   state.currentRotation=nextRotation;
   try{localStorage.setItem("leaf_spin_current_rotation",String(nextRotation))}catch(e){}
   wheel.dataset.rotation=String(nextRotation);
   wheel.style.transition="none";
   wheel.style.transform="rotate("+nextRotation+"deg)";
   state.spinInProgress=false;
   onSpinComplete(r);
  }catch(e){
   state.spinInProgress=false;
   document.querySelectorAll('[data-action="spin"]').forEach(el=>{el.disabled=false;el.removeAttribute("aria-busy")});
   toast(e.message);
   if(button)button.disabled=false;
  }
  return;
 }
 if(action==="scratch"){
  try{
   const r=await postAction("scratch");
   revealScratch(r.coins);
   onScratchComplete(r);
  }catch(e){toast(e.message);if(button)button.disabled=false}
  return;
 }
 if(action==="seed_claim"){
  try{const r=await postAction("seed_claim",extra);startRewardCooldown(1,"quiz-seed","Leaf");refresh().catch(()=>{})}
  catch(e){toast(e.message);if(button)button.disabled=false}
  return;
 }
 if(action==="watch_ad"){
  try{const r=await postAction("watch_ad");startAdCooldown(r.reward);refresh().catch(()=>{})}
  catch(e){toast(e.message);if(button)button.disabled=false}
  return;
 }
 if(action==="quiz_answer"){
  try{const r=await postAction("quiz_answer",extra);toast(r.correct?"Correct! Claim your +1 Leaf.":"Not quite — try again.");await refresh()}
  catch(e){toast(e.message);if(button)button.disabled=false;document.querySelectorAll(".math-options button").forEach(option=>{option.disabled=false;option.removeAttribute("aria-busy");if(option.dataset.originalLabel){option.textContent=option.dataset.originalLabel;delete option.dataset.originalLabel}})}
 }
}
let unityRewardPending=null;
function finishUnityReward(success,reason="") {
 if(!unityRewardPending||unityRewardPending.done)return;
 const pending=unityRewardPending;pending.done=true;unityRewardPending=null;
 clearTimeout(pending.timeout);
 if(success)runRewardAction(pending.action,pending.extra);
 else {if(pending.button&&pending.button.isConnected)pending.button.disabled=false;toast(reason||"Rewarded ad was not completed. No coins were credited.");}
}
window.onUnityRewardedComplete=()=>finishUnityReward(true);
window.onUnityRewardedFailed=(reason)=>finishUnityReward(false,String(reason||"Unity rewarded ad failed or was skipped."));
function showSpinRewardAdGate() {
 // Use the same AndroidUnityAds bridge, placement config, pending guard and
 // completion/failure callbacks as Daily Check-in, Scratch & Win and Easy Math.
 // The spin API is called only after onUnityRewardedComplete confirms the ad.
 showRewardAdGate("spin");
}
function showRewardAdGate(action,extra={}) {
 const config=state.data?.settings?.unity_ads||{game_id:"800437007",placement_id:"BP_Rewarded_Android",organization_core_id:"13470001439646"};
 const placement=String(config.placement_id||"BP_Rewarded_Android");
 const bridge=window.AndroidUnityAds;
 if(!bridge||typeof bridge.showRewarded!=="function"){toast("Rewarded ads require the official Leaf Earn Android app. No reward was credited.");return}
 if(unityRewardPending){toast("A rewarded ad is already in progress.");return}
 window.LeafEarnUnityAdsConfig={gameId:String(config.game_id||"800437007"),placementId:placement,organizationCoreId:String(config.organization_core_id||"13470001439646")};
 unityRewardPending={action,extra,done:false,timeout:setTimeout(()=>finishUnityReward(false,"Unity rewarded ad timed out. Please try again."),120000)};
 try {
  const result=bridge.showRewarded(placement);
  if(result&&typeof result.catch==="function")result.catch(err=>finishUnityReward(false,err?.message||"Unity rewarded ad could not start."));
  else if(result===false)finishUnityReward(false,"Unity rewarded ad could not start.");
 } catch(err){finishUnityReward(false,err?.message||"Unity rewarded ad could not start.")}
}
function revealScratch(coinsWon){
 const card=document.getElementById("scratch-card"),result=document.getElementById("scratch-result"),canvas=document.getElementById("scratch-canvas");
 if(result)result.innerHTML="<strong>+"+num(coinsWon)+" COINS</strong><p>Added to your coin wallet</p>";
 if(card)card.classList.add("revealed");
 if(canvas){canvas.style.opacity="0";canvas.style.pointerEvents="none"}
}
function initScratchCanvas(){
 const canvas=document.getElementById("scratch-canvas");if(!canvas||canvas.dataset.ready)return;
 const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
 canvas.width=Math.max(1,Math.floor(rect.width*dpr));canvas.height=Math.max(1,Math.floor(rect.height*dpr));
 const ctx=canvas.getContext("2d");if(!ctx)return;
 ctx.scale(dpr,dpr);
 const w=rect.width,h=rect.height;
 const grad=ctx.createLinearGradient(0,0,w,h);grad.addColorStop(0,"#fff0b4");grad.addColorStop(.22,"#c18a2d");grad.addColorStop(.48,"#ffe9a0");grad.addColorStop(.72,"#a86d20");grad.addColorStop(1,"#f5d77b");
 ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 for(let x=-h;x<w+h;x+=20){ctx.strokeStyle="rgba(255,255,255,.22)";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+h,h);ctx.stroke()}
 ctx.fillStyle="rgba(255,255,255,.4)";ctx.font="24px sans-serif";ctx.textAlign="center";ctx.fillText("✦   ✧   ❖   ✧   ✦",w/2,h*.34);ctx.fillStyle="#654516";ctx.font="800 12px DM Sans, sans-serif";ctx.fillText("✨ SCRATCH HERE TO REVEAL",w/2,h*.56);
 canvas.dataset.ready="1";let drawing=false,lastPoint=null;
 const point=e=>{const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
 const scratch=e=>{const p=point(e);ctx.globalCompositeOperation="destination-out";ctx.lineCap="round";ctx.lineJoin="round";ctx.lineWidth=42;ctx.beginPath();if(lastPoint){ctx.moveTo(lastPoint.x,lastPoint.y);ctx.lineTo(p.x,p.y)}else ctx.moveTo(p.x,p.y);ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,21,0,Math.PI*2);ctx.fill();lastPoint=p;const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;let clear=0;for(let i=3;i<pixels.length;i+=32)if(pixels[i]<20)clear++;if(clear/(pixels.length/32)>.45&&!canvas.dataset.started){canvas.dataset.started="1";const b=document.querySelector(".scratch-reveal-button[data-action='scratch']");if(b&&!b.disabled)b.click()}};
 canvas.style.touchAction="none";
 canvas.addEventListener("pointerdown",e=>{if(canvas.dataset.started)return;drawing=true;lastPoint=null;canvas.setPointerCapture(e.pointerId);scratch(e);e.preventDefault()});
 canvas.addEventListener("pointermove",e=>{if(drawing){scratch(e);e.preventDefault()}});
 canvas.addEventListener("pointerup",()=>{drawing=false;lastPoint=null});
 canvas.addEventListener("pointercancel",()=>{drawing=false;lastPoint=null});
}
// Referral paste controls now live only on the authentication card.
root.addEventListener("click",async e=>{
 if(isNavigationLocked()&&(e.target.closest("[data-tab]")||e.target.closest('[data-action="back"]'))){toast("Please wait for cooldown to finish");return}
 const surveyLink=e.target.closest('a.home-cpx-card[href="#surveys"]');if(surveyLink){e.preventDefault();e.stopPropagation();navTo("surveys");return}const tab=e.target.closest("[data-tab]");if(tab){setTab(tab.dataset.tab);return}
 const period=e.target.closest("[data-period]");if(period){state.leaderPeriod=period.dataset.period;state.leaderPage=1;loadLeaderboard();return}
 const b=e.target.closest("[data-action]");if(!b)return;
 const a=b.dataset.action;
 if(a==="bug-screenshot-remove"){state.bugScreenshots.splice(Number(b.dataset.index),1);renderBugScreenshotPreviews();return;}
 try{
  if(a==="coming-soon"){toast("Partner offerwall & survey integrations are currently undergoing final verification and will go live shortly.");return}
  if(a==="open"){navTo(b.dataset.screen);return}
  if(a==="quiz"){navTo("quiz");return}
  if(a==="cpx-refresh"){const frame=root.querySelector(".leaf-cpx-survey-frame");if(frame){const refreshButton=b;refreshButton.disabled=true;refreshButton.classList.add("is-refreshing");const currentSrc=frame.getAttribute("src")||"/surveys";frame.src=currentSrc;setTimeout(()=>{if(refreshButton.isConnected){refreshButton.disabled=false;refreshButton.classList.remove("is-refreshing")}},900)}return}if(a==="cpx-home"){if(history.state?.leafEarn&&history.state?.view==="surveys"&&(history.state?.leafIndex??0)>0){history.back();return}state.view="home";state.tab="home";state.modal="";state.modalData=null;history.replaceState({leafEarn:true,leafIndex:history.state?.leafIndex??0,view:"home",tab:"home"},"",location.pathname+location.search+"#home");render();return}if(a==="brand-home"){state.view="home";state.tab="home";state.modal="";state.modalData=null;pushScreenHistory("home","home");render();return}
  if(a==="back"){if(["privacy","terms","support","about"].includes(state.view)){setTab("profile");return}if((history.state?.leafIndex??0)>0)history.back();else setTab("home");return}
  if(a==="notifications"){navTo("notifications");return}
  if(a==="inbox-open"){await openInbox();return}if(a==="profile-dm-soon"){toast("Direct Messages coming soon");return}if(a==="profile-badges-tab"){e.preventDefault();e.stopPropagation();state.profileBadgeTab=b.dataset.badgeTab==="secret"?"secret":"achievements";render();return}if(a==="blocked-users-toggle"){state.showBlockedUsers=!state.showBlockedUsers;render();return}if(a==="profile-search-toggle"){state.userSearchOpen=!state.userSearchOpen;render();if(state.userSearchOpen)setTimeout(()=>document.getElementById("user-search-input")?.focus(),40);return}if(a==="profile-search-close"){state.userSearchOpen=false;render();return}
  if(a==="open-message-thread"){e.preventDefault();const peer=String(b.dataset.username||"").trim();if(!peer){toast("This conversation has no linked profile handle yet.");return}await openMessageThread(peer);return}
  if(a==="cooldown-continue"){if(state.modal!=="reward-cooldown"||!state.modalData)return;const left=Math.max(0,Math.ceil((Number(state.modalData.cooldownEndTime||0)-Date.now())/1000));if(left>0)return;await closeRewardCooldown();return}
  if(a==="scratch-collect"){state.modal="";state.modalData=null;render();if(state.view==="scratch")initScratchCanvas();return}if(a==="spin-collect"){state.modal="";state.modalData=null;render();return}if(a==="close-modal"){if(state.modal==="connections"&&history.state?.modal==="connections"){history.back();return}if(state.modal==="reward-cooldown"&&Number(state.modalData?.cooldownEndTime||0)>Date.now())return;if(state.modal==="reward-cooldown"){if(adCooldownTimer)clearInterval(adCooldownTimer);adCooldownTimer=null;localStorage.removeItem("leaf_nav_lock_until");navigationLockUntil=0}state.modal="";state.modalData=null;state.showCooldownModal=false;render();return}
  if(a==="dismiss-modal"&&e.target===b){if(state.modal==="reward-cooldown"){if(Number(state.modalData?.cooldownEndTime||0)>Date.now())return;await closeRewardCooldown();return}if(state.modal==="connections"&&history.state?.modal==="connections"){history.back();return}if(state.modal==="reward-cooldown"&&Number(state.modalData?.cooldownEndTime||0)>Date.now())return;if(state.modal==="reward-cooldown"){if(adCooldownTimer)clearInterval(adCooldownTimer);adCooldownTimer=null;localStorage.removeItem("leaf_nav_lock_until");navigationLockUntil=0}state.modal="";state.modalData=null;state.showCooldownModal=false;render();return}
  // Legacy post-OTP DOB and referral actions removed; /login handles onboarding.
  if(a==="claim-daily"||a==="spin"||a==="scratch"||a==="quiz-answer"||a==="watch-ad"){
    if(a==="claim-daily"&&state.data.today.checkin_claimed){toast("Today's reward is already claimed.");return}
    if(a==="spin"&&state.data.today.spin_used>=5){toast("You've used all five spins today.");return}
    if(a==="scratch"&&state.data.today.scratch_used>=5){toast("You've used all five scratch cards today.");return}
    if(a==="quiz-answer"&&Number(state.data.engagement?.seed_count||0)>=11){toast("All 11 leaves are already collected today.");return}
    if(a==="watch-ad"&&Number(state.data.today.ads_used||0)>=5){toast("You've used all five ad views today.");return}
    if(a==="quiz-answer"){if(b.disabled||document.querySelector(".math-options button[disabled]"))return;document.querySelectorAll(".math-options button").forEach(option=>{option.dataset.originalLabel=option.textContent;option.disabled=true;option.setAttribute("aria-busy","true")});b.textContent="Checking answer...";runRewardAction("quiz_answer",{question_id:Number(b.dataset.question),answer_index:Number(b.dataset.index)});return;}if(a==="spin"){showSpinRewardAdGate();return;}showRewardAdGate(a==="claim-daily"?"claim_daily":a==="watch-ad"?"watch_ad":a,{question_id:Number(b.dataset.question),answer_index:Number(b.dataset.index)});return;
  }
  if(a==="mystery-box"){trackExplore("mystery_box");if(Number(state.data.engagement?.seed_count||0)<Number(state.data.settings?.mystery_box?.required_seeds||11)){toast("Collect all "+Number(state.data.settings?.mystery_box?.required_seeds||11)+" leaves first.");return}try{const r=await postAction("mystery_box");await refresh();state.modal="mystery-win";state.modalData={reward:r.reward};render()}catch(err){toast(err.message);await refresh()}return}
  if(a==="checkin-history-open"){state.modal="checkin-history";state.modalData=null;render();return}
  if(a==="contest-prizes"){state.modal="contest-prizes";state.modalData=null;render();return}
  if(a==="contest-join"){try{await postAction("contest_join");await refresh();await loadLeaderboard();toast("You joined this week's contest.")}catch(err){toast(err.message)}return}
  if(a==="achievement-claim"){try{const r=await postAction("achievement_claim",{achievement_key:b.dataset.key});toast("Achievement claimed · +"+num(r.reward)+" coins");await refresh()}catch(err){toast(err.message);await refresh()}return}
  if(a==="seed-claim"){if(b.disabled)return;showRewardAdGate("seed_claim",{question_id:Number(b.dataset.question)});return}
  if(a==="poll-vote"){try{const r=await postAction("poll_vote",{choice:b.dataset.choice});toast("Thanks for voting · +"+r.reward+" coins");await refresh()}catch(err){toast(err.message)}return}
  if(a==="promo-apply"){const input=document.getElementById("promo-code-input"),code=input?.value||"";try{const r=await postAction("promo_redeem",{code});toast("Promo applied · +"+r.reward+" coins");if(input){input.value="";input.blur()}await refresh()}catch(err){toast(err.message)}return}
  if(a==="wallet-history-open"){state.walletHistoryFilter="all";state.modal="";state.modalData=null;state.view=b.dataset.history==="coins"?"wallet-coins":"wallet-withdrawals";pushScreenHistory(state.view,state.tab);render();return}
  if(a==="wallet-history-back"){if(history.state?.leafEarn&&Number(history.state.leafIndex)>0){history.back()}else{state.view="wallet";state.modal="";render()}return}
  if(a==="wallet-history-filter"){state.walletHistoryFilter=["all","success","pending","rejected"].includes(b.dataset.filter)?b.dataset.filter:"all";render();return}
  if(a==="wallet-method"){state.walletMethod=b.dataset.method==="upi"?"upi":"google_play";render();return}
  /* Production: no simulated ad-reward collection action. */
  if(a==="task-open"){const task=state.data.tasks.find(t=>Number(t.id)===Number(b.dataset.id));state.modal="task";state.modalData=task;render();return}
  if(a==="task-filter"){state.taskCategory=b.dataset.category||"";navTo("tasks");return}
  if(a==="redeem"){if(state.redemptionSubmitting)return;const p=state.data.packages.find(x=>Number(x.id)===Number(b.dataset.id));state.redemptionError="";state.modal="redeem";state.modalData={...p,payment_method:state.walletMethod||"google_play"};render();return}
  if(a==="confirm-redeem"){if(state.redemptionSubmitting||b.disabled)return;state.redemptionSubmitting=true;state.redemptionError="";b.disabled=true;b.textContent="Submitting…";const method=state.modalData?.payment_method||"google_play",upi_id=document.getElementById("upi-id")?.value?.trim()||"",packageId=Number(b.dataset.id);try{const r=await api("/redeem","POST",{package_id:packageId,payment_method:method,upi_id});state.modal="";state.modalData=null;state.redemptionSubmitting=false;state.redemptionError="";render();toast("Withdrawal request submitted!");try{const latest=await api("/app","GET",null,true);const previous=state.data?.notifications||[];showNewSystemNotifications(previous,latest.notifications||[]);state.data=latest;render()}catch(syncError){console.warn("Wallet refresh after redemption failed",syncError);toast("Request submitted. Wallet is syncing; reopen Wallet in a moment.")}}catch(err){state.redemptionSubmitting=false;const messages={upi_payouts_disabled:"UPI payouts are currently disabled. Please choose Google Play Gift Cards.",insufficient_coins:"Not enough coins for this request.",invalid_upi_id:"Enter a valid UPI ID such as name@bank.",package_unavailable:"This package is currently unavailable.",package_limit:"You have reached the request limit for this package.",package_unavailable_or_limit:"Stock or request limit changed. Please refresh and try again.",gift_card_out_of_stock:"Google Play gift cards are temporarily out of stock.",redemption_not_saved:"Request could not be saved. No coins were deducted; refresh and try again.",redemption_state_changed:"Your wallet or request limits changed. Refresh and try again.",redemption_not_saved:"Request could not be saved. No coins were deducted; refresh and try again.",temporarily_unavailable:"Wallet service is busy. No coins were deducted; please try again shortly.",account_not_eligible:"Your account must be active and age-verified (18+) before redeeming.",account_suspended:"This account is suspended. Contact support.",age_verification_required:"Complete the 18+ eligibility check before redeeming."};const msg=messages[err.message]||"Request failed: "+err.message;state.redemptionError=msg;const errorBox=document.getElementById("redeem-error");if(errorBox)errorBox.textContent=msg;const submit=document.querySelector(".redeem-confirm");if(submit){submit.disabled=false;submit.textContent="Confirm request"}toast(msg)}return}
  if(a==="telegram-join"){const url=state.data.settings.telegram_channel_url||"https://t.me/LeafEarnOfficial";window.open(url,"_blank","noopener");return}
  if(a==="telegram-open"){const url=state.data.settings.telegram_channel_url||"https://t.me/LeafEarnOfficial";window.open(url,"_blank","noopener");try{await api("/app","POST",{action:"telegram_start"});state.telegramReady=false;toast("Telegram opened. Return after the 5-second visit checkpoint.");if(state.telegramUnlockTimer)clearTimeout(state.telegramUnlockTimer);state.telegramUnlockTimer=setTimeout(()=>{state.telegramReady=true;render()},5000)}catch(err){toast("Could not start reward checkpoint: "+err.message)}return}
  if(a==="telegram-claim"){if(!state.telegramReady){toast("Complete the 5-second visit checkpoint first.");return}try{const r=await api("/app","POST",{action:"telegram_claim"});toast("Telegram bonus claimed · +"+num(r.reward||10)+" coins");state.telegramReady=false;await refresh()}catch(err){toast(err.message)}return}
  if(a==="copy-code"){await navigator.clipboard.writeText(state.data.user.referral_code);toast("Referral code copied.");return}
  // Legacy referral paste actions removed with the post-OTP referral screen.
  if(a==="copy-link"){const code=String(state.data.user.referral_code||"").toUpperCase();const inviteUrl="https://leaf-earn.hatchable.site/download?ref="+encodeURIComponent(code);await navigator.clipboard.writeText(inviteUrl);toast("Link Copied!");return}
  if(a==="share-ref"){const code=String(state.data.user.referral_code||"").toUpperCase();const inviteUrl="https://leaf-earn.hatchable.site/download?ref="+encodeURIComponent(code);const message="Join me on Leaf Earn and claim 50 bonus coins on signup! I earn 200 coins after your 3 daily check-ins. Download here: "+inviteUrl;if(navigator.share){await navigator.share({title:"Join me on Leaf Earn",text:message,url:inviteUrl})}else{await navigator.clipboard.writeText(message);toast("Invite message copied.");}return}
  if(a==="share-profile"){const username=String(b.dataset.username||"").replace(/^@/,"");const url=location.origin+"/#profile/"+encodeURIComponent(username);const message="Find me on Leaf Earn: @"+username+"\n"+url;if(navigator.share){await navigator.share({title:"Leaf Earn Profile",text:message,url})}else{await navigator.clipboard.writeText(message);toast("Profile link copied.");}return}
  if(a==="open-public-profile"){if(b.dataset.userId||b.dataset.username)await openPublicProfile(b.dataset.username||"",b.dataset.userId||"");return}
  if(a==="back-public-profile"){if(history.state?.view==="public-profile"&&(history.state?.leafIndex??0)>0){history.back();return}state.view=state.publicProfilePrevious||"home";state.publicProfile=null;state.publicProfileUsername="";state.modal="";state.modalData=null;render();return}
  if(a==="dm-fullscreen"){state.dmFullscreen=!state.dmFullscreen;render();return}
  if(a==="dm-safety-open"){state.modal="dm-safety-menu";render();return}
  if(a==="dm-safety-close"){state.modal="messages";render();return}
  if(a==="dm-report-open"){if(b.dataset.id)state.dmReportMessageId=Number(b.dataset.id);else if(state.modal==="dm-safety-menu")state.dmReportMessageId=0;state.modal="dm-report";render();return}
  if(a==="dm-block-user"){const username=state.modalData?.recipient?.username||state.messageTarget;if(!username)return;try{await api("/messages","POST",{action:"block",username});state.modal="";state.modalData=null;state.dmReply=null;toast("User blocked. They can no longer message you.");loadInboxCount().catch(()=>{});render()}catch(err){toast(err.message||"Could not block user.")}return}
  if(a==="dm-unblock"){try{await api("/messages","POST",{action:"unblock",username:b.dataset.username});state.blockedUsers=(state.blockedUsers||[]).filter(x=>x.username!==b.dataset.username);render();toast("User unblocked.")}catch(err){toast(err.message||"Could not unblock user.")}return}
  if(a==="dm-appearance-open"){state.modal="dm-appearance";render();return}
  if(a==="dm-appearance-close"){state.modal="messages";render();return}
  if(a==="dm-set-theme"||a==="dm-set-bg"){saveDmAppearance(a==="dm-set-theme"?"theme":"background",b.dataset.value);state.modal="messages";render();return}
  if(a==="dm-actions-open"){state.dmActionId=Number(b.dataset.id);state.modal="dm-actions";render();return}
  if(a==="dm-actions-close"){state.modal="messages";render();return}
  if(a==="dm-reply-cancel"){state.dmReply=null;render();return}
  if(a==="dm-reply"){state.modal="messages";const msg=(state.modalData?.messages||[]).find(x=>Number(x.id)===Number(b.dataset.id));if(msg){state.dmReply={id:msg.id,body:msg.body};render();document.querySelector('#message-form textarea')?.focus()}return}
  if(a==="dm-copy"){state.modal="messages";const msg=(state.modalData?.messages||[]).find(x=>Number(x.id)===Number(b.dataset.id));if(msg){try{await navigator.clipboard.writeText(msg.body);toast("Copied")}catch(err){toast("Could not copy message.")}render()}return}
  if(a==="dm-edit"){state.modal="messages";const msg=(state.modalData?.messages||[]).find(x=>Number(x.id)===Number(b.dataset.id));if(!msg)return;const body=prompt("Edit message:",msg.body);if(body===null){render();return}try{await api("/messages","POST",{action:"edit",message_id:Number(msg.id),body});state.modalData=await api("/messages?username="+encodeURIComponent(state.messageTarget),"GET",null,true);render()}catch(err){toast(err.message==="edit_window_expired"?"Messages can only be edited within 15 minutes.":err.message);render()}return}
  if(a==="dm-delete-me"||a==="dm-unsend"){state.modal="messages";const id=Number(b.dataset.id),unsend=a==="dm-unsend";if(unsend&&!confirm("Unsend this message for everyone?")){render();return}try{await api("/messages","POST",{action:unsend?"unsend":"delete_for_me",message_id:id});state.modalData=await api("/messages?username="+encodeURIComponent(state.messageTarget),"GET",null,true);toast(unsend?"Message unsent":"Deleted for you");render()}catch(err){toast(err.message);render()}return}
  if(a==="dm-forward"){state.dmForwardId=Number(b.dataset.id);state.dmForwardQuery="";state.dmForwardResults=[];state.modal="dm-forward";render();document.getElementById("dm-forward-search")?.focus();return}
  if(a==="dm-forward-cancel"){state.modal="messages";state.dmForwardId=null;render();return}
  if(a==="dm-forward-to"){try{await api("/messages","POST",{action:"forward",message_id:Number(state.dmForwardId),username:b.dataset.username});state.modal="messages";state.dmForwardId=null;toast("Message forwarded");render()}catch(err){toast(err.message)}return}
  if(a==="message-open"){if(b.dataset.username)await openMessageThread(b.dataset.username);return}
  if(a==="message-header-profile"){const username=state.modalData?.recipient?.username||state.messageTarget;state.modal="";state.modalData=null;if(username)await openPublicProfile(username);return}
  if(a==="open-connections"){if(b.dataset.username)await openConnections(b.dataset.username,b.dataset.kind||"followers");return}
  if(a==="social-follow"){if(b.dataset.username)await toggleSocialFollow(b.dataset.username);return}
  if(a==="leader-prev"){state.leaderPage=Math.max(1,state.leaderPage-1);loadLeaderboard();return}
  if(a==="leader-next"){state.leaderPage++;loadLeaderboard();return}
  if(a==="notification-filter"){state.notificationFilter=["all","rewards","contests"].includes(b.dataset.filter)?b.dataset.filter:"all";render();return}
  if(a==="read-notice"){await openNotificationDestination(b.dataset.path||"/?tab=home",Number(b.dataset.id));return;}
  if(a==="read-all"){await postAction("notification_read_all");await refresh();toast("Notifications marked as read.");return}
  if(a==="profile-retry"){await loadProfile();return}
  if(a==="edit-profile"){if(!state.profile)await loadProfile();state.modal="edit-profile";render();return}
  if(a==="edit-own-public-profile"){state.view="profile";if(!state.profile)await loadProfile();state.modal="edit-profile";render();return}
  if(a==="choose-avatar"){const f=document.querySelector('#profile-form [name="profile_avatar"]');if(f)f.value=b.dataset.avatar;document.querySelectorAll(".profile-avatar-choice").forEach(x=>x.classList.toggle("selected",x===b));return}
  if(a==="profile-theme"){const prefs={...state.data.user.preferences,profile_theme:b.dataset.theme};try{await postAction("preferences_update",{preferences:prefs});state.data.user.preferences=prefs;try{localStorage.setItem("leaf_profile_theme",b.dataset.theme)}catch(e){}applyTheme(b.dataset.theme);render();toast("Profile theme updated.")}catch(err){toast(err.message)}return}
  if(a==="delete-account"){state.deletionOtpSent=false;state.deletionReauthenticated=false;state.modal="delete";render();return}
  if(a==="send-delete-code"){const auth=window.hatchable?.auth,email=state.profile?.account?.email||state.data?.user?.email;if(!auth?.startLogin||!email){toast("Email re-authentication is unavailable. Please sign in again.");return}try{await auth.startLogin({email});state.deletionOtpSent=true;const wrap=document.getElementById("deletion-reauth-code-wrap");if(wrap)wrap.hidden=false;toast("A verification code was sent to your registered email.")}catch(err){toast(err.message||"Could not send a verification code.")}return}
  if(a==="confirm-delete"){state.modal="";render();return}
  if(a==="passkey"){await openPasskeyManager();return}
  if(a==="passkey-add"){await addPasskeyFromManager();return}
  if(a==="passkey-refresh"){await refreshPasskeyManager();return}
  if(a==="passkey-remove"){await removePasskeyFromManager(b.dataset.passkeyId||"");return}
  if(a==="passkey-open-chrome"){openPasskeyInChrome();return}
  if(a==="signout"){
    const tokens=[{token:lastRegisteredFcmToken,platform:"android"},{token:lastRegisteredWebFcmToken,platform:"web"}].filter(item=>item.token);
    for(const item of tokens)await api("/device-token","POST",{action:"unregister",token:item.token,platform:item.platform}).catch(()=>{});
    lastRegisteredFcmToken="";lastRegisteredWebFcmToken="";
    try{localStorage.removeItem("leaf_fcm_registered_token");localStorage.removeItem("leaf_fcm_web_registered_token")}catch(e){}
    const auth=window.hatchable?.auth;if(!auth?.signOut){location.replace("/login");return}await auth.signOut();location.replace("/login");return
  }
 }catch(err){toast(err.message||"Something went wrong.");if(state.view==="spin"||state.view==="scratch")render()}
});
let lastHeaderScrollY=window.scrollY||0;let headerScrollFrame=false;window.addEventListener("scroll",()=>{if(headerScrollFrame)return;headerScrollFrame=true;requestAnimationFrame(()=>{const y=window.scrollY||document.documentElement.scrollTop||0,bar=document.querySelector(".topbar");if(bar){if(y>lastHeaderScrollY)bar.classList.add("topbar-hidden");else if(y<lastHeaderScrollY)bar.classList.remove("topbar-hidden");if(y<=2)bar.classList.remove("topbar-hidden")}lastHeaderScrollY=y;headerScrollFrame=false})},{passive:true});
let dmPointerStart=null;
root.addEventListener("pointerdown",e=>{const bubble=e.target.closest(".dm-bubble");if(!bubble||e.target.closest("button,a,input,textarea,summary,details"))return;dmPointerStart={x:e.clientX,y:e.clientY,id:Number(bubble.dataset.messageId),pointerId:e.pointerId};});
root.addEventListener("pointerup",e=>{if(!dmPointerStart)return;const start=dmPointerStart;dmPointerStart=null;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.abs(dx)<52||Math.abs(dx)<Math.abs(dy)*1.25)return;const msg=(state.modalData?.messages||[]).find(x=>Number(x.id)===start.id);if(msg){state.dmReply={id:msg.id,body:msg.body};state.modal="messages";render();requestAnimationFrame(()=>document.querySelector("#message-form textarea")?.focus());}});
root.addEventListener("pointercancel",()=>{dmPointerStart=null});
root.addEventListener("click",e=>{const bubble=e.target.closest(".dm-bubble");if(!bubble||e.target.closest("button,a,input,textarea,summary,details"))return;state.dmActionId=Number(bubble.dataset.messageId);state.modal="dm-actions";render();});
root.addEventListener("contextmenu",e=>{const bubble=e.target.closest(".dm-bubble");if(!bubble)return;e.preventDefault();state.dmActionId=Number(bubble.dataset.messageId);state.modal="dm-actions";render();});
root.addEventListener("submit",async e=>{
 if(e.target.id==="task-form"){
  e.preventDefault();const form=new FormData(e.target);const proof=form.get("proof_text")||"";
  try{await postAction("task_submit",{task_id:Number(state.modalData.id),proof_text:proof});state.modal="";toast("Submitted for verification.");await refresh()}catch(err){toast(err.message)}
 }
 if(e.target.id==="dm-guidelines-form"){
  e.preventDefault();const accepted=new FormData(e.target).get("accept_rules")==="on";if(!accepted){toast("Please accept the Community Guidelines to continue.");return}
  const body=String(state.pendingDmBody||"").trim(),reply=state.pendingDmReply;const submit=e.target.querySelector('button[type="submit"]');if(submit){submit.disabled=true;submit.textContent="Saving…"}
  try{await api("/messages","POST",{action:"accept_guidelines",accepted:true});state.modal="messages";state.pendingDmBody="";state.pendingDmReply=null;const sent=await api("/messages","POST",{username:state.messageTarget,body,reply_to_id:reply?.id||null});state.dmReply=null;state.modalData=await api("/messages?username="+encodeURIComponent(state.messageTarget),"GET",null,true);render();toast("Guidelines accepted. Message sent.")}catch(err){toast(err.message||"Could not save your agreement or send the message.")}finally{if(submit&&submit.isConnected){submit.disabled=false;submit.textContent="Agree & Continue"}}
 }
 if(e.target.id==="dm-report-form"){
  e.preventDefault();const data=new FormData(e.target),reason=String(data.get("reason")||""),details=String(data.get("details")||""),message_id=Number(data.get("message_id"))||null,submit=e.target.querySelector('button[type="submit"]');if(submit){submit.disabled=true;submit.textContent="Submitting…"}
  try{await api("/messages","POST",{action:"report",username:state.messageTarget,reason,details,message_id});state.modal="messages";state.dmReportMessageId=0;render();toast("Report submitted for moderation review.")}catch(err){toast(err.message||"Could not submit report.")}finally{if(submit&&submit.isConnected){submit.disabled=false;submit.textContent="Submit Report"}}
 }
 if(e.target.id==="message-form"){
  e.preventDefault();const body=String(new FormData(e.target).get("body")||"").trim();if(!body)return;
  const submit=e.target.querySelector('button[type="submit"]');if(submit){submit.disabled=true;submit.textContent="Sending…"}
  try{
   const replyTarget=state.dmReply;
   const sent=await api("/messages","POST",{username:state.messageTarget,body,reply_to_id:replyTarget?.id||null});
   state.dmReply=null;
   state.modalData={...(state.modalData||{}),messages:[...(state.modalData?.messages||[]),{id:Number(sent.message_id),from_me:true,body,created_at:new Date().toISOString(),read_at:null,reply_to_id:replyTarget?.id||null,reply_body:replyTarget?.body||null}]};
   render();toast("Message sent.");
   api("/messages?username="+encodeURIComponent(state.messageTarget),"GET",null,true).then(result=>{state.modalData=result;render()}).catch(()=>{});
   api("/messages?view=inbox","GET",null,true).then(inbox=>{state.inboxUnread=Number(inbox.unread_count||0)}).catch(()=>{});
  }catch(err){if(err.message==="community_guidelines_acceptance_required"){state.pendingDmBody=body;state.pendingDmReply=state.dmReply;state.modal="dm-guidelines";render()}else toast(err.message==="follow_only"?"This user only accepts messages from people they follow.":err.message||"Could not send message.")}
  finally{if(submit&&submit.isConnected){submit.disabled=false;submit.textContent="Send"}}
 }
 if(e.target.id==="profile-form"){
  e.preventDefault();const form=new FormData(e.target),featured=form.getAll("featured_badge_ids").map(String);
  try{const result=await api("/profile","POST",{action:"apply_profile",display_name:form.get("display_name"),username:form.get("username"),bio:form.get("bio"),avatar_id:form.get("avatar_id"),equipped_frame_id:form.get("equipped_frame_id"),equipped_theme_id:form.get("equipped_theme_id"),profile_banner_id:form.get("profile_banner_id"),name_style_id:form.get("name_style_id"),name_plate_id:form.get("name_plate_id"),featured_badge_ids:featured});state.profile=result;if(state.data?.user)state.data.user.equipped_theme_id=result.profile?.equipped_theme_id||state.data.user.equipped_theme_id;applyTheme();state.modal="";toast("Profile customisation applied.");render()}catch(err){toast(err.message||"Could not save profile changes.")}
 }
 if(e.target.id==="bug-report-form"){
  e.preventDefault();const form=new FormData(e.target),subject=String(form.get("subject")||"").trim(),description=String(form.get("description")||"").trim();const submit=e.target.querySelector('button[type="submit"]');if(submit){submit.disabled=true;submit.textContent="Submitting…"}
  try{await postAction("bug_report_submit",{subject,description,screenshots:state.bugScreenshots.map(item=>({data_url:item.data_url}))});e.target.reset();state.bugScreenshots=[];renderBugScreenshotPreviews();toast("Report submitted. Thank you for helping us improve Leaf Earn.")}catch(err){toast(err.message||"Could not submit report.")}finally{if(submit){submit.disabled=false;submit.textContent="Submit Report"}}
 }
 if(e.target.id==="suggestion-form"){
  e.preventDefault();const form=new FormData(e.target),title=String(form.get("title")||"").trim(),description=String(form.get("description")||"").trim(),submit=e.target.querySelector('button[type="submit"]');if(submit){submit.disabled=true;submit.textContent="Sending…"}
  try{await postAction("suggestion_submit",{title,description});e.target.reset();toast("Thank you! Your suggestion has been sent to the team.")}catch(err){toast(err.message||"Could not send suggestion.")}finally{if(submit){submit.disabled=false;submit.textContent="Send Suggestion"}}
 }
 if(e.target.id==="deletion-request-form"){
  e.preventDefault();const form=new FormData(e.target),reason=String(form.get("reason")||""),explanation=String(form.get("explanation")||""),confirmation=String(form.get("confirmation")||""),reauthCode=String(form.get("reauth_code")||"").trim(),acknowledgeRetention=form.get("acknowledge_retention")==="yes",submit=e.target.querySelector('button[type="submit"]');if(!reason){toast("Choose a reason before submitting.");return}if(confirmation!=="DELETE"||!acknowledgeRetention){toast("Type DELETE and acknowledge the record-retention notice to continue.");return}if(!state.deletionOtpSent||!/^[0-9]{6}$/.test(reauthCode)){toast("Send and enter the 6-digit email verification code first.");return}if(submit){submit.disabled=true;submit.textContent="Verifying…" }
  try{const auth=window.hatchable?.auth;if(!auth?.verifyCode||!auth?.getSession)throw new Error("Email re-authentication is unavailable. Please sign in again.");const verified=await auth.verifyCode({email:state.profile?.account?.email||state.data?.user?.email,code:reauthCode}),freshSession=await auth.getSession();if(!verified?.user||String(verified.user.id)!==String(state.data.user.id)||String(freshSession?.user?.id||"")!==String(state.data.user.id))throw new Error("email_reauthentication_failed");state.deletionReauthenticated=true;await postAction("deletion_request_submit",{reason,explanation,confirmation,acknowledge_retention:acknowledgeRetention,reauthenticated:true});state.modal="";state.modalData=null;render();toast("Your deletion request has been sent for admin review.");await refresh()}catch(err){toast(err.message==="deletion_request_already_pending"?"You already have a pending deletion request.":err.message||"Could not submit deletion request.")}finally{if(submit&&submit.isConnected){submit.disabled=false;submit.textContent="Submit Deletion Request"}}
 }
});
async function compressBugScreenshot(file){
 const source=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});
 const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=source});
 const scale=Math.min(1,1280/Math.max(image.width,image.height)),canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
 canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
 let dataUrl="";
 if(typeof canvas.toBlob==="function"){
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.72));
  if(blob){if(blob.size>800000)throw new Error("Image is too large after compression. Please choose a smaller screenshot.");dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});}
 }
 if(!dataUrl&&typeof canvas.toDataURL==="function"){dataUrl=canvas.toDataURL("image/jpeg",.68);if(dataUrl.length>1100000)throw new Error("Image is too large after compression. Please choose a smaller screenshot.");}
 if(!dataUrl)throw new Error("This browser could not prepare the screenshot. Try another image.");
 return {name:file.name,data_url:dataUrl};
}
function renderBugScreenshotPreviews(){
 const target=document.getElementById("bug-screenshot-previews");if(!target)return;
 target.innerHTML=state.bugScreenshots.map((item,i)=>'<div style="position:relative;width:88px;height:88px"><img src="'+item.data_url+'" alt="Screenshot preview '+(i+1)+'" style="width:88px;height:88px;object-fit:cover;border-radius:10px;border:1px solid var(--border)"><button type="button" data-action="bug-screenshot-remove" data-index="'+i+'" aria-label="Remove screenshot" style="position:absolute;right:-6px;top:-6px;border:0;border-radius:50%;width:24px;height:24px;background:#24352a;color:white;font-weight:900">×</button></div>').join("");
}
root.addEventListener("input",e=>{
 if(e.target.id==="dm-forward-search"){
  const q=String(e.target.value||"");state.dmForwardQuery=q;
  if(q.trim().length<2){state.dmForwardResults=[];const box=document.getElementById("dm-forward-results");if(box)box.innerHTML='<div class="empty">Type at least 2 characters.</div>';return}
  api("/social?action=search&q="+encodeURIComponent(q.trim()),"GET",null,true).then(result=>{state.dmForwardResults=(result.results||[]).filter(x=>x.username!==state.modalData?.recipient?.username);const box=document.getElementById("dm-forward-results");if(box)box.innerHTML=state.dmForwardResults.length?state.dmForwardResults.map(x=>'<button type="button" class="dm-forward-user" data-action="dm-forward-to" data-username="'+esc(x.username)+'">'+AvatarWithFrame(x,36)+'<span><b>'+esc(x.display_name||"Leaf User")+'</b><small>'+esc(x.username)+'</small></span></button>').join(""):'<div class="empty">No users found.</div>'}).catch(()=>{const box=document.getElementById("dm-forward-results");if(box)box.innerHTML='<div class="empty">Search is temporarily unavailable.</div>'});
 }
 if(e.target.id==="user-search-input"){
  const q=e.target.value;state.userSearchQuery=q;if(state.userSearchTimer)clearTimeout(state.userSearchTimer);state.userSearchTimer=setTimeout(()=>searchUsers(q),320);
 }
 if(e.target.matches('#profile-form [name="display_name"]')){const n=document.getElementById("xp-preview-name");if(n)n.textContent=e.target.value||"Leaf User"}
 if(e.target.matches('#profile-form [name="username"]')){const n=document.getElementById("xp-preview-handle");if(n)n.textContent=e.target.value||"@leaf_user"}
 if(e.target.matches('#profile-form [name="bio"]')){const n=document.getElementById("xp-preview-bio");if(n)n.textContent=e.target.value}
});
root.addEventListener("change",async e=>{
 if(e.target.matches('#profile-form [name="featured_badge_ids"]')&&e.target.checked&&document.querySelectorAll('#profile-form [name="featured_badge_ids"]:checked').length>3){e.target.checked=false;toast("You can feature up to 3 badges.");return;}
  if(e.target.matches("[data-setting-group]")){
  const group=e.target.dataset.settingGroup,key=e.target.dataset.settingKey,profile=state.profile?.profile||{},privacy={...(profile.privacy_settings||{})},notifications={...(profile.notification_settings||{})};
  if(group==="privacy")privacy[key]=e.target.checked;else if(group==="notification")notifications[key]=e.target.checked;
  try{state.profile=await api("/profile","POST",{action:"settings",privacy_settings:privacy,notification_settings:notifications});toast("Settings saved.");render()}catch(err){e.target.checked=!e.target.checked;toast(err.message||"Could not save settings.")}return;
 }
 if(e.target.matches('#profile-form [name="equipped_frame_id"]')){
  const target=document.getElementById("xp-preview-avatar"),frames={bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"};if(target){target.classList.remove("sprite-frame-bronze","sprite-frame-silver","sprite-frame-gold","sprite-frame-diamond","sprite-frame-emerald");target.classList.add("sprite-frame-"+(frames[e.target.value]||"bronze"));}
 }
 if(e.target.matches('#profile-form [name="equipped_theme_id"]')){
  const preview=document.querySelector(".xp-live-preview"),themes=["classic_white_lime","mint_dew","sunset_gold","diamond_mint_cyan","emerald_night","ocean_sapphire","rose_quartz","violet_dusk","crimson_flare","graphite_aurora"];if(preview){preview.classList.remove(...themes.map(x=>"profile-card-theme-"+x));preview.classList.add("profile-card-theme-"+(themes.includes(e.target.value)?e.target.value:"classic_white_lime"));}
  const main=document.querySelector(".xp-live-preview");if(main){main.dataset.themePreview=e.target.value;}
 }
 if(e.target.matches('#profile-form [name="profile_banner_id"]')){
  const banner=document.getElementById("xp-preview-banner");if(banner){banner.className="xp-preview-banner banner-"+e.target.value;banner.innerHTML=profileBannerLayer(e.target.value);}
 }
 if(e.target.matches('#profile-form [name="name_style_id"]')){
  const name=document.getElementById("xp-preview-name");if(name){name.className="name-style-"+e.target.value;}
 }
 if(e.target.matches('#profile-form [name="avatar_id"]')){
  const target=document.querySelector("#xp-preview-avatar .avatar-face");if(target)target.innerHTML=avatarVisual(e.target.value);
 }
 if(e.target.id==="bug-report-screenshots"){
  const files=Array.from(e.target.files||[]);if(files.length>3){toast("You can attach up to 3 screenshots.");e.target.value="";return;}
  state.bugScreenshots=[];try{for(const file of files){if(!file.type.startsWith("image/"))throw new Error("Choose image files only.");state.bugScreenshots.push(await compressBugScreenshot(file));}renderBugScreenshotPreviews();}catch(error){state.bugScreenshots=[];renderBugScreenshotPreviews();toast(error.message||"Could not prepare screenshot.");e.target.value="";}return;
 }
 if(e.target.matches("[data-pref]")){
  const prefs={...state.data.user.preferences,[e.target.dataset.pref]:e.target.checked};
  try{await postAction("preferences_update",{preferences:prefs});state.data.user.preferences=prefs;toast("Preference saved.")}catch(err){toast(err.message)}
 }
 if(e.target.id==="language"){try{const r=await postAction("language_update",{language:e.target.value});state.data.user.language=r.language;toast("Language preference saved.")}catch(err){toast(err.message)}}
});
window.addEventListener("focus",()=>{if(state.data&&document.visibilityState==="visible"){requestNativeFcmToken();registerFirebaseWebToken().catch(()=>{});refresh().catch(()=>{});if(state.view==="leaderboard")loadLeaderboard()}});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&state.data){requestNativeFcmToken();registerFirebaseWebToken().catch(()=>{});refresh().catch(()=>{});if(state.view==="leaderboard")loadLeaderboard()}});
window.addEventListener("offline",()=>{if(!location.pathname.endsWith("/offline.html"))location.assign("/offline.html")});
setInterval(()=>{if(document.visibilityState==="visible"&&state.data&&!state.data.needs_age_verification)refresh().catch(()=>{})},15000);
setInterval(()=>{const el=document.getElementById("contest-countdown");if(el&&state.leader?.ends_at){const ms=Math.max(0,new Date(state.leader.ends_at).getTime()-Date.now()),d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000);el.textContent=(d?d+"d ":"")+String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0")}const checkin=document.getElementById("checkin-countdown");if(checkin){const now=Date.now(),ist=new Date(now+19800000),midnight=Date.UTC(ist.getUTCFullYear(),ist.getUTCMonth(),ist.getUTCDate()+1)-19800000,left=Math.max(0,midnight-now),hours=Math.floor(left/3600000),minutes=Math.floor(left%3600000/60000),seconds=Math.floor(left%60000/1000);checkin.textContent="Next reward in "+String(hours).padStart(2,"0")+":"+String(minutes).padStart(2,"0")+":"+String(seconds).padStart(2,"0")}},1000);
boot();
})();