(() => {
"use strict";
const root=document.getElementById("app");
const hideExternalFloatingNode=node=>{if(!node||node===root||node.id==="launch-splash"||node.nodeType!==1)return;const tag=node.tagName?.toLowerCase(),id=String(node.id||""),cls=typeof node.className==="string"?node.className:"";let floating=false;try{const s=getComputedStyle(node),bottom=parseFloat(s.bottom),right=parseFloat(s.right);floating=s.position==="fixed"&&Number.isFinite(bottom)&&Number.isFinite(right)}catch(e){}if((tag==="a"&&(node.target==="_blank"||/hatchable/i.test(node.href||"")))||/badge/i.test(id+" "+cls)||floating){node.style.setProperty("display","none","important");node.style.setProperty("visibility","hidden","important");node.style.setProperty("opacity","0","important");node.style.setProperty("pointer-events","none","important")}};
if(document.body){Array.from(document.body.children).forEach(hideExternalFloatingNode);new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(hideExternalFloatingNode))).observe(document.body,{childList:true})}

try{const incoming=new URLSearchParams(location.search).get("ref");if(incoming&&/^[A-Z0-9_-]{3,16}$/i.test(incoming.trim()))localStorage.setItem("leaf_pending_referral_code",incoming.trim().toUpperCase())}catch(e){}

const state={
  data:null,profile:null,publicProfile:null,publicProfileUsername:"",publicProfilePrevious:"home",publicProfileCache:new Map(),
  connectionModalData:null,inboxUnread:0,dmReply:null,dmFullscreen:false,dmForwardId:null,dmForwardQuery:"",dmForwardResults:[],
  deletionOtpSent:false,deletionReauthenticated:false,view:"home",tab:"home",leaderPeriod:"week",leaderPage:1,leader:null,
  modal:"",modalData:null,showCooldownModal:false,busy:false,toast:"",onboarding:3,session:null,
  walletMethod:"google_play",walletHistoryFilter:"all",telegramReady:false,telegramUnlockTimer:null,
  bugScreenshots:[],currentRotation:0,userSearchQuery:"",userSearchResults:[],userSearchTimer:null,userSearchOpen:false,
  profileBadgeTab:"achievements",redemptionSubmitting:false,redemptionError:"",spinInProgress:false,
  taskCategory:"",notificationFilter:"all",showBlockedUsers:false,blockedUsers:[]
};
try{state.currentRotation=Number(localStorage.getItem("leaf_spin_current_rotation")||localStorage.getItem("leaf_spin_total_rotation")||0)||0}catch(e){}

const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=v=>Number(v||0).toLocaleString("en-IN");
function leafIconMarkup(className=""){const cls=String(className||"");return '<img class="'+esc(cls)+' leaf-vector-icon" src="/assets/leaf-icon-custom.png" alt="Leaf" width="64" height="64" loading="eager" decoding="async">'}
const compactCoins=v=>{const n=Number(v||0);if(n>=10000000)return (n/10000000).toFixed(2)+" Cr";if(n>=1000000)return (n/1000000).toFixed(2)+"M";if(n>=100000)return (n/100000).toFixed(2)+"L";if(n>=10000)return (n/1000).toFixed(1)+"K";return num(n)};
const date=v=>v?new Date(v).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"—";
const time=v=>v?new Date(v).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}):"";
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());

function friendlyMessage(message){const raw=String(message||"").trim();const key=raw.toLowerCase().replace(/[\s-]+/g,"_");const known={temporarily_unavailable:"Leaf Earn is taking longer than usual to respond. Please check your connection and try again.",request_failed:"We couldn’t complete that request. Please try again.",network_error:"Connection problem. Check your internet and try again.",failed_to_fetch:"Connection problem. Check your internet and try again.",internal_server_error:"Something went wrong on our side. Please try again shortly.",service_unavailable:"This service is temporarily busy. Please try again shortly.",unity_ad_unavailable:"No rewarded ad is available right now. Please try again shortly.",ad_unavailable:"No rewarded ad is available right now. Please try again shortly."};if(known[key])return known[key];if(/^[a-z][a-z0-9_]{2,80}$/.test(raw))return "We couldn’t complete that action. Please try again.";return raw||"Something went wrong. Please try again."}
function toast(message){const el=document.querySelector(".toast");if(el)el.remove();const d=document.createElement("div");d.className="toast";d.setAttribute("role","status");d.setAttribute("aria-live","polite");d.textContent=friendlyMessage(message);document.body.append(d);setTimeout(()=>d.remove(),2800)}

function getFb(){
  return new Promise((resolve,reject)=>{
    if(window.LeafFirebase)return resolve(window.LeafFirebase);
    let tries=0;
    const t=setInterval(()=>{
      if(window.LeafFirebase){clearInterval(t);resolve(window.LeafFirebase)}
      else if(++tries>45){clearInterval(t);reject(new Error("Firebase SDK failed to load."))}
    },100);
  });
}

/* Native Push & Local Notifications Integration + Foreground System Tray Notification */
const seenSystemNotifIds=new Set();
async function fireSystemTrayNotification(title,body,screen="notifications",code=""){
  try{
    const Cap=window.Capacitor;
    const Local=Cap?.Plugins?.LocalNotifications;
    if(Local){
      await Local.schedule({notifications:[{
        id:Math.floor(Math.random()*890000)+100000,
        title:title||"Leaf Earn",
        body:body||"",
        schedule:{at:new Date(Date.now()+350)},
        channelId:"leaf_earn_alerts",
        extra:{screen,code}
      }]}).catch(()=>{});
    }else if("Notification" in window && Notification.permission==="granted"){
      new Notification(title||"Leaf Earn",{body:body||""});
    }
  }catch(e){}
}

async function initNativeNotifications(uid,userData,notifSettings){
  try{
    const Cap=window.Capacitor;
    const Push=Cap?.Plugins?.PushNotifications;
    const Local=Cap?.Plugins?.LocalNotifications;
    if(!Push&&!Local){
      if("Notification" in window && Notification.permission==="default"){
        await Notification.requestPermission().catch(()=>{});
      }
      return;
    }
    const prefs=notifSettings||{checkin:true,achievements:true,contest:true,referrals:true,redemptions:true,security:true,messages:true};

    if(Push){
      const perm=await Push.checkPermissions();
      const granted=perm.receive==="granted"?perm:await Push.requestPermissions();
      if(granted.receive==="granted"){
        await Push.removeAllListeners();
        Push.addListener("registration",async token=>{
          try{
            const fb=await getFb();
            await fb.updateDoc(fb.doc(fb.db,"users",uid),{fcm_token:token.value,fcm_updated_at:new Date().toISOString()});
          }catch(e){}
        });
        Push.addListener("pushNotificationReceived",async notif=>{
          await fireSystemTrayNotification(notif.title||"Leaf Earn",notif.body||"",notif.data?.screen||"notifications",notif.data?.code||"");
          refresh().catch(()=>{});
        });
        Push.addListener("pushNotificationActionPerformed",action=>{
          const route=action?.notification?.data?.screen||action?.notification?.data?.route;
          if(route)navTo(route);
          else navTo("notifications");
        });
        await Push.register();
      }
    }

    if(Local){
      if(typeof Local.createChannel==="function"){
        await Local.createChannel({id:"leaf_earn_alerts",name:"Leaf Earn Alerts",description:"Rewards, redemptions, and daily streak alerts",importance:5,visibility:1,sound:"default",vibration:true}).catch(()=>{});
      }
      getFb().then(fb=>{
        if(window.__leafAnnUnsub)return;
        let firstAnn=true;
        window.__leafAnnUnsub=fb.onSnapshot(fb.query(fb.collection(fb.db,"announcements"),fb.orderBy("created_at","desc"),fb.limit(5)),snap=>{
          snap.docs.forEach(d=>{
            if(!seenSystemNotifIds.has("ann_"+d.id)){
              seenSystemNotifIds.add("ann_"+d.id);
              const ad=d.data();
              if(!firstAnn){
                fireSystemTrayNotification(ad.title||"Leaf Earn Announcement",ad.body||"",ad.screen||"home","");
              }
            }
          });
          firstAnn=false;
        },()=>{});
      }).catch(()=>{});
      const lPerm=await Local.checkPermissions();
      const lGranted=lPerm.display==="granted"?lPerm:await Local.requestPermissions();
      if(lGranted.display==="granted"){
        await Local.removeAllListeners();
        Local.addListener("localNotificationActionPerformed",async action=>{
          const extra=action?.notification?.extra||{};
          if(extra.code){try{await navigator.clipboard.writeText(extra.code);toast("Redeem code copied: "+extra.code)}catch(e){}}
          if(extra.screen)navTo(extra.screen);
        });
        const pending=(await Local.getPending().catch(()=>({notifications:[]}))).notifications||[];
        const toCancel=pending.filter(n=>[1001,1002,1003].includes(n.id));
        if(toCancel.length)await Local.cancel({notifications:toCancel}).catch(()=>{});

        const sched=[];
        const todayStr=today();
        if(prefs.checkin!==false && userData.last_checkin_date!==todayStr){
          const streak=Math.max(1,Number(userData.streak||0));
          const now=new Date();
          const at9pm=new Date();
          at9pm.setHours(21,0,0,0);
          if(at9pm.getTime()<=now.getTime())at9pm.setDate(at9pm.getDate()+1);
          sched.push({
            id:1001,
            title:`🔥 Keep your ${streak}-day streak alive!`,
            body:"Claim today's daily reward before midnight so your streak doesn't reset.",
            schedule:{at:at9pm,allowWhileIdle:true},
            extra:{screen:"checkin"}
          });
        }
        const seeds=Number(userData.seed_date===todayStr?userData.seed_count:0);
        const mysteryDone=userData.seed_date===todayStr && !!userData.mystery_claimed;
        if(!mysteryDone){
          const at730pm=new Date();
          at730pm.setHours(19,30,0,0);
          if(at730pm.getTime()<=Date.now())at730pm.setDate(at730pm.getDate()+1);
          if(seeds>=11){
            sched.push({
              id:1002,
              title:"🎁 Your Daily Mystery Box is ready to open!",
              body:"Tap now to open your Mystery Box and claim 15–100 Gold Leaf Coins!",
              schedule:{at:at730pm,allowWhileIdle:true},
              extra:{screen:"home"}
            });
          }else{
            const leftLeaves=Math.max(1,11-seeds);
            sched.push({
              id:1003,
              title:`🌱 Only ${leftLeaves} leaves left for your Mystery Box!`,
              body:`Answer ${leftLeaves} quick quiz questions to unlock your daily surprise box.`,
              schedule:{at:at730pm,allowWhileIdle:true},
              extra:{screen:"quiz"}
            });
          }
        }
        if(sched.length)await Local.schedule({notifications:sched}).catch(()=>{});
      }
    }
  }catch(e){}
}

const CHECKIN_REWARDS=[5,10,10,15,20,20,25];
const SPIN_REWARDS=[{coins:1,weight:35},{coins:5,weight:30},{coins:10,weight:20},{coins:15,weight:10},{coins:20,weight:4},{coins:30,weight:1}];
const DEFAULT_PACKAGES=[
  {id:1,payment_method:"google_play",value_inr:15,coins_required:1500,active:true,inventory_count:null},
  {id:2,payment_method:"google_play",value_inr:30,coins_required:3000,active:true,inventory_count:null},
  {id:3,payment_method:"google_play",value_inr:50,coins_required:5000,active:true,inventory_count:null},
  {id:4,payment_method:"google_play",value_inr:100,coins_required:10000,active:true,inventory_count:null},
  {id:5,payment_method:"upi",value_inr:30,coins_required:3000,active:true,inventory_count:null},
  {id:6,payment_method:"upi",value_inr:50,coins_required:5000,active:true,inventory_count:null},
  {id:7,payment_method:"upi",value_inr:100,coins_required:10000,active:true,inventory_count:null}
];
const BADGE_DEFS=[
  {id:"streak_master",name:"Streak Master",thresholds:[3,7,30],titles:["Seedling","Rooted","Evergreen"]},
  {id:"active_legend",name:"Active Legend",thresholds:[5,15,45],titles:["Regular","Dedicated","Unstoppable"]},
  {id:"spin_virtuoso",name:"Spin Virtuoso",thresholds:[5,25,100],titles:["Spinner","Wheel Pro","Fortune Master"]},
  {id:"scratch_artist",name:"Scratch Artist",thresholds:[5,25,100],titles:["Scratcher","Card Sharp","Golden Touch"]},
  {id:"brainiac",name:"Brainiac",thresholds:[5,25,100],titles:["Thinker","Scholar","Math Genius"]},
  {id:"mystery_seeker",name:"Mystery Seeker",thresholds:[1,5,15],titles:["Opener","Explorer","Vault Hunter"]},
  {id:"squad_builder",name:"Squad Builder",thresholds:[1,5,15],titles:["Recruiter","Leader","Community Titan"]},
  {id:"contest_conqueror",name:"Contest Conqueror",thresholds:[1,3,10],titles:["Contender","Podium Finisher","Champion"]},
  {id:"vault_wealth",name:"Vault & Wealth",thresholds:[500,2500,10000],titles:["Saver","Collector","Leaf Tycoon"]}
];

function computeTier(xp){
  const v=Number(xp||0);
  if(v>=10000)return "emerald";
  if(v>=5000)return "diamond";
  if(v>=2000)return "gold";
  if(v>=500)return "silver";
  return "bronze";
}

function generateMathQuestion(seq){
  const a=Math.floor(Math.random()*25)+5,b=Math.floor(Math.random()*20)+3,ans=a+b;
  const arr=Array.from(new Set([ans,ans+2,ans-1,ans+5])).sort(()=>Math.random()-0.5);
  return {id:Date.now(),sequence:seq,question:`What is ${a} + ${b}?`,options:arr.map(String),correct_index:arr.indexOf(ans),attempted:false,is_correct:false,reward_coins:0};
}

let notifUnsubscribe=null;
let userDocUnsubscribe=null;
function startRealtimeUserListener(uid,fb){
  if(userDocUnsubscribe)return;
  userDocUnsubscribe=fb.onSnapshot(fb.doc(fb.db,"users",uid),snap=>{
    if(!snap.exists()||!state.data)return;
    const u=snap.data();
    const prevCoins=Number(state.data.wallet?.balance||0);
    const nextCoins=Number(u.coins||0);
    state.data.rawUser={...(state.data.rawUser||{}),...u};
    if(state.spinInProgress||state.scratchInProgress)return;
    state.data.wallet.balance=nextCoins;
    state.data.wallet.lifetime_earned=Number(u.lifetime_earned||state.data.wallet.lifetime_earned||0);
    state.data.current_streak=Number(u.streak||state.data.current_streak||0);
    if(nextCoins!==prevCoins && !shouldPauseBackgroundRefresh())render();
  },()=>{});
}
function startRealtimeNotificationListener(uid,fb){
  startRealtimeUserListener(uid,fb);
  if(notifUnsubscribe)return;
  let initialLoad=true;
  const q=fb.query(fb.collection(fb.db,"users",uid,"notifications"),fb.orderBy("created_at","desc"),fb.limit(30));
  notifUnsubscribe=fb.onSnapshot(q,snap=>{
    snap.docs.forEach(d=>{
      if(!seenSystemNotifIds.has(d.id)){
        seenSystemNotifIds.add(d.id);
        const nd=d.data();
        if(!initialLoad && !nd.is_read){
          fireSystemTrayNotification(nd.title,nd.body,nd.screen||"notifications",nd.code||"");
        }
      }
    });
    initialLoad=false;
    if(state.data){
      const personalNotifs=snap.docs.map(d=>({id:d.id,title:d.data().title,body:d.data().body,created_at:d.data().created_at,is_read:!!d.data().is_read,code:d.data().code||"",screen:d.data().screen||"wallet"}));
      const globals=(state.data.notifications||[]).filter(n=>String(n.id).startsWith("ann_"));
      state.data.notifications=[...personalNotifs,...globals].sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||"")));
      state.data.unread_notifications=state.data.notifications.filter(n=>!n.is_read).length;
      if(!shouldPauseBackgroundRefresh())render();
    }
  },()=>{});
}

async function loadFromFirestore(uid){
  const fb=await getFb();
  const userRef=fb.doc(fb.db,"users",uid);
  const snap=await fb.getDoc(userRef);
  if(!snap.exists())return null;
  // Clean up duplicate migrated_ doc if this Auth UID already absorbed it
  if(snap.data().migrated_from_doc){
    fb.deleteDoc(fb.doc(fb.db,"users",snap.data().migrated_from_doc)).catch(()=>{});
  }
  const u=snap.data(),todayStr=today();
  const resetUpdates={};
  if(u.spin_date!==todayStr){u.spin_used=0;resetUpdates.spin_date=todayStr;resetUpdates.spin_used=0}
  if(u.scratch_date!==todayStr){u.scratch_used=0;resetUpdates.scratch_date=todayStr;resetUpdates.scratch_used=0}
  if(u.ads_date!==todayStr){u.ads_used=0;resetUpdates.ads_date=todayStr;resetUpdates.ads_used=0}
  if(u.seed_date!==todayStr){u.seed_count=0;u.mystery_claimed=false;resetUpdates.seed_date=todayStr;resetUpdates.seed_count=0;resetUpdates.mystery_claimed=false}
  if(Object.keys(resetUpdates).length)await fb.updateDoc(userRef,resetUpdates).catch(()=>{});

  const [txSnap,redSnap,refSnap,annSnap,userNotifSnap,taskSnap,pkgSnap,setSnap,chkSnap]=await Promise.all([
    fb.getDocs(fb.query(fb.collection(fb.db,"users",uid,"transactions"),fb.orderBy("created_at","desc"),fb.limit(25))).catch(()=>({docs:[]})),
    fb.getDocs(fb.query(fb.collection(fb.db,"redemptions"),fb.where("uid","==",uid))).catch(()=>({docs:[]})),
    fb.getDocs(fb.collection(fb.db,"referrals")).catch(()=>({docs:[]})),
    fb.getDocs(fb.query(fb.collection(fb.db,"announcements"),fb.orderBy("created_at","desc"),fb.limit(15))).catch(()=>({docs:[]})),
    fb.getDocs(fb.query(fb.collection(fb.db,"users",uid,"notifications"),fb.orderBy("created_at","desc"),fb.limit(30))).catch(()=>({docs:[]})),
    fb.getDocs(fb.collection(fb.db,"tasks")).catch(()=>({docs:[]})),
    fb.getDocs(fb.collection(fb.db,"packages")).catch(()=>({docs:[]})),
    fb.getDocs(fb.collection(fb.db,"settings")).catch(()=>({docs:[]})),
    fb.getDocs(fb.query(fb.collection(fb.db,"users",uid,"checkins"),fb.orderBy("checkin_date","desc"),fb.limit(30))).catch(()=>({docs:[]}))
  ]);

  const settingsMap={};
  setSnap.docs.forEach(d=>{settingsMap[d.id]=d.data().value});

  const transactions=txSnap.docs.map(d=>({id:d.id,description:d.data().title,...d.data()}));
  const redemptions=redSnap.docs.map(d=>({id:d.id,...d.data()}));
  const myMigUid=u.migrated_from_doc?u.migrated_from_doc.replace(/^migrated_/,""):"";
  const referrals=refSnap.docs.map(d=>({id:d.id,...d.data()})).filter(r=>r.referrer_uid===uid||(myMigUid&&r.referrer_uid===myMigUid)||(u.email&&String(r.referrer_email||"").toLowerCase()===String(u.email).toLowerCase()));
  let readAnnIds=new Set();
  try{readAnnIds=new Set(JSON.parse(localStorage.getItem("leaf_read_ann_"+uid)||"[]"))}catch(e){}
  const globalNotifs=annSnap.docs.map(d=>{
    const aid="ann_"+d.id;
    return {id:aid,ann_raw_id:d.id,type:"announcement",icon:d.data().icon||"announcement",title:d.data().title,body:d.data().body,created_at:d.data().created_at,is_read:readAnnIds.has(aid),screen:d.data().screen||"home"};
  });
  const annSignatures=new Set(globalNotifs.map(g=>`${String(g.title||"").trim()}::${String(g.body||"").trim()}`));
  const personalNotifs=userNotifSnap.docs
    .filter(d=>{
      const dd=d.data()||{};
      if(dd.ann_id)return false;
      const sig=`${String(dd.title||"").trim()}::${String(dd.body||"").trim()}`;
      return !annSignatures.has(sig);
    })
    .map(d=>{seenSystemNotifIds.add(d.id);return {id:d.id,type:d.data().type||"",icon:d.data().icon||"",title:d.data().title,body:d.data().body,created_at:d.data().created_at,is_read:!!d.data().is_read,code:d.data().code||"",screen:d.data().screen||"wallet"}});
  const notifications=[...personalNotifs,...globalNotifs].sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||"")));
  const checkins=chkSnap.docs.map(d=>({id:d.id,...d.data()}));
  const txCheckinDates=transactions
    .filter(t=>{
      const s=String(t.title||t.activity_type||"").toLowerCase();
      return s.includes("check-in")||s.includes("checkin");
    })
    .map(t=>{
      if(!t.created_at)return "";
      try{
        return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(t.created_at));
      }catch(e){return ""}
    })
    .filter(Boolean);
  const distinctDates=[...new Set([...checkins.map(c=>String(c.checkin_date||"").trim()).filter(Boolean),...txCheckinDates])];
  if(distinctDates.length>0){
    const myEmail=String(u.email||"").toLowerCase().trim();
    const myHandle=String(u.username||"").toLowerCase().trim().replace(/^@/,"");
    fb.getDocs(fb.collection(fb.db,"referrals")).then(rs=>{
      rs.docs.forEach(rd=>{
        const rdata=rd.data()||{};
        const refUid=String(rdata.referred_uid||rdata.referred_user_id||rdata.uid||"").trim();
        const refEmail=String(rdata.referred_email||rdata.email||"").toLowerCase().trim();
        const refHandle=String(rdata.referred_username||rdata.username||"").toLowerCase().trim().replace(/^@/,"");
        const isMatch=refUid===uid||(myEmail&&(refEmail===myEmail||refHandle===myEmail))||(myHandle&&refHandle===myHandle);
        if(!isMatch)return;
        const mergedDates=[...new Set([...(Array.isArray(rdata.checkin_dates)?rdata.checkin_dates:[]),...distinctDates])];
        const targetDays=Math.min(3,Math.max(mergedDates.length,Number(rdata.checkin_days||0)));
        if(targetDays>Number(rdata.checkin_days||0)||refUid!==uid){
          fb.updateDoc(fb.doc(fb.db,"referrals",rd.id),{referred_uid:uid,checkin_dates:mergedDates,checkin_days:targetDays}).catch(()=>{});
        }
      });
    }).catch(()=>{});
  }
  const tasks=taskSnap.docs.map(d=>({id:d.id,...d.data()})).filter(t=>t.active!==false&&!t.deleted_at);
  const packages=pkgSnap.docs.length?pkgSnap.docs.map(d=>({id:d.id,...d.data()})):DEFAULT_PACKAGES;

  const xp=Number(u.xp||u.lifetime_earned||0);
  const currentTier=computeTier(xp);
  const qualifiedRefs=referrals.filter(r=>r.status==="rewarded"||Number(r.checkin_days||0)>=3).length;

  const badgeProgress={
    streak_master:Number(u.streak||0),
    active_legend:Number(u.streak||0),
    spin_virtuoso:Number(u.total_spins||u.spin_used||0),
    scratch_artist:Number(u.total_scratches||u.scratch_used||0),
    brainiac:Number(u.total_quizzes||u.seed_count||0),
    mystery_seeker:Number(u.total_mystery||(u.mystery_claimed?1:0)),
    squad_builder:qualifiedRefs,
    contest_conqueror:Number(u.contest_wins||0),
    vault_wealth:Number(u.lifetime_earned||0)
  };
  const badges=BADGE_DEFS.map(def=>{
    const val=badgeProgress[def.id]||0;
    const tierNo=val>=def.thresholds[2]?3:val>=def.thresholds[1]?2:val>=def.thresholds[0]?1:0;
    return {badge_family_id:def.id,current_tier:tierNo,progress_value:val};
  });
  badges.push({badge_family_id:"secret_first_sprout",current_tier:1,progress_value:100});
  if(currentTier==="emerald")badges.push({badge_family_id:"secret_emerald_legend",current_tier:1,progress_value:100});
  if(u.secret_early_pioneer)badges.push({badge_family_id:"secret_early_pioneer",current_tier:1,progress_value:100});
  if(u.secret_bug_hunter)badges.push({badge_family_id:"secret_bug_hunter",current_tier:1,progress_value:100});
  if(u.secret_idea_innovator)badges.push({badge_family_id:"secret_idea_innovator",current_tier:1,progress_value:100});
  if(u.is_verified_creator)badges.push({badge_family_id:"creator_badge",current_tier:1,progress_value:100});

  state.profile={
    account:{email:u.email,created_at:u.created_at},
    profile:{
      user_id:uid,
      display_name:u.name||(u.username?String(u.username).replace(/^@+/, ""):(u.email?u.email.split("@")[0]:"Leaf User")),
      username:u.username||"@leaf_user",
      bio:u.bio||"",
      avatar_id:u.avatar_id||"leaf_striker",
      equipped_theme_id:u.equipped_theme_id||"classic_white_lime",
      equipped_frame_id:u.equipped_frame_id||"bronze_basic",
      profile_banner_id:u.profile_banner_id||"soft_mint_wave",
      name_style_id:u.name_style_id||"classic_forest",
      current_tier:currentTier,
      creator_badge:!!u.is_verified_creator,
      followers:Number(u.followers||0),
      following:Number(u.following||0),
      featured_badge_ids:Array.isArray(u.featured_badge_ids)?u.featured_badge_ids:[],
      privacy_settings:u.privacy_settings||{is_public:true,show_on_leaderboard:true,show_featured_badges:true,show_profile_id:false},
      notification_settings:u.notification_settings||{checkin:true,achievements:true,contest:true,referrals:true,redemptions:true,security:true,messages:true},
      username_can_change:true
    },
    stats:{lifetime_xp:xp,current_streak:Number(u.streak||0),weekly_rank:null},
    badges,
    badge_definitions:BADGE_DEFS,
    cosmetics:{unlocked_frames:["bronze_basic"],unlocked_themes:["classic_white_lime"],unlocked_avatars:Object.keys(STARTER_AVATAR_META)}
  };

  const currentQuiz=state.data?.quizzes?.[0]||generateMathQuestion((u.seed_count||0)+1);
  return {
    rawUser:u,
    user:{id:uid,name:u.name||(u.username?String(u.username).replace(/^@+/, ""):(u.email?u.email.split("@")[0]:"Leaf User")),email:u.email,referral_code:u.referral_code,age_verified:true,telegram_joined:!!u.telegram_joined,equipped_theme_id:u.equipped_theme_id||"classic_white_lime",preferences:{}},
    wallet:{balance:Number(u.coins||0),lifetime_earned:Number(u.lifetime_earned||0)},
    current_streak:Number(u.streak||0),
    today:{checkin_claimed:u.last_checkin_date===todayStr,spin_used:Number(u.spin_used||0),scratch_used:Number(u.scratch_used||0),ads_used:Number(u.ads_used||0)},
    engagement:{seed_count:Number(u.seed_count||0),mystery_claimed:!!u.mystery_claimed},
    settings:{
      checkin_rewards:Array.isArray(settingsMap.checkin_rewards)?settingsMap.checkin_rewards:CHECKIN_REWARDS,
      spin_rewards:Array.isArray(settingsMap.spin_rewards)&&settingsMap.spin_rewards.length?settingsMap.spin_rewards:SPIN_REWARDS,
      scratch_rewards:Array.isArray(settingsMap.scratch_rewards)&&settingsMap.scratch_rewards.length?settingsMap.scratch_rewards:[{coins:4,weight:30},{coins:7,weight:35},{coins:10,weight:20},{coins:15,weight:10},{coins:20,weight:5}],
      upi_payouts_enabled:settingsMap.upi_payouts_enabled!==false,
      cpx_surveys_enabled:settingsMap.cpx_surveys_enabled!==false,
      app_tasks_enabled:settingsMap.app_tasks_enabled!==false,
      cpx_research_logo_url:settingsMap.cpx_research_logo_url||"",
      drexi_offerwall_enabled:settingsMap.drexi_offerwall_enabled===true,
      drexi_app_id:settingsMap.drexi_app_id||"drx_leaf_earn",
      drexi_logo_url:settingsMap.drexi_logo_url||"",
      telegram_channel_url:settingsMap.telegram_channel_url||"https://t.me/LeafEarnOfficial",
      apk_download_url:settingsMap.apk_download_url||"https://github.com/sycogreen/Leaf-Earn-App/releases/latest/download/Leaf-Earn.apk",
      app_update:settingsMap.app_update||{latest_version_code:1,latest_version_name:"1.0.0",download_url:settingsMap.apk_download_url||"https://github.com/sycogreen/Leaf-Earn-App/releases/latest/download/Leaf-Earn.apk",release_notes:"Bug fixes and performance improvements.",force_update:false},
      mystery_box:{required_seeds:11},
      unity_ads:{game_id:settingsMap.unity_game_id||"800437007",placement_id:settingsMap.unity_placement_id||"BP_Rewarded_Android",organization_core_id:"13470001439646"},
      app_config:{support_email:"sycogreen1@gmail.com"}
    },
    packages,tasks,transactions,redemptions,referrals,notifications,checkins,
    unread_notifications:notifications.filter(n=>!n.is_read).length,
    quizzes:Number(u.seed_count||0)>=11?[]:[currentQuiz]
  };
}

function shouldPauseBackgroundRefresh(){if(state.modal||state.spinInProgress||state.scratchInProgress)return true;const active=document.activeElement;if(active&&active.matches&&active.matches("input,textarea"))return true;return Array.from(document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]),textarea")).some(el=>String(el.value||"").trim().length>0)}
let refreshPromise=null;
async function refresh(){
  if(shouldPauseBackgroundRefresh()||!state.session?.uid)return;
  if(refreshPromise)return refreshPromise;
  refreshPromise=(async()=>{
    const payload=await loadFromFirestore(state.session.uid);
    if(payload&&!shouldPauseBackgroundRefresh()){state.data=payload;render();}
  })();
  try{return await refreshPromise}finally{refreshPromise=null}
}

/* Public Profile Loader & Viewer (Works for Both Own Profile & Other Users) */
async function openPublicProfile(username="",userId=""){
  try{
    const fb=await getFb();
    const cleanHandle=String(username||"").replace(/^@+/,"").toLowerCase();
    let targetDoc=null;
    if(userId){
      const s=await fb.getDoc(fb.doc(fb.db,"users",userId));
      if(s.exists())targetDoc={id:s.id,...s.data()};
    }
    if(!targetDoc&&cleanHandle){
      const allSnap=await fb.getDocs(fb.collection(fb.db,"users"));
      const found=allSnap.docs.find(d=>String(d.data().username||"").replace(/^@+/,"").toLowerCase()===cleanHandle);
      if(found)targetDoc={id:found.id,...found.data()};
    }
    if(!targetDoc){toast("Profile not found.");return;}
    const u=targetDoc;
    const xp=Number(u.xp||u.lifetime_earned||0);
    const tier=computeTier(xp);
    const frameMap={bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"};
    const frame=frameMap[u.equipped_frame_id]||tier;
    const featuredIds=Array.isArray(u.featured_badge_ids)?u.featured_badge_ids.slice(0,3):[];
    const createdMs=u.created_at?new Date(u.created_at).getTime():Date.now();
    const ageDays=Math.max(1,Math.floor((Date.now()-createdMs)/86400000));
    const isOwn=u.id===state.session?.uid;
    const followingList=Array.isArray(state.data?.rawUser?.following_uids)?state.data.rawUser.following_uids:[];
    state.publicProfile={
      user_id:u.id,
      display_name:u.name||(u.username?String(u.username).replace(/^@+/, ""):(u.email?u.email.split("@")[0]:"Leaf User")),
      username:u.username||("@"+(u.name||"leaf_user").toLowerCase().replace(/\s+/g,"")),
      bio:u.bio||"",
      avatar_id:u.avatar_id||"leaf_striker",
      frame_class:frame,
      current_tier:tier,
      equipped_theme_id:u.equipped_theme_id||"classic_white_lime",
      profile_banner_id:u.profile_banner_id||"soft_mint_wave",
      name_style_id:u.name_style_id||"classic_forest",
      creator_badge:!!u.is_verified_creator,
      current_streak:Number(u.streak||0),
      account_age_days:ageDays,
      lifetime_xp:xp,
      badges_unlocked:featuredIds.length||1,
      followers:Number(u.followers||0),
      following:Number(u.following||0),
      featured_badges:featuredIds.map(id=>({id,tier:1})),
      is_own:isOwn,
      is_following:followingList.includes(u.id),
      weekly_rank:state.leader?.entries?.find(x=>x.profile_user_id===u.id)?.rank||null
    };
    state.publicProfilePrevious=state.view;
    state.view="public-profile";
    state.modal="";
    pushScreenHistory("public-profile",state.tab);
    render();
  }catch(e){toast("Could not open profile.")}
}

async function postAction(action,extra={}){
  if(state.busy)return null;
  state.busy=true;
  try{
    const fb=await getFb(),uid=state.session.uid,userRef=fb.doc(fb.db,"users",uid),todayStr=today();
    const recordTx=async(title,amount)=>fb.addDoc(fb.collection(fb.db,"users",uid,"transactions"),{title,amount,status:"completed",created_at:new Date().toISOString()});

    if(action==="claim_daily"){
      if(state.data.today.checkin_claimed)throw new Error("Today's reward is already claimed.");
      const nextStreak=(state.data.current_streak||0)+1;
      const rewards=state.data.settings.checkin_rewards||CHECKIN_REWARDS;
      const reward=Number(rewards[(nextStreak-1)%rewards.length]||5);
      await fb.updateDoc(userRef,{coins:fb.increment(reward),lifetime_earned:fb.increment(reward),xp:fb.increment(reward),streak:nextStreak,last_checkin_date:todayStr});
      await fb.addDoc(fb.collection(fb.db,"users",uid,"checkins"),{checkin_date:todayStr,day_number:nextStreak,reward_coins:reward,created_at:new Date().toISOString()});
      await recordTx(`Daily Check-in (Day ${nextStreak})`,reward);
      try{
        const [allRefs,txAll,chkAll]=await Promise.all([
          fb.getDocs(fb.collection(fb.db,"referrals")),
          fb.getDocs(fb.collection(fb.db,"users",uid,"transactions")).catch(()=>({docs:[]})),
          fb.getDocs(fb.collection(fb.db,"users",uid,"checkins")).catch(()=>({docs:[]}))
        ]);
        const dateSet=new Set([todayStr]);
        chkAll.docs.forEach(c=>{
          const dt=String(c.data()?.checkin_date||"").trim();
          if(dt)dateSet.add(dt);
        });
        txAll.docs.forEach(t=>{
          const td=t.data()||{};
          const title=String(td.title||td.activity_type||"").toLowerCase();
          if(title.includes("check-in")||title.includes("checkin")){
            const iso=String(td.created_at||"").trim();
            if(iso){
              try{
                const istDay=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(iso));
                if(istDay)dateSet.add(istDay);
              }catch(err){}
            }
          }
        });
        const distinctDates=[...dateSet];
        const myEmail=String(state.data?.user?.email||state.session?.email||"").toLowerCase().trim();
        const myName=String(state.data?.user?.name||state.data?.rawUser?.name||"").toLowerCase().trim();
        const myHandle=String(state.profile?.profile?.username||state.data?.rawUser?.username||"").toLowerCase().trim().replace(/^@/,"");
        const myMigUid=state.data?.rawUser?.migrated_from_doc?String(state.data.rawUser.migrated_from_doc).replace(/^migrated_/,""):"";
        let matchedAny=false;
        for(const rd of allRefs.docs){
          const rdata=rd.data()||{};
          const refUid=String(rdata.referred_uid||rdata.referred_user_id||rdata.uid||"").trim();
          const refEmail=String(rdata.referred_email||rdata.email||"").toLowerCase().trim();
          const refHandle=String(rdata.referred_username||rdata.username||"").toLowerCase().trim().replace(/^@/,"");
          const refName=String(rdata.referred_name||"").toLowerCase().trim();
          const matchesUid=refUid===uid||(myMigUid&&refUid===myMigUid);
          const matchesEmail=myEmail&&(refEmail===myEmail||refHandle===myEmail);
          const matchesHandle=(myHandle&&refHandle===myHandle)||(myName&&refHandle===myName)||(myName&&refName===myName);
          if(matchesUid||matchesEmail||matchesHandle){
            matchedAny=true;
            const prevDates=Array.isArray(rdata.checkin_dates)?rdata.checkin_dates:[];
            const nextDates=[...new Set([...prevDates,...distinctDates])];
            const prevDays=Number(rdata.checkin_days||0);
            const newCount=Math.min(3,Math.max(nextDates.length,prevDays+(prevDates.includes(todayStr)?0:1)));
            await fb.updateDoc(fb.doc(fb.db,"referrals",rd.id),{
              referred_uid:uid,
              referred_email:rdata.referred_email||myEmail||"",
              checkin_dates:nextDates,
              checkin_days:newCount,
              last_checkin_date:todayStr
            });
          }
        }
        const referredBy=state.data?.rawUser?.referred_by;
        if(!matchedAny&&referredBy){
          const newCount=Math.min(3,distinctDates.length);
          await fb.addDoc(fb.collection(fb.db,"referrals"),{
            referrer_uid:String(referredBy),
            referred_uid:uid,
            referred_email:myEmail||"",
            referred_username:myHandle||state.data?.user?.name||"Leaf User",
            checkin_dates:distinctDates,
            checkin_days:newCount,
            last_checkin_date:todayStr,
            status:"pending",
            created_at:new Date().toISOString()
          });
        }
      }catch(e){console.warn("Referral sync error:",e)}
      state.data.current_streak=nextStreak;
      state.data.today.checkin_claimed=true;
      state.data.rawUser.streak=nextStreak;
      state.data.rawUser.last_checkin_date=todayStr;
      if(state.profile?.stats)state.profile.stats.current_streak=nextStreak;
      return {ok:true,reward};
    }
    if(action==="spin"){
      if(state.data.today.spin_used>=5)throw new Error("You've used all five spins today.");
      const spinList=Array.isArray(state.data.settings?.spin_rewards)&&state.data.settings.spin_rewards.length?state.data.settings.spin_rewards:SPIN_REWARDS;
      const totalW=spinList.reduce((s,x)=>s+Math.max(1,Number(x.weight||1)),0);
      let r=Math.random()*totalW,won=Number(spinList[0]?.coins||1);
      for(const item of spinList)if((r-=Math.max(1,Number(item.weight||1)))<=0){won=Number(item.coins||1);break}
      await fb.updateDoc(userRef,{coins:fb.increment(won),lifetime_earned:fb.increment(won),xp:fb.increment(won),spin_date:todayStr,spin_used:fb.increment(1),total_spins:fb.increment(1)});
      await recordTx("Spin & Win Reward",won);
      return {ok:true,credited:true,coins:won};
    }
    if(action==="scratch"){
      if(state.data.today.scratch_used>=5)throw new Error("You've used all five scratch cards today.");
      const scratchList=Array.isArray(state.data.settings?.scratch_rewards)&&state.data.settings.scratch_rewards.length?state.data.settings.scratch_rewards:[{coins:4,weight:30},{coins:7,weight:35},{coins:10,weight:20},{coins:15,weight:10},{coins:20,weight:5}];
      const totalW=scratchList.reduce((s,x)=>s+Math.max(1,Number(x.weight||1)),0);
      let r=Math.random()*totalW,won=Number(scratchList[0]?.coins||4);
      for(const item of scratchList)if((r-=Math.max(1,Number(item.weight||1)))<=0){won=Number(item.coins||4);break}
      await fb.updateDoc(userRef,{coins:fb.increment(won),lifetime_earned:fb.increment(won),xp:fb.increment(won),scratch_date:todayStr,scratch_used:fb.increment(1),total_scratches:fb.increment(1)});
      await recordTx("Scratch Card Reward",won);
      return {ok:true,coins:won};
    }
    if(action==="quiz_answer"){
      const q=state.data.quizzes[0];
      if(!q)throw new Error("No active question.");
      if(Number(extra.answer_index)===Number(q.correct_index)){q.attempted=true;q.is_correct=true;return {ok:true,correct:true}}
      state.data.quizzes=[generateMathQuestion((state.data.engagement.seed_count||0)+1)];
      return {ok:true,correct:false};
    }
    if(action==="seed_claim"){
      const nextSeed=Math.min(11,(state.data.engagement.seed_count||0)+1);
      await fb.updateDoc(userRef,{seed_date:todayStr,seed_count:nextSeed,total_quizzes:fb.increment(1),xp:fb.increment(5)});
      state.data.quizzes=nextSeed>=11?[]:[generateMathQuestion(nextSeed+1)];
      return {ok:true,seed_count:nextSeed};
    }
    if(action==="mystery_box"){
      if(state.data.engagement.seed_count<11)throw new Error("Collect all 11 leaves first.");
      if(state.data.engagement.mystery_claimed)throw new Error("Mystery Box already opened today.");
      const reward=Math.floor(Math.random()*86)+15;
      await fb.updateDoc(userRef,{coins:fb.increment(reward),lifetime_earned:fb.increment(reward),xp:fb.increment(reward),mystery_claimed:true,total_mystery:fb.increment(1)});
      await recordTx("Daily Mystery Box Reward",reward);
      return {ok:true,reward};
    }
    if(action==="promo_redeem"){
      const code=String(extra.code||"").trim().toUpperCase();
      if(!code)throw new Error("Invalid Promo code");
      let pData=null,pDocId=code;
      try{
        const pDoc=await fb.getDoc(fb.doc(fb.db,"promo_codes",code));
        if(pDoc.exists()){pData=pDoc.data();pDocId=pDoc.id;}
      }catch(e){}
      if(!pData){
        try{
          const allPromos=await fb.getDocs(fb.collection(fb.db,"promo_codes"));
          const match=allPromos.docs.find(d=>String(d.data().code||d.id||"").trim().toUpperCase()===code);
          if(match){pData=match.data();pDocId=match.id;}
        }catch(e){}
      }
      if(!pData)throw new Error("Invalid Promo code");
      const usedList=Array.isArray(state.data?.rawUser?.used_promos)?state.data.rawUser.used_promos:[];
      const usedRef=fb.doc(fb.db,"users",uid,"used_promos",pDocId);
      const alreadyUsed=usedList.includes(pDocId)||usedList.includes(code)||(await fb.getDoc(usedRef).then(s=>s.exists()).catch(()=>false));
      if(alreadyUsed)throw new Error("Promo code used already");
      if(pData.active===false||pData.is_active===false)throw new Error("Promo code is expired");
      if(pData.expires_at&&new Date(pData.expires_at).getTime()<Date.now())throw new Error("Promo code is expired");
      const maxUses=Number(pData.max_uses||0),curUses=Number(pData.current_uses||0);
      if(maxUses>0&&curUses>=maxUses)throw new Error("Promo code is expired");
      const reward=Number(pData.reward??pData.coin_reward??25);
      await fb.setDoc(usedRef,{code,reward,used_at:new Date().toISOString()}).catch(()=>{});
      await fb.updateDoc(fb.doc(fb.db,"promo_codes",pDocId),{current_uses:fb.increment(1)}).catch(()=>{});
      await fb.updateDoc(userRef,{coins:fb.increment(reward),lifetime_earned:fb.increment(reward),used_promos:[...new Set([...usedList,pDocId,code])]});
      await recordTx(`Promo Code (${code})`,reward);
      await fb.addDoc(fb.collection(fb.db,"users",uid,"notifications"),{title:"🎁 Promo Code Redeemed!",body:`+${reward} Gold Leaf Coins have been added to your wallet from code ${code}!`,screen:"wallet-coins",is_read:false,created_at:new Date().toISOString()}).catch(()=>{});
      return {ok:true,reward};
    }
    if(action==="telegram_claim"){
      if(state.data.user.telegram_joined)throw new Error("Already claimed.");
      await fb.updateDoc(userRef,{telegram_joined:true,coins:fb.increment(10),lifetime_earned:fb.increment(10)});
      await recordTx("Telegram Community Bonus",10);
      return {ok:true,reward:10};
    }
    if(action==="bug_report_submit"){
      await fb.addDoc(fb.collection(fb.db,"bug_reports"),{uid,email:state.data.user.email,subject:extra.subject,description:extra.description,status:"open",created_at:new Date().toISOString()});
      return {ok:true};
    }
    if(action==="suggestion_submit"){
      await fb.addDoc(fb.collection(fb.db,"suggestions"),{uid,email:state.data.user.email,title:extra.title,description:extra.description,status:"submitted",created_at:new Date().toISOString()});
      return {ok:true};
    }
    if(action==="deletion_request_submit"){
      await fb.addDoc(fb.collection(fb.db,"deletion_requests"),{uid,email:state.data.user.email,reason:extra.reason,explanation:extra.explanation||"",status:"pending",created_at:new Date().toISOString()});
      return {ok:true};
    }
    return {ok:true};
  }finally{state.busy=false}
}

let lastExitAttempt=0;
const viewStack=[{view:"home",tab:"home"}];
function pushScreenHistory(view,tab){
  const top=viewStack[viewStack.length-1];
  if(!top||top.view!==view){
    viewStack.push({view,tab});
    if(viewStack.length>30)viewStack.shift();
  }
  try{
    history.pushState({leafEarn:true,leafIndex:viewStack.length,view,tab},"",location.pathname+location.search+"#"+view);
  }catch(e){}
}
function handleInAppBack(){
  if(state.modal){
    if(state.modal==="reward-cooldown"&&Number(state.modalData?.cooldownEndTime||0)>Date.now())return true;
    state.modal="";state.modalData=null;render();return true;
  }
  if(viewStack.length>1){
    viewStack.pop();
    const prev=viewStack[viewStack.length-1];
    state.view=prev.view;
    state.tab=prev.tab||(navItems.some(x=>x[0]===prev.view)?prev.view:state.tab);
    if(state.view!=="public-profile")state.publicProfile=null;
    render();
    return true;
  }
  if(state.view!=="home"){
    viewStack.length=0;
    viewStack.push({view:"home",tab:"home"});
    state.view="home";state.tab="home";render();return true;
  }
  const now=Date.now();
  if(now-lastExitAttempt<2200)return false;
  lastExitAttempt=now;
  toast("Press back again to exit Leaf Earn");
  return true;
}
window.addEventListener("popstate",()=>{
  if(handleInAppBack()){
    try{history.pushState({leafEarn:true,leafIndex:viewStack.length,view:state.view,tab:state.tab},"",location.pathname+location.search+"#"+state.view)}catch(e){}
  }
});
document.addEventListener("backbutton",e=>{
  if(handleInAppBack()){e.preventDefault();e.stopPropagation()}
},false);
if(window.Capacitor?.Plugins?.App?.addListener){
  window.Capacitor.Plugins.App.addListener("backButton",()=>{
    if(!handleInAppBack()){
      window.Capacitor.Plugins.App.exitApp();
    }
  });
}

function navTo(view){
  const nextTab=navItems.some(x=>x[0]===view)?view:state.tab;
  state.view=view;
  state.tab=nextTab;
  state.modal="";
  pushScreenHistory(view,nextTab);
  render();
  if(view==="leaderboard")loadLeaderboard();
  if(view==="wallet")refresh().catch(()=>{});
}
function setTab(tab){navTo(tab)}

/* Original Hatchable Icons */
const icon=(name)=>({home:'<svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',wallet:'<svg viewBox="0 0 24 24"><path d="M4 6h15a2 2 0 0 1 2 2v11H4a2 2 0 0 1-2-2V6a3 3 0 0 1 3-3h13"/><path d="M16 12h5M17 12h.01"/></svg>',leaderboard:'<svg viewBox="0 0 24 24"><path d="M4 20h16M7 16V9h3v7m2 0V4h3v12m2 0v-5h3v5"/></svg>',refer:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c.3-3.5 2.2-5.5 5.5-5.5s5.2 2 5.5 5.5M16 7.5a2.7 2.7 0 1 1 0 5.4M17 15c2.3.3 3.5 2 3.7 5"/></svg>',profile:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3-6 8-6s8 2 8 6"/></svg>',notification:'<svg viewBox="0 0 24 24"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>',"message-circle":'<svg viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-12.8 7.3L3 20l1.2-4.4A8.5 8.5 0 1 1 21 11.5Z"/></svg>',scratch:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 16 4-5 3 3 3-5"/></svg>'})[name]||'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>';
const featureIcon=(name)=>({spin:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3v6m9 3h-6m-3 9v-6m-9-3h6"/><circle cx="12" cy="12" r="2"/></svg>',leaderboard:'<svg viewBox="0 0 24 24"><path d="M4 20h16M7 16V9h3v7m2 0V4h3v12m2 0v-5h3v5"/></svg>',google_play:'<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#34A853" d="M4 3.8v24.4c0 .8.9 1.3 1.6.8L20 16 5.6 3c-.7-.6-1.6 0-1.6.8Z"/><path fill="#4285F4" d="m20 16 5.3-4.8L7 1.2 20 16Z"/><path fill="#FBBC04" d="m20 16 5.3 4.8L7 30.8 20 16Z"/><path fill="#EA4335" d="m25.3 11.2 4.1 2.4c1.1.7 1.1 2.3 0 3l-4.1 2.4L20 16l5.3-4.8Z"/></svg>',upi:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 9h18l-4-4m4 4-4 4" fill="none" stroke="#F28C28" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 23H10l4 4m-4-4 4-4" fill="none" stroke="#138A52" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'})[name]||icon(name);
const navItems=[["home","home","Home"],["wallet","wallet","Wallet"],["leaderboard","leaderboard","Leaderboard"],["refer","refer","Refer"],["profile","profile","Profile"]];
const themeTokens={forest:{primary:"#15803D",dark:"#14532D",tint:"#F0FDF4",sage:"#86B99A",cream:"#F7FCF8",ink:"#173322"},classic_white_lime:{primary:"#397A35",dark:"#244B35",tint:"#E6EDE1",sage:"#91A98B",cream:"#F8F6ED",ink:"#17291E"},mint_dew:{primary:"#16866B",dark:"#105B4B",tint:"#DFF7ED",sage:"#69B99A",cream:"#F2FCF7",ink:"#124B3C"},sunset_gold:{primary:"#B7791F",dark:"#704718",tint:"#FFF0CF",sage:"#D8A84B",cream:"#FFFAF1",ink:"#633C12"},diamond_mint_cyan:{primary:"#087E9A",dark:"#17445C",tint:"#DDF7FC",sage:"#83CBD8",cream:"#F4FCFF",ink:"#17445C"},emerald_night:{primary:"#087346",dark:"#103E2B",tint:"#D5F0DF",sage:"#247B51",cream:"#F3FBF5",ink:"#103E2B"},ocean_sapphire:{primary:"#1463A5",dark:"#123A63",tint:"#E2F1FF",sage:"#77B7E8",cream:"#F5FAFF",ink:"#163B5C"},rose_quartz:{primary:"#B85D78",dark:"#71364D",tint:"#FCE8EF",sage:"#D99AAF",cream:"#FFF7FA",ink:"#552B3C"},violet_dusk:{primary:"#7040B8",dark:"#3B1F6E",tint:"#F1EAFE",sage:"#A78BFA",cream:"#FAF8FF",ink:"#2F2050"},crimson_flare:{primary:"#B8323E",dark:"#671D2A",tint:"#FDE8E9",sage:"#E17A82",cream:"#FFF7F6",ink:"#521F27"},graphite_aurora:{primary:"#475569",dark:"#1F2937",tint:"#E8EDF4",sage:"#94A3B8",cream:"#F8FAFC",ink:"#1F2937"}};
function applyTheme(preferred){const equipped=state.profile?.profile?.equipped_theme_id||state.data?.user?.equipped_theme_id,key=preferred||equipped||"classic_white_lime",t=themeTokens[key]||themeTokens.classic_white_lime,s=document.documentElement.style;s.setProperty("--forest",t.primary);s.setProperty("--forest-dark",t.dark);s.setProperty("--tint",t.tint);s.setProperty("--sage",t.sage);s.setProperty("--sage-light",t.tint);s.setProperty("--cream",t.cream);s.setProperty("--ink",t.ink);s.setProperty("--border",t.sage+"66");s.setProperty("--theme-primary",t.primary);s.setProperty("--theme-dark",t.dark);s.setProperty("--theme-tint",t.tint);s.setProperty("--theme-accent",t.sage);s.setProperty("--theme-card",t.cream);s.setProperty("--theme-surface",t.cream);document.body.dataset.theme=key;}

const STARTER_AVATAR_META={leaf_striker:{name:"Leaf Striker",position:"0% 0%"},neon_visor:{name:"Neon Visor",position:"50% 0%"},pitch_ace:{name:"Pitch Ace",position:"100% 0%"},shadow_leaf:{name:"Shadow Leaf",position:"0% 50%"},beat_drop:{name:"Beat Drop",position:"50% 50%"},emerald_blade:{name:"Emerald Blade",position:"100% 50%"},sky_scout:{name:"Sky Scout",position:"0% 100%"},pixel_queen:{name:"Pixel Queen",position:"50% 100%"},mint_spark:{name:"Mint Spark",position:"100% 100%"}};
function avatarVisual(id){const item=STARTER_AVATAR_META[id]||STARTER_AVATAR_META.leaf_striker;const key=STARTER_AVATAR_META[id]?id:"leaf_striker";return '<span class="starter-avatar-art starter-avatar-'+key+'" role="img" aria-label="'+esc(item.name)+'"></span>'}
function socialAvatar(p){return avatarVisual(p?.avatar_id||"leaf_striker")}
const PROFILE_BANNER_IMAGES={obsidian_emerald:"https://i.ibb.co/bgS5yrbq/1795667835163.png",diamond_aurora:"https://i.ibb.co/x8tQgQv4/1795667856660.png",royal_velvet:"https://i.ibb.co/jv3XLsRX/1795667875427.png"};
function profileBannerLayer(id,lazy=false){const src=PROFILE_BANNER_IMAGES[String(id||"")];return src?'<img class="profile-banner-image" src="'+src+'" alt="" aria-hidden="true" loading="'+(lazy?"lazy":"eager")+'" decoding="async">':""}
const CREATOR_BADGE_IMAGE_URL="https://i.ibb.co/Wp30YhZT/1795599530081.png";
function creatorBadgeImage(extraClass=""){return '<img class="creator-badge-image '+extraClass+'" src="'+CREATOR_BADGE_IMAGE_URL+'" alt="Verified Creator">'}

/* Exact Sprite Sheet Coordinates from /assets/Sheets/leaf-sheet-1.png, leaf-sheet-2.png, leaf-sheet-3.png */
const SHEET_SPRITES={
  bronze:{sheet:1,pos:"0% 0%"},
  silver:{sheet:1,pos:"50% 0%"},
  gold:{sheet:1,pos:"100% 0%"},
  diamond:{sheet:1,pos:"0% 50%"},
  bug_hunter:{sheet:1,pos:"50% 50%"},
  emerald:{sheet:1,pos:"100% 50%"},
  comeback_leaf:{sheet:1,pos:"0% 100%"},
  idea_innovator:{sheet:1,pos:"50% 100%"},
  hidden_treasure:{sheet:1,pos:"100% 100%"},
  perfect_week:{sheet:2,pos:"0% 0%"},
  profile_stylist:{sheet:2,pos:"50% 0%"},
  curious_explorer:{sheet:2,pos:"100% 0%"},
  all_rounder:{sheet:2,pos:"0% 50%"},
  emerald_legend:{sheet:2,pos:"50% 50%"},
  early_pioneer:{sheet:2,pos:"100% 50%"},
  first_sprout:{sheet:2,pos:"0% 100%"},
  vault_wealth:{sheet:2,pos:"50% 100%"},
  contest_conqueror:{sheet:2,pos:"100% 100%"},
  squad_builder:{sheet:3,pos:"0% 0%"},
  mystery_seeker:{sheet:3,pos:"50% 0%"},
  brainiac:{sheet:3,pos:"100% 0%"},
  scratch_artist:{sheet:3,pos:"0% 50%"},
  spin_virtuoso:{sheet:3,pos:"50% 50%"},
  active_legend:{sheet:3,pos:"100% 50%"},
  streak_master:{sheet:3,pos:"50% 100%"}
};

function sheetSpriteStyle(key){
  const sp=SHEET_SPRITES[key];
  if(!sp)return "";
  return `background-image:url('/assets/Sheets/leaf-sheet-${sp.sheet}.png');background-size:300% 300%;background-position:${sp.pos};background-repeat:no-repeat;`;
}

function badgeSprite(id,tier=0,locked=false){
  const key=String(id||"").replace(/^secret_/,"");
  if(key==="creator_badge")return '<span class="leaf-badge-wrap creator-badge-art '+(locked?"is-locked":"")+'">'+creatorBadgeImage()+(locked?'<i class="badge-lock" aria-label="Locked">🔒</i>':'')+'</span>';
  const family=["streak_master","active_legend","spin_virtuoso","scratch_artist","brainiac","mystery_seeker","squad_builder","contest_conqueror","vault_wealth"].includes(key);
  const n=Math.max(0,Math.min(3,Number(tier)||0)),roman={1:"I",2:"II",3:"III"};
  return '<span class="leaf-badge-wrap '+(family&&n?"tiered tier-"+n:"")+(locked?" is-locked":"")+'"><span class="leaf-badge-sprite badge-art-'+esc(key)+'" style="'+sheetSpriteStyle(key)+'"></span>'+(locked?'<i class="badge-lock" aria-label="Locked">🔒</i>':family&&n?'<i class="badge-tier-pill">'+roman[n]+'</i>':"")+'</span>';
}
function secretBadgeSprite(id,open){return open?badgeSprite(id,0,false):'<span class="leaf-badge-wrap secret-hidden"><span class="secret-question">?</span><i class="badge-lock" aria-label="Locked">🔒</i></span>'}
function prettyBadgeName(id){const key=String(id||"").replace(/^secret_/,"");if(key==="creator_badge")return "Verified Creator";if(key==="diamond_guardian")return "Diamond Guardian";return key.replaceAll("_"," ").replace(/\b\w/g,x=>x.toUpperCase())}

function AvatarWithFrame(p={},size=40){
  p=p||{};
  const n=Math.max(1,Number(size)||40);
  const frameFromId=({bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"})[p.equipped_frame_id];
  const rawFrame=String(p.frame_class||frameFromId||p.current_tier||"bronze").replace(/[^a-z]/g,"");
  const frame=SHEET_SPRITES[rawFrame]?rawFrame:"bronze";
  return '<span class="avatar-with-frame social-mini-avatar xp-avatar-frame tier-frame-'+esc(frame)+' sprite-frame sprite-frame-'+esc(frame)+'" style="position:relative;width:'+n+'px;height:'+n+'px;min-width:'+n+'px;min-height:'+n+'px;max-width:'+n+'px;max-height:'+n+'px;flex:0 0 '+n+'px;aspect-ratio:1/1;border-radius:50%;overflow:visible;--avatar-icon-size:'+Math.round(n*.64)+'px"><span class="avatar-face" style="width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center">'+socialAvatar(p)+'</span><span class="avatar-sprite-ring" aria-hidden="true" style="position:absolute;inset:-10%;pointer-events:none;'+sheetSpriteStyle(frame)+'"></span></span>';
}

function header(){const d=state.data;const inner=!navItems.some(x=>x[0]===state.view);return `<header class="topbar"><div style="display:flex;align-items:center;gap:10px">${inner?'<button class="icon-btn" data-action="back" aria-label="Back">‹</button>':''}<button type="button" class="brand brand-home" data-action="brand-home" aria-label="Go to Leaf Earn Home"><img class="brand-full-logo" src="/assets/leaf-earn-brand.webp" alt="Leaf Earn" width="36" height="36"><span>Leaf Earn</span></button></div><div class="top-actions"><button class="coin-pill coin-pill-button" data-tab="wallet" type="button" title="Full balance: ${num(d.wallet.balance)} coins"><span class="coin-icon"><img src="/assets/leaf-coin.webp" alt=""></span><span class="coin-compact">${compactCoins(d.wallet.balance)}</span><small>COINS</small></button><button class="icon-btn" data-action="notifications" aria-label="Notifications">${icon("notification")}${d.unread_notifications?'<i class="dot"></i>':''}</button></div></header>`}
function bottom(){const profile=state.profile?.profile||{avatar_id:"leaf_striker"};return `<nav class="bottom-nav">${navItems.map(([id,ico,label])=>`<button class="nav-item ${state.tab===id?"active":""}" data-tab="${id}"><span>${id==="profile"?`<span class="nav-profile-avatar">${socialAvatar(profile)}</span>`:featureIcon(ico)}</span>${label}</button>`).join("")}</nav>`}
function screenTitle(title,sub=""){return `<div class="screen-title"><h1>${title}</h1>${sub?'<p>'+sub+'</p>':''}</div>`}
function activityList(rows){if(!rows?.length)return '<div class="empty">◌<b>No activity yet</b>Your coin activity will appear here.</div>';return '<div class="activity-list">'+rows.map(t=>`<div class="activity-row"><div class="activity-label"><div><strong>${esc(t.description||t.title||"Coin activity")}</strong><small>${time(t.created_at)} · ${esc(t.status||"completed")}</small></div></div><span class="${t.amount<0?"amount-minus":"amount-plus"} whitespace-nowrap shrink-0 flex items-center gap-1.5"><img class="coin-ledger-icon" src="/assets/leaf-coin.webp" alt="" width="16" height="16">${t.amount>0?"+":""}${num(t.amount)}</span></div>`).join("")+'</div>'}
function featureCard(id,ico,title,desc,reward,status="Available",disabled=false){return `<button class="earn-card" data-action="open" data-screen="${id}" ${disabled?"disabled":""}><span class="earn-icon">${ico}</span><strong>${title}</strong><small>${desc}</small><span class="reward">${reward} · ${status}</span></button>`}
function checkinStreak(){return Math.max(0,Number(state.data?.current_streak??0)||0)}

function renderHomeDiscovery(d){
  const tasks=(d.settings?.app_tasks_enabled!==false?(d.tasks||[]):[]).slice(0,12);
  const taskCards=tasks.map(t=>{
    const category=String(t.category||"");
    const video=/video/i.test(category);
    const ratioStyle=video?'aspect-ratio:3/2;':'aspect-ratio:1/1;';
    const mediaHtml=t.thumbnail_url
      ?'<img src="'+esc(t.thumbnail_url)+'" alt="" style="width:100%;height:100%;object-fit:cover;display:block">'
      :'<span class="home-discovery-icon">'+(video?'▶':category==="App Offers"?'▣':'↗')+'</span>';
    return '<button type="button" class="home-discovery-card" data-action="task-open" data-id="'+esc(t.id)+'"><span class="home-discovery-media '+(video?'is-video':'')+'" style="width:100%;'+ratioStyle+'height:auto;overflow:hidden;border-radius:14px;display:flex;align-items:center;justify-content:center">'+mediaHtml+'</span><strong>'+esc(t.title)+'</strong><span class="home-discovery-meta"><small>'+esc(category)+'</small><b>'+(Number(t.reward_coins)>0?'+'+num(t.reward_coins)+' 🪙':'Info')+'</b></span></button>';
  }).join("");
  const drexiLogo=String(d.settings?.drexi_logo_url||"").trim();
  const drexiCard=d.settings?.drexi_offerwall_enabled===true
    ? '<button type="button" class="home-discovery-card" data-action="open" data-screen="drexi"><span class="home-discovery-media" style="width:100%;aspect-ratio:1/1;height:auto;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#fff;border-radius:14px">'+(drexiLogo?'<img src="'+esc(drexiLogo)+'" alt="Drexi 10 Offerwall" style="display:block;width:100%;height:100%;object-fit:contain;padding:8px">':'<span class="home-discovery-icon">🎯</span>')+'</span><strong>Drexi 10 Offerwall</strong><span class="home-discovery-meta"><small>Tasks &amp; Apps</small><b>Earn coins</b></span></button>'
    : '';
  const allTaskCards=drexiCard+taskCards;
  const surveyCards=[],cpxLogo=String(d.settings?.cpx_research_logo_url||"").trim();
  if(d.settings?.cpx_surveys_enabled!==false){
    surveyCards.push('<button type="button" class="home-discovery-card" data-action="open" data-screen="surveys"><span class="home-discovery-media" style="width:100%;aspect-ratio:1/1;height:auto;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#fff;border-radius:14px">'+(cpxLogo?'<img src="'+esc(cpxLogo)+'" alt="CPX Research" style="display:block;width:100%;height:100%;object-fit:contain;padding:8px">':'<span class="home-discovery-icon">📊</span>')+'</span><strong>CPX Research</strong><span class="home-discovery-meta"><small>Survey Wall</small><b>Earn coins</b></span></button>');
  }
  const taskSection=allTaskCards?'<section class="home-discovery-section"><div class="section-head"><div><h2>🔥 Top Tasks</h2></div><button class="quiet-link" data-action="task-filter" data-category="">View all</button></div><div class="home-discovery-track">'+allTaskCards+'</div></section>':"";
  return taskSection+'<section class="home-discovery-section"><div class="section-head"><div><h2>📊 Top Surveys</h2></div></div><div class="home-discovery-track">'+(surveyCards.join("")||'<div class="home-discovery-empty">Survey wall is available right now.</div>')+'</div></section>';
}

function renderHome(){
  const d=state.data,streak=checkinStreak(),cards=[
    ["spin",featureIcon("spin"),"Spin & Win","A little luck, five times daily",Number(d.today.spin_used||0)>=5?"0 tries left":Math.max(0,5-Number(d.today.spin_used||0))+" tries left",Number(d.today.spin_used||0)>=5?"Already Claimed":"Available"],
    ["scratch",icon("scratch"),"Scratch & Win","Reveal your reward",Number(d.today.scratch_used||0)>=5?"0 cards left":Math.max(0,5-Number(d.today.scratch_used||0))+" cards left",Number(d.today.scratch_used||0)>=5?"Already Claimed":"Available"]
  ];
  const nextPackage=[...d.packages].filter(p=>Number(p.coins_required)>Number(d.wallet.balance)).sort((a,b)=>Number(a.coins_required)-Number(b.coins_required))[0]||null;
  const target=Number(nextPackage?.coins_required||0),remaining=Math.max(0,target-Number(d.wallet.balance||0)),progress=target?Math.min(100,Number(d.wallet.balance||0)/target*100):0;
  return `<div class="greeting"><h1>Hello, ${esc(state.profile?.profile?.display_name||d.user.name||"Leaf User")}</h1></div>
  <section class="hero home-hero-compact"><div class="home-hero-layout"><div class="hero-copy"><div class="home-hero-streak">🔥 ${streak} day streak</div><h2>Daily Rewards &amp; Streaks</h2><p>Check in daily, climb the leaderboard &amp; unlock gift cards.</p><button class="btn btn-light ${d.today.checkin_claimed?"hero-reward-claimed":""}" data-action="open" data-screen="checkin">${d.today.checkin_claimed?"Today's reward claimed ✓":"Claim Daily Reward"}</button><div class="contest-home-badge" data-action="open" data-screen="leaderboard">🏆 Weekly Contest · Win up to 800 Coins</div></div><div class="home-hero-gift" aria-hidden="true"><span class="home-hero-gift-emoji">🎁</span></div></div></section>
  <section class="goal-strip goal-strip-link cursor-pointer" data-tab="wallet" role="button" tabindex="0"><div class="goal-top"><span>YOUR NEXT REWARD</span><b>${remaining?num(remaining)+" coins to go":"Reward goal reached"}</b></div><div class="goal-track"><i style="width:${progress}%"></i></div><small>${target?"Next milestone: ₹"+num(nextPackage.value_inr)+" · "+num(target)+" coins":"All listed rewards are unlocked"}</small></section>
  <div class="section-head"><div><h2>Ways to earn</h2></div></div>
  <div class="earn-grid home-earn-grid">${cards.map(c=>featureCard(...c)).join("")}</div>
  ${renderHomeDiscovery(d)}
  <section class="panel seed-box-card"><div class="seed-box-top"><div><div class="eyebrow">DAILY BONUS</div><h2>Daily Mystery Box</h2><p>Collect 11 leaves from quiz answers to unlock a surprise.</p></div><div class="seed-treasure" aria-hidden="true">🎁</div></div><div class="seed-progress-label"><b>${Number(d.engagement?.seed_count||0)} / 11 Leaves Collected</b><span>${d.engagement?.mystery_claimed?"Opened today":Number(d.engagement?.seed_count||0)>=11?"Ready to open":"Keep answering quizzes"}</span></div><div class="seed-track"><i style="width:${Math.min(100,Number(d.engagement?.seed_count||0)/11*100)}%"></i></div><div class="seed-dots">${Array.from({length:11},(_,i)=>'<i class="'+(i<Number(d.engagement?.seed_count||0)?"filled":"")+'">'+leafIconMarkup("home-leaf-node-icon")+'</i>').join("")}</div><button class="btn" data-action="${d.engagement?.mystery_claimed?"mystery-box":Number(d.engagement?.seed_count||0)>=11?"mystery-box":"quiz"}" ${d.engagement?.mystery_claimed?"disabled":""}>${d.engagement?.mystery_claimed?"Mystery Box opened today":Number(d.engagement?.seed_count||0)>=11?"Unlock Daily Mystery Box →":"Collect all 11 leaves to unlock"}</button><small class="seed-note">Bonus reward: 15–100 gold leaf coins · Once per day</small></section>
  <section class="panel promo-entry home-promo-entry"><div class="eyebrow">BONUS COINS</div><h3>Redeem Promo Code</h3><div class="field"><input id="promo-code-input" maxlength="32" placeholder="Enter your promo code" autocomplete="off" autocapitalize="characters"></div><button type="button" class="btn" data-action="promo-apply">Apply code</button><div id="promo-inline-msg" style="margin-top:10px;font-size:12.5px;font-weight:800;display:none;padding:9px 12px;border-radius:10px"></div></section>
  <div class="section-head home-community-heading"><div><h2>Community bonus</h2></div></div>
  <div class="home-community-list"><div class="home-community-row"><div class="home-community-name"><span class="home-telegram-icon"><svg viewBox="0 0 24 24"><path d="M21.7 3.4 18.5 20c-.24 1.17-.9 1.46-1.82.91l-5.04-3.72-2.43 2.34c-.27.27-.5.5-1.02.5l.36-5.13 9.34-8.44c.41-.36-.09-.56-.63-.2L5.72 13.42.77 11.87c-1.08-.34-1.1-1.08.23-1.6L20.36 2.8c.9-.34 1.68.2 1.34.6Z" fill="currentColor"/></svg></span><strong>Join Telegram</strong></div>${d.user.telegram_joined?'<button class="btn btn-sm" data-action="telegram-join">Join</button>':state.telegramReady?'<button class="btn btn-sm" data-action="telegram-claim">+ 🪙 10 coins</button>':'<button class="btn btn-sm" data-action="telegram-open">+ 🪙 10 coins</button>'}</div></div>`;
}

function renderWallet(){
  const d=state.data,upiAvailable=d.settings?.upi_payouts_enabled===true,method=upiAvailable?(state.walletMethod||"google_play"):"google_play",upi=method==="upi";
  return '<section class="wallet-hero wallet-hero-stacked"><div class="wallet-balance-copy"><div class="eyebrow">AVAILABLE BALANCE</div><div class="wallet-total"><img class="wallet-balance-coin" src="/assets/leaf-coin.webp" alt="" width="38" height="38"><strong>'+num(d.wallet.balance)+'</strong></div><p>Gold Leaf Coins</p></div><div class="wallet-coin-stack" aria-hidden="true"><span class="wallet-stack-coin coin-back"><img src="/assets/leaf-coin.webp" alt=""></span><span class="wallet-stack-coin coin-mid"><img src="/assets/leaf-coin.webp" alt=""></span><span class="wallet-stack-coin coin-front"><img src="/assets/leaf-coin.webp" alt=""></span><i class="wallet-stack-sparkle sparkle-one">✦</i><i class="wallet-stack-sparkle sparkle-two">✧</i><i class="wallet-stack-sparkle sparkle-three">✦</i></div></section>'+
  '<div class="wallet-history-actions"><button type="button" class="wallet-history-action" data-action="wallet-history-open" data-history="withdrawals"><span class="wallet-history-action-icon"><svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6zM15 3v5h4M9 12h7M9 16h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="wallet-history-action-copy"><strong>Withdrawal History</strong><small>Gift card &amp; UPI requests</small></span><span class="wallet-history-arrow">›</span></button><button type="button" class="wallet-history-action" data-action="wallet-history-open" data-history="coins"><span class="wallet-history-action-icon"><img src="/assets/leaf-coin.webp" alt="" width="26" height="26"></span><span class="wallet-history-action-copy"><strong>Coin History</strong><small>Latest 25 transactions</small></span><span class="wallet-history-arrow">›</span></button></div>'+
  '<div class="section-head"><div><div class="eyebrow">REWARDS &amp; PAYOUTS</div><h2>Choose how to redeem</h2><p>One coin balance. Pick your preferred payout method.</p></div></div>'+
  '<div class="payout-switch"><button data-action="wallet-method" data-method="google_play" class="'+(!upi?"active":"")+'">'+featureIcon("google_play")+' Google Play</button>'+(upiAvailable?'<button data-action="wallet-method" data-method="upi" class="'+(upi?"active":"")+'">'+featureIcon("upi")+' UPI transfer</button>':"")+'</div>'+
  '<div class="package-grid">'+d.packages.filter(p=>(p.payment_method||"google_play")===method&&p.active!==false).map(p=>'<article class="package-card gift-package"><div class="gift-banner '+(upi?"upi-banner":"play-banner")+'">'+(upi?featureIcon("upi"):'<span class="play-brand-mark">'+featureIcon("google_play")+'</span>')+'<div><strong>'+(upi?"Instant UPI Transfer":"Google Play Gift Card")+'</strong><small>'+(upi?"Fast, direct payout request":"Redeem with a Google Play code")+'</small></div></div><div class="value">₹'+num(p.value_inr)+'</div><p>Available for request</p><div class="coins-cost"><img class="coin-ledger-icon" src="/assets/leaf-coin.webp" alt="" width="18" height="18"> '+num(p.coins_required)+' coins</div><button class="btn '+(d.wallet.balance<p.coins_required?"btn-line":"")+'" data-action="redeem" data-id="'+esc(p.id)+'" '+(d.wallet.balance<p.coins_required?"disabled":"")+'>'+(d.wallet.balance<p.coins_required?"Not enough coins":upi?"Request UPI payout":"Request gift card")+'</button></article>').join("")+'</div>';
}

let leaderboardCountdownTimer=null;
function formatContestClock(endsAt){
  const ms=Math.max(0,new Date(endsAt).getTime()-Date.now());
  const d=Math.floor(ms/86400000);
  const h=String(Math.floor(ms%86400000/3600000)).padStart(2,"0");
  const m=String(Math.floor(ms%3600000/60000)).padStart(2,"0");
  const s=String(Math.floor(ms%60000/1000)).padStart(2,"0");
  return (d?d+"d ":"")+`${h}:${m}:${s}`;
}
function updateLeaderboardCountdown(){
  const node=document.getElementById("contest-countdown");
  if(!node||!state.leader?.ends_at)return;
  node.textContent=formatContestClock(state.leader.ends_at);
}
function getIstWeekBounds(){
  const now=new Date();
  const istMs=now.getTime()+(5.5*3600000);
  const istDate=new Date(istMs);
  const day=istDate.getUTCDay(); // 0 = Sunday
  const startUtcMs=Date.UTC(istDate.getUTCFullYear(),istDate.getUTCMonth(),istDate.getUTCDate()-day,0,0,0)-(5.5*3600000);
  const endUtcMs=startUtcMs+(7*86400000)-1000; // Saturday 23:59:59 IST
  return {startMs:startUtcMs,endMs:endUtcMs};
}

function isEligibleWeeklyTx(t){
  const amt=Number(t.amount??t.coins??0);
  if(!Number.isFinite(amt)||amt<=0)return false;
  const rawType=String(t.activity_type||t.title||"").toLowerCase().trim();
  const ref=String(t.reference||"").toLowerCase().trim();
  const text=(rawType+" "+ref);
  if(/referral/.test(text))return true;
  if(/contest|prize|achievement|milestone|promo|refund/.test(text))return false;
  if(rawType==="signup_bonus")return false;
  if(rawType==="admin_adjustment"||rawType.includes("admin"))return /referral/.test(text);
  return /(daily_checkin|check-in|checkin|spin|scratch|mystery|referral|telegram|offerwall|task|survey)/.test(text);
}

async function loadLeaderboard(){
  try{
    const fb=await getFb();
    const {startMs,endMs}=getIstWeekBounds();
    const usersSnap=await fb.getDocs(fb.collection(fb.db,"users"));
    const byEmail=new Map();
    usersSnap.docs.forEach(d=>{
      const u=d.data();
      const email=String(u.email||d.id).toLowerCase().trim();
      const prev=byEmail.get(email);
      // Prefer real Firebase Auth UID doc over migrated_ doc if both exist
      if(!prev||(prev.id.startsWith("migrated_")&&!d.id.startsWith("migrated_"))){
        byEmail.set(email,{id:d.id,data:u});
      }
    });

    const scored=[];
    let myWeeklyCoins=0;
    const myEmail=String(state.session?.email||state.data?.user?.email||"").toLowerCase().trim();

    await Promise.all(Array.from(byEmail.values()).map(async ({id,data:u})=>{
      const txSnap=await fb.getDocs(fb.query(fb.collection(fb.db,"users",id,"transactions"),fb.orderBy("created_at","desc"))).catch(()=>({docs:[]}));
      let wkCoins=0;
      txSnap.docs.forEach(td=>{
        const t=td.data();
        const ts=t.created_at?new Date(t.created_at).getTime():0;
        if(ts>=startMs&&ts<=endMs&&isEligibleWeeklyTx(t)){
          wkCoins+=Number(t.amount??t.coins??0);
        }
      });
      const email=String(u.email||id).toLowerCase().trim();
      if(id===state.session?.uid||(myEmail&&email===myEmail))myWeeklyCoins=wkCoins;
      if(wkCoins>=100){
        const frameMap={bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"};
        const tier=computeTier(u.xp||u.lifetime_earned||0);
        scored.push({
          profile_user_id:id,
          display_name:u.name||(u.username?String(u.username).replace(/^@+/, ""):(u.email?u.email.split("@")[0]:"Leaf User")),
          profile_username:u.username||"@leaf_user",
          weekly_coins:wkCoins,
          qualified:wkCoins>=100,
          avatar_id:u.avatar_id||"leaf_striker",
          frame_class:frameMap[u.equipped_frame_id]||tier,
          tier,
          name_style_id:u.name_style_id||"classic_forest",
          creator_badge:!!u.is_verified_creator,
          is_me:id===state.session?.uid||(myEmail&&email===myEmail)
        });
      }
    }));

    scored.sort((a,b)=>b.weekly_coins-a.weekly_coins);
    const rankedAll=scored.map((item,idx)=>({...item,rank:idx+1}));
    const entries=rankedAll.slice(0,10);
    const me=rankedAll.find(x=>x.is_me);
    const myRankNum=me?.rank||0;
    const myQualifiedOutsideTop10=myWeeklyCoins>=100&&myRankNum>10?me:null;
    state.leader={
      ends_at:new Date(endMs).toISOString(),
      total:scored.length,
      entries,
      rank:myRankNum,
      own_weekly_coins:myWeeklyCoins,
      outside_top10_entry:myQualifiedOutsideTop10
    };
    if(state.view==="leaderboard"){
      render();
      updateLeaderboardCountdown();
      if(leaderboardCountdownTimer)clearInterval(leaderboardCountdownTimer);
      leaderboardCountdownTimer=setInterval(updateLeaderboardCountdown,1000);
    }
  }catch(e){}
}

const OPEN_CIRCLE_STYLE={
  gold:"background:radial-gradient(circle at 30% 28%,#fef08a,#eab308 62%,#a16207 100%);color:#fff;border:2px solid #fef9c3;box-shadow:0 6px 16px rgba(234,179,8,.38)",
  silver:"background:radial-gradient(circle at 30% 28%,#f8fafc,#cbd5e1 62%,#64748b 100%);color:#fff;border:2px solid #f1f5f9;box-shadow:0 6px 14px rgba(100,116,139,.3)",
  bronze:"background:radial-gradient(circle at 30% 28%,#fed7aa,#c26d3a 62%,#7c2d12 100%);color:#fff;border:2px solid #ffedd5;box-shadow:0 6px 14px rgba(194,109,58,.3)"
};

function renderLeaderboard(){
  const l=state.leader;
  if(!l)return screenTitle("Weekly Leaderboard","Loading this week's contest…");
  const clock=formatContestClock(l.ends_at);
  const entries=l.entries||[],podiumEntries=[1,2,3].map(r=>entries.find(u=>u.rank===r)||null),listEntries=entries.filter(u=>u.rank>=4);
  const prizeValues={1:800,2:600,3:500};
  const podiumSlot=(u,rank)=>{
    const medal=rank===1?"gold":rank===2?"silver":"bronze",reward=prizeValues[rank],circleSz=rank===1?66:54;
    if(!u){
      const crownOpen=rank===1?'<div class="podium-crown"><svg class="podium-crown-svg" viewBox="0 0 64 48" role="img" aria-label="Champion crown"><defs><linearGradient id="championGoldOpen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b0"/><stop offset=".32" stop-color="#f8d56d"/><stop offset=".68" stop-color="#c78a20"/><stop offset="1" stop-color="#fff0a0"/></linearGradient></defs><path d="M8 13 19 23 31 5l13 18 12-10-5 26H13Z" fill="url(#championGoldOpen)" stroke="#fff0a6" stroke-width="1.6" stroke-linejoin="round"/><path d="M13 33h37l-2 7H15Z" fill="#b87918" stroke="#f9df8c" stroke-width="1.3"/></svg></div>':'';
      return '<div class="podium-slot podium-'+medal+' podium-open"><div class="podium-person">'+crownOpen+'<div class="podium-avatar podium-avatar-'+medal+'" style="width:'+circleSz+'px;height:'+circleSz+'px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;'+OPEN_CIRCLE_STYLE[medal]+'"><span class="podium-open-icon" style="font-size:26px;font-weight:800;line-height:1">＋</span></div><strong>Open Spot</strong><small>Waiting for a player</small><span class="podium-prize">🪙 '+reward+'</span></div><div class="podium-step"><b>#'+rank+'</b><span>Open Spot · '+reward+' coins</span></div></div>';
    }
    const crown=rank===1?'<svg class="podium-crown-svg" viewBox="0 0 64 48" role="img" aria-label="Champion crown"><defs><linearGradient id="championGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b0"/><stop offset=".32" stop-color="#f8d56d"/><stop offset=".68" stop-color="#c78a20"/><stop offset="1" stop-color="#fff0a0"/></linearGradient><filter id="championGlow" x="-40%" y="-50%" width="180%" height="200%"><feGaussianBlur stdDeviation="2.4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><path d="M8 13 19 23 31 5l13 18 12-10-5 26H13Z" fill="url(#championGold)" stroke="#fff0a6" stroke-width="1.6" stroke-linejoin="round" filter="url(#championGlow)"/><path d="M13 33h37l-2 7H15Z" fill="#b87918" stroke="#f9df8c" stroke-width="1.3"/><circle cx="8" cy="12" r="3.2" fill="#fff2a6"/><circle cx="31" cy="5" r="3.4" fill="#fff6c4"/><circle cx="56" cy="12" r="3.2" fill="#fff2a6"/><path d="m20 26 11-16 12 16" fill="none" stroke="#fff8d7" stroke-width="1.5" opacity=".85"/></svg>':'';
    return '<div class="podium-slot podium-'+medal+'"><div class="podium-person"><div class="podium-crown">'+crown+'</div><button type="button" class="podium-avatar podium-avatar-'+medal+'" data-action="open-public-profile" data-user-id="'+esc(u.profile_user_id||"")+'" data-username="'+esc(u.profile_username||"")+'">'+AvatarWithFrame(u,circleSz)+'</button><strong class="name-style-'+esc(u.name_style_id)+'">'+esc(u.display_name)+(u.is_me?' <i>You</i>':'')+'</strong><small>'+esc(u.profile_username)+'</small><b class="podium-coins"><img src="/assets/leaf-coin.webp" width="17" height="17">'+num(u.weekly_coins)+'</b><span class="podium-prize">'+(rank===1?"🏆 ":"")+num(reward)+'</span></div><div class="podium-step"><b>#'+rank+'</b><span>'+(rank===1?"CHAMPION":rank===2?"RUNNER-UP":"THIRD PLACE")+'</span></div></div>';
  };
  const rankPrize=(r,coins)=>Number(coins||0)<100?0:(r===1?800:r===2?600:r===3?500:(r===4||r===5)?300:(r===6||r===7)?200:(r>=8&&r<=10)?100:0);
  const renderRow=u=>{
    const tierTitles={bronze:"The New Leaf",silver:"Sprout Hustler",gold:"Golden Harvester",diamond:"DIAMOND KING",emerald:"The Legend"};
    const rp=rankPrize(u.rank,u.weekly_coins);
    return '<button type="button" class="leaderboard-rank-row" data-action="open-public-profile" data-user-id="'+esc(u.profile_user_id||"")+'" data-username="'+esc(u.profile_username||"")+'"><span class="rank-number">#'+u.rank+'</span>'+AvatarWithFrame(u,42)+'<span class="rank-player"><strong class="name-style-'+esc(u.name_style_id)+'">'+esc(u.display_name)+(u.is_me?' <i>You</i>':'')+'</strong><small>'+esc(u.profile_username)+' · '+(u.creator_badge?'<span class="creator-inline-tag">Verified Creator</span>':esc(tierTitles[u.tier]||tierTitles.bronze))+'</small></span><span class="rank-score"><b><img src="/assets/leaf-coin.webp" width="17" height="17">'+num(u.weekly_coins)+'</b>'+(rp?'<small style="display:block;color:#15803d;font-weight:800">🏆 +'+rp+'</small>':'')+'</span></button>';
  };
  const myRank=Number(l.rank||0),myCoins=Number(l.own_weekly_coins||0);
  const outsideEntry=l.outside_top10_entry||(myCoins>=100&&myRank>10?{
    profile_user_id:state.session?.uid||"",
    display_name:state.profile?.profile?.display_name||state.data?.user?.name||"You",
    profile_username:state.profile?.profile?.username||"@leaf_user",
    weekly_coins:myCoins,
    qualified:true,
    avatar_id:state.profile?.profile?.avatar_id||"leaf_striker",
    frame_class:state.profile?.profile?.current_tier||"bronze",
    tier:state.profile?.profile?.current_tier||"bronze",
    name_style_id:state.profile?.profile?.name_style_id||"classic_forest",
    creator_badge:!!state.profile?.profile?.creator_badge,
    rank:myRank,
    is_me:true
  }:null);
  const outsideCard=outsideEntry?'<section class="panel" style="margin:12px 0;padding:12px 14px;border:1.5px solid var(--theme-primary,#15803d);background:var(--theme-tint,#f0fdf4);border-radius:16px"><div class="eyebrow" style="margin-bottom:6px">YOUR QUALIFIED POSITION (OUTSIDE TOP 10)</div>'+renderRow(outsideEntry)+'</section>':"";
  const footer=myCoins>=100&&myRank>0?'Your current rank: <b>#'+myRank+'</b>':'Your weekly coins: <b>'+num(myCoins)+' / 100</b> to qualify';
  return '<main class="leaderboard-screen">'+screenTitle("Weekly Leaderboard","Climb the ranks. Earn your place.")+
  '<section class="leaderboard-podium-card"><div class="podium-card-top"><span class="podium-live-pill"><i></i> WEEKLY LIVE</span><span class="podium-countdown">Time remaining: <b id="contest-countdown">'+clock+'</b></span><button type="button" class="podium-prizes-link" data-action="contest-prizes">View All Prizes (#1–#10) ↗</button></div><div class="podium-heading"><span>THIS WEEK’S TOP PLAYERS</span><h2>Champions Circle</h2></div><div class="podium-stage">'+podiumSlot(podiumEntries[1],2)+podiumSlot(podiumEntries[0],1)+podiumSlot(podiumEntries[2],3)+'</div></section>'+
  '<section class="leaderboard-standings-card"><div class="leaderboard-list-head"><div><span class="eyebrow">THE CHASE</span><h2>Weekly Standings</h2></div><span>'+num(l.total||0)+' players</span></div><div class="leaderboard-list-sub">Ranks #4–#10 · Updated from qualified weekly scores (100+ coins)</div>'+
  (listEntries.map(renderRow).join("")||'<div class="leaderboard-empty"><span>🌱</span><b>The next spots are waiting</b><small>Earn 100 Gold Leaf Coins this week to qualify and join the standings.</small></div>')+'</section>'+
  outsideCard+
  '<div class="leaderboard-progress-bar"><span><img src="/assets/leaf-coin.webp" width="20" height="20"></span><span>'+footer+'</span><small>'+(myCoins>=100&&myRank>0?"IN THE RACE":"AUTO-ENTRY AT 100")+'</small></div></main>';
}

function renderRefer(){
  const d=state.data,code=String(d.user.referral_code||"").toUpperCase();
  const baseApk=String(d.settings?.referral_landing_url||"https://leaf-earn-1.web.app/download").trim();
  const sep=baseApk.includes("?")?"&":"?";
  const url=baseApk+sep+"ref="+encodeURIComponent(code);
  const qualified=d.referrals.filter(x=>x.status==="rewarded"||Number(x.checkin_days||0)>=3).length;
  const rewarded=d.referrals.filter(x=>x.status==="rewarded").length;
  const pending=Math.max(0,d.referrals.length-rewarded);
  const milestones=[[3,100],[10,400],[25,1000],[50,2000]],next=milestones.find(([goal])=>qualified<goal)||milestones[3],target=next[0],left=Math.max(0,target-qualified);
  const waText="Join me on Leaf Earn and claim 50 bonus coins on signup! I earn 200 coins after your 3 daily check-ins. Join here: "+url;
  return `${screenTitle("Refer & earn","")}
  <section class="ref-hero ref-hero-compact">
    <div class="ref-coin-glow"><img src="/assets/leaf-coin-gold.webp" alt="Gold Leaf Coin"></div>
    <h2>Invite Friends, Earn 200 Coins</h2>
    <div class="ref-split-rewards"><div><small>YOU GET</small><strong><img src="/assets/leaf-coin.webp" alt=""> 200 Coins</strong><em>After friend's 3 daily check-ins</em></div><div><small>FRIEND GETS</small><strong><img src="/assets/leaf-coin.webp" alt=""> 50 Coins</strong><em>Instant on signup</em></div></div>
    <div class="ref-code-label">YOUR INVITE CODE</div>
    <div class="ref-code-row"><strong>${esc(code)}</strong><button class="ref-code-copy" data-action="copy-code">Copy</button></div>
    <div class="ref-actions ref-actions-compact"><a class="ref-whatsapp-btn" href="https://wa.me/?text=${encodeURIComponent(waText)}" target="_blank" rel="noopener noreferrer">Share on WhatsApp</a><button class="ref-more-btn ref-copy-link-btn" data-action="copy-link"><span>↗</span><small>Copy Link</small></button></div>
  </section>
  <div class="ref-stats"><div class="stat-card"><small>Invites Sent</small><strong>${d.referrals.length}</strong></div><div class="stat-card"><small>Qualified</small><strong>${qualified}</strong></div><div class="stat-card"><small>Rewards Credited</small><strong>${rewarded}</strong></div></div>
  <section class="panel ref-milestone-card"><div class="ref-milestone-head"><div><div class="eyebrow">INVITE MILESTONES</div><h3>Bonus rewards</h3></div><b>${qualified} qualified</b></div>
    <div class="ref-stepper">${milestones.map(([goal,reward])=>'<div class="ref-node '+(qualified>=goal?'reached':'')+'"><span>'+(qualified>=goal?'✓':goal)+'</span><b>'+goal+' Friends</b><small>+'+num(reward)+'</small></div>').join("")}</div>
    <div class="ref-progress-track"><i style="width:'+Math.min(100,qualified/target*100)+'%"></i></div><div class="ref-progress-caption">${qualified} / ${target} qualified friends · ${left} to go</div>
  </section>
  <section class="panel ref-how-strip"><div class="eyebrow">HOW IT WORKS</div><div class="ref-how-grid"><div><span>↗</span><b>1. Share Link</b></div><div><span>＋</span><b>2. Friend Joins</b></div><div><span>✓</span><b>3. 3 Check-ins = 200 Coins</b></div></div></section>
  <div class="section-head ref-activity-heading"><div><h2>Your invite activity</h2><p>${pending} pending · ${rewarded} rewarded</p></div></div>
  <div class="panel ref-history">${d.referrals.length?d.referrals.map(r=>{const done=r.status==="rewarded";return '<div class="activity-row"><div><strong>'+esc(r.referred_username||"New member")+'</strong><small style="display:block">'+date(r.created_at)+' · '+Math.min(3,Number(r.checkin_days||0))+'/3 days</small></div><span class="ref-status-pill '+(done?"rewarded":"pending")+'">'+(done?"Rewarded":"Pending")+'</span></div>'}).join(""):'<div class="empty">Your first invite starts here. Share your code to see activity.</div>'}</div>`;
}

function renderProfile(){
  const g=state.profile,pg=g&&g.profile,stats=g&&g.stats||{},defs=g&&g.badge_definitions||[],badgeRows=g&&g.badges||[];
  if(!pg)return '<div class="profile-page-heading"><h1>Your Leaf Profile</h1></div><div class="panel"><div class="loading">Loading profile…</div></div>';
  const tier=pg.current_tier||"bronze",frame=({bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"})[pg.equipped_frame_id]||tier;
  const badgeMap=new Map(badgeRows.map(x=>[x.badge_family_id,x]));
  const unlockedCount=badgeRows.filter(x=>Number(x.current_tier)>0).length;
  const featuredHtml="";
  const badgeCards=defs.map(def=>{const b=badgeMap.get(def.id)||{current_tier:0,progress_value:0};const tierNo=Number(b.current_tier||0),goal=def.thresholds[Math.min(tierNo,2)],pct=tierNo>=3?100:Math.max(0,Math.min(100,Number(b.progress_value||0)/Number(goal||1)*100)),title=tierNo?def.titles[tierNo-1]:"Locked";return '<article class="xp-badge-card tier-'+tierNo+'">'+badgeSprite(def.id,tierNo,tierNo===0)+'<div class="xp-badge-copy"><b>'+esc(def.name)+'</b><span>'+esc(title)+'</span><small>'+num(b.progress_value||0)+' / '+num(goal||def.thresholds[2])+'</small><div class="xp-progress"><i style="width:'+pct+'%"></i></div></div></article>'}).join("");
  const secretDefs=["first_sprout","early_pioneer","all_rounder","emerald_legend","profile_stylist","curious_explorer","perfect_week","comeback_leaf","hidden_treasure","idea_innovator","bug_hunter"];
  const secretCards=secretDefs.map(id=>{const b=badgeMap.get("secret_"+id),open=!!b&&Number(b.current_tier)>0;return '<article class="xp-secret-card '+(open?"unlocked":"")+'">'+secretBadgeSprite(id,open)+'<b>'+(open?prettyBadgeName(id):"???")+'</b><small>'+(open?"Secret badge unlocked":"Secret badge · Keep exploring")+'</small></article>'}).join("");
  const banner=pg.profile_banner_id||"soft_mint_wave",nameStyle=pg.name_style_id||"classic_forest",streak=Number(stats.current_streak||0);
  const creatorPill=pg.creator_badge?'<span class="xp-creator-unlocked-pill">✓ Verified Creator · All Tiers Unlocked</span>':'';
  return '<div class="profile-page-heading"><h1>Your Leaf Profile</h1><div class="profile-heading-actions"><button type="button" class="profile-round-action" data-action="open-public-profile" data-user-id="'+esc(pg.user_id||"")+'" data-username="'+esc(pg.username||"")+'" title="View Public Profile">👁️</button><button type="button" class="profile-round-action" data-action="profile-search-toggle" title="Find your Leaf Circle">🔍</button><button type="button" class="profile-round-action" data-action="open" data-screen="settings" title="Settings">⚙️</button></div></div>'+
  (state.userSearchOpen?'<section class="panel social-search-panel profile-search-panel"><div class="eyebrow">FIND YOUR LEAF CIRCLE</div><div class="profile-search-input-row"><input id="user-search-input" type="search" placeholder="Search users by name or @username..." value="'+esc(state.userSearchQuery)+'"><button type="button" class="profile-search-close" data-action="profile-search-close">×</button></div><div id="user-search-results"><small class="xp-hint">Type at least 2 characters to search public profiles.</small></div></section>':"")+
  '<section class="xp-instagram-profile profile-card-theme-'+esc(pg.equipped_theme_id||"classic_white_lime")+'"><div class="xp-profile-cover banner-'+esc(banner)+'">'+profileBannerLayer(banner)+'</div><div class="xp-profile-main"><div class="xp-profile-avatar-stage">'+AvatarWithFrame({avatar_id:pg.avatar_id,frame_class:frame,current_tier:tier},84)+'</div><h2 class="xp-profile-display-name name-style-'+esc(nameStyle)+'">'+esc(pg.display_name)+'</h2><div class="xp-profile-handle">@'+esc(String(pg.username||"").replace(/^@/,""))+'</div>'+creatorPill+featuredHtml+(pg.bio?'<p class="xp-profile-bio">'+esc(pg.bio)+'</p>':'')+'<small class="xp-profile-streak">🔥 '+num(streak)+' day streak · Member since '+date(state.profile?.account?.created_at)+'</small></div></section>'+
  '<div class="xp-instagram-metrics"><div><b>'+num(stats.lifetime_xp)+'</b><small>Leaf XP</small></div><div><b>'+num(unlockedCount)+'</b><small>Badges</small></div><div><b>'+num(pg.followers||0)+'</b><small>Followers</small></div><div><b>'+num(pg.following||0)+'</b><small>Following</small></div></div>'+
  '<div class="xp-profile-primary-actions" style="display:block"><button class="btn xp-edit-profile-btn" data-action="edit-profile" style="width:100%">Edit Profile</button></div>'+
  '<section class="panel xp-achievements xp-profile-badges"><div class="xp-badge-tabs"><button type="button" class="'+(state.profileBadgeTab!=="secret"?"active":"")+'" data-action="profile-badges-tab" data-badge-tab="achievements">Achievements</button><button type="button" class="'+(state.profileBadgeTab==="secret"?"active":"")+'" data-action="profile-badges-tab" data-badge-tab="secret">Secret Badges</button></div><div class="xp-badge-grid '+(state.profileBadgeTab==="secret"?'hidden':'')+'">'+badgeCards+'</div><div class="xp-secret-grid '+(state.profileBadgeTab==="secret"?'':'hidden')+'">'+secretCards+'</div></section>';
}

/* Exact Hatchable Public Profile Page (Shows for Both Own & Other Users) */
function renderPublicProfile(){
  const m=state.publicProfile||{};
  const tierNames={bronze:"THE NEW LEAF",silver:"SPROUT HUSTLER",gold:"GOLDEN HARVESTER",diamond:"DIAMOND KING",emerald:"THE LEGEND"};
  const tier=m.current_tier||"bronze",banner=m.profile_banner_id||"soft_mint_wave",nameStyle=m.name_style_id||"classic_forest",streak=Number(m.current_streak||0);
  const featured=(m.featured_badges||[]).slice(0,3).map(b=>{
    const id=String(b.id||"").replace(/^secret_/,"");
    return '<article class="public-badge-card">'+badgeSprite(id,Number(b.tier)||1,false)+'<b>'+esc(prettyBadgeName(id))+'</b></article>';
  }).join("");
  const actions=m.is_own
    ? '<button class="btn" data-action="edit-own-public-profile">Edit Profile</button><button class="btn btn-line" data-action="open" data-screen="settings">Settings</button>'
    : '<button class="btn '+(m.is_following?"btn-line":"")+'" data-action="social-follow" data-user-id="'+esc(m.user_id)+'" style="width:100%;grid-column:1/-1">'+(m.is_following?"Following ✓":"Follow")+'</button>';
  return '<main class="public-profile-page"><button class="btn btn-line public-profile-back" data-action="back-public-profile">← Back</button><section class="public-profile-card profile-card-theme-'+esc(m.equipped_theme_id||"classic_white_lime")+'"><div class="public-profile-banner banner-'+esc(banner)+'">'+profileBannerLayer(banner)+'</div><div class="public-profile-content"><div class="public-avatar-stage">'+AvatarWithFrame(m,84)+'</div><h1 class="name-style-'+esc(nameStyle)+'">'+esc(m.display_name||"Leaf User")+'</h1><div class="public-profile-handle">'+esc(m.username||"")+' '+(m.creator_badge?'<span class="creator-badge-pill">'+creatorBadgeImage()+'Verified Creator</span>':'')+'</div>'+(m.creator_badge?'':'<span class="public-profile-tier tier-'+esc(tier)+'">'+esc(({bronze:"BRONZE",silver:"SILVER",gold:"GOLD",diamond:"DIAMOND",emerald:"EMERALD"})[tier]||tier.toUpperCase())+' · '+esc(tierNames[tier]||"THE NEW LEAF")+'</span>')+(m.bio?'<p class="public-profile-bio">'+esc(m.bio)+'</p>':'')+'<small class="public-profile-streak">🔥 '+num(streak)+' day streak · Member for '+num(m.account_age_days||1)+' days</small>'+(m.weekly_rank?'<span class="xp-weekly-rank-pill">🏆 Rank #'+num(m.weekly_rank)+'</span>':'')+'<div class="public-profile-actions '+(m.is_own?"own-actions":"")+'" style="'+(m.is_own?'':'display:block;width:100%')+'">'+actions+'</div></div></section><div class="public-profile-stats"><div><small>Leaf XP</small><b>'+num(m.lifetime_xp||0)+'</b></div><div><small>Badges</small><b>'+num(m.badges_unlocked||0)+'</b></div><div><small>Followers</small><b>'+num(m.followers||0)+'</b></div><div><small>Following</small><b>'+num(m.following||0)+'</b></div></div>'+(featured?'<section class="public-featured-badges"><div class="public-featured-head"><div class="eyebrow">PROFILE SHOWCASE</div><h2>Featured Badges</h2></div><div class="public-badge-grid">'+featured+'</div></section>':'')+'</main>';
}

function renderSettings(){
  const g=state.profile,pg=g&&g.profile,account=g&&g.account;
  if(!pg)return '<div class="profile-page-heading"><h1>Settings</h1></div>';
  const p=pg.privacy_settings||{},n=pg.notification_settings||{};
  const toggle=(group,key,label,value,ico)=>'<label class="xp-clean-setting-row"><span class="xp-setting-icon">'+ico+'</span><span class="xp-setting-label">'+label+'</span><span class="xp-switch"><input type="checkbox" data-setting-group="'+group+'" data-setting-key="'+key+'" '+(value?'checked':'')+'><i></i></span></label>';
  const link=(label,ico,action,screen)=>'<button class="xp-clean-setting-row xp-clean-link" data-action="'+action+'" '+(screen?'data-screen="'+screen+'"':'')+'><span class="xp-setting-icon">'+ico+'</span><span class="xp-setting-label">'+label+'</span><span class="xp-setting-chevron">›</span></button>';
  return '<div class="profile-page-heading"><h1>Settings</h1></div>'+
  '<section class="xp-settings-summary"><div class="xp-settings-avatar">'+AvatarWithFrame({avatar_id:pg.avatar_id,frame_class:({bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"})[pg.equipped_frame_id]||pg.current_tier||"bronze"},48)+'</div><div class="xp-settings-identity"><b>'+esc(pg.display_name)+'</b><span>'+esc(account?.email||"")+'</span><small>Member since '+date(account?.created_at)+'</small></div><button class="xp-settings-edit" data-action="edit-profile">✎</button></section>'+
  '<section class="xp-settings-group"><h3>Privacy &amp; Visibility</h3>'+toggle("privacy","is_public","Public profile",p.is_public!==false,"🌐")+toggle("privacy","show_on_leaderboard","Show display name on leaderboard",p.show_on_leaderboard!==false,"🏆")+toggle("privacy","show_featured_badges","Show featured badges",p.show_featured_badges!==false,"🏅")+'</section>'+
  '<section class="xp-settings-group"><h3>Notifications</h3>'+toggle("notification","checkin","Daily check-in",n.checkin!==false,"📅")+toggle("notification","achievements","Achievements",n.achievements!==false,"🏅")+toggle("notification","contest","Weekly contest",n.contest!==false,"🏆")+toggle("notification","referrals","Referrals",n.referrals!==false,"🌱")+toggle("notification","redemptions","Redemptions",n.redemptions!==false,"🎁")+toggle("notification","security","Security alerts",n.security!==false,"🔒")+toggle("notification","messages","Announcements & messages",n.messages!==false,"💬")+'</section>'+
  '<div style="margin:14px 0"><button type="button" class="btn" data-action="save-settings-btn" style="width:100%">Save Settings</button></div>'+
  '<section class="xp-settings-group"><h3>Support &amp; Legal</h3>'+link("Terms & Conditions","📄","open","terms")+link("Privacy Policy","🔒","open","privacy")+link("Help & Support","💬","open","support")+link("About Leaf Earn","ℹ️","open","about")+link("Report a Bug","🐞","open","report")+link("Suggest an Idea","💡","open","suggest")+'</section>'+
  '<section class="xp-settings-account-actions"><button data-action="signout">Sign out on this device</button><button data-action="delete-account">Request account deletion</button></section>';
}

function renderBugReportScreen(){
  return screenTitle("Report a Bug","Tell the Leaf Earn team what happened.")+'<section class="panel report-problem-card"><form id="bug-report-form"><div class="field"><label>Subject</label><input name="subject" maxlength="120" required placeholder="Briefly describe the problem"></div><div class="field"><label>Describe the issue</label><textarea name="description" rows="5" maxlength="3000" required placeholder="What happened?"></textarea></div><button class="btn" type="submit">Submit Report</button></form></section>';
}
function renderSuggestionScreen(){
  return screenTitle("Suggest an Idea","Share an improvement you would like to see in Leaf Earn.")+'<section class="panel"><form id="suggestion-form"><div class="field"><label>Suggestion title</label><input name="title" maxlength="120" required placeholder="A short title for your idea"></div><div class="field"><label>Describe your idea</label><textarea name="description" rows="5" maxlength="3000" required placeholder="Tell us what you would improve…"></textarea></div><button class="btn" type="submit">Send Suggestion</button></form></section>';
}
function renderLegal(screen){
  const titles={privacy:"Privacy Policy",terms:"Terms & Conditions",about:"About Leaf Earn",support:"Help & Support"};
  const page=screen==="support"?"help":screen;
  const view=screenTitle(titles[screen]||"Information")+'<article class="legal-inapp" id="legal-document"><div class="empty">Loading document…</div></article><button class="btn btn-line" style="width:100%;margin-top:12px" data-action="back">Back</button>';
  fetch("/"+page+".html").then(r=>r.text()).then(html=>{const doc=new DOMParser().parseFromString(html,"text/html").querySelector(".legal"),target=document.getElementById("legal-document");if(doc&&target)target.innerHTML=doc.innerHTML}).catch(()=>{});
  return view;
}

function renderCheckin(){
  const d=state.data,streak=checkinStreak(),claimed=!!d.today.checkin_claimed,rewards=Array.isArray(d.settings?.checkin_rewards)?d.settings.checkin_rewards:CHECKIN_REWARDS;
  // streak=10 & not claimed today -> (10-1)%7 = 2 -> Days 1..3 (idx 0,1,2) claimed, Day 4 (idx 3) ready to CLAIM!
  const activeIndex=streak>0?((streak-1)%7+(claimed?0:1))%7:0;
  const dayCard=(v,i)=>{const done=claimed?i<=activeIndex:i<activeIndex,active=!claimed&&i===activeIndex;return `<article class="checkin-reward-card ${done?"is-claimed":active?"is-active":"is-locked"} ${i===6?"is-jackpot":""}"><span class="checkin-day-label">DAY ${i+1}</span>${done?'<span class="checkin-state-icon">✓</span>':active?'<span class="checkin-claim-pill">CLAIM</span>':'<span class="checkin-lock">🔒</span>'}<strong class="checkin-reward-value">${num(v)} <small>coins</small></strong>${i===6?'<span class="checkin-jackpot-art">🎁</span>':""}</article>`};
  return `${screenTitle("Daily Check-in","Build your streak. Collect your Gold Leaf Coins.")}<section class="checkin-hero"><div class="checkin-hero-copy"><span class="checkin-streak-pill">🔥 ${streak} Day Streak</span><h2>${claimed?"Streak secured!":"Your next reward awaits"}</h2><p>${claimed?'Next reward in <span id="checkin-countdown">00:00:00</span>':"Show up today and keep your streak growing."}</p></div><div class="checkin-hero-art"><img src="/assets/leaf-coin-gold.webp" alt="" width="86" height="86"></div></section><section class="checkin-rewards-section"><div class="checkin-section-heading"><div><span class="eyebrow">YOUR REWARD PATH</span><h2>7-Day Streak Rewards</h2></div><span class="checkin-cycle-tag">DAY ${activeIndex+1} OF 7</span></div><div class="checkin-reward-grid">${rewards.slice(0,7).map((v,i)=>dayCard(v,i)).join("")}</div><p class="checkin-rule-note">Rewards repeat every seven consecutive days. Missed days restart your streak.</p><button class="btn checkin-claim-cta" data-action="claim-daily" ${claimed?"disabled":""}>${claimed?"✓ Claimed • Come back tomorrow":"Check In Now!"}</button><button type="button" class="checkin-history-pill" data-action="checkin-history-open"><span class="checkin-history-icon">↻</span> Check-in History <span class="checkin-history-arrow">›</span></button></section>`;
}

function renderSpin(){
  const d=state.data,used=Math.min(5,Math.max(0,Number(d.today.spin_used)||0)),left=5-used;
  const wheelCfg=Array.isArray(d.settings?.spin_rewards)&&d.settings.spin_rewards.length===6?d.settings.spin_rewards.map(x=>Number(x.coins||1)):[1,5,10,15,20,30];const wheelValues=wheelCfg,colors=["var(--theme-primary)","#FFFFFF","var(--theme-primary)","#FFFFFF","var(--theme-primary)","#FFFFFF"];
  return `${screenTitle("Spin & Win")}<div class="spin-stage"><div class="spin-attempts spin-daily"><span>${left} Spins Left Today</span><b class="spin-slot-row">${Array.from({length:5},(_,i)=>'<i class="spin-slot '+(i<left?'filled':'hollow')+'"></i>').join('')}</b></div><div class="wheel-wrap"><div class="wheel-pointer"></div><div class="wheel" id="spin-wheel" style="background:none;border:0;box-shadow:none;transform:rotate(${Number(state.currentRotation)||0}deg)"><svg class="leaf-wheel-svg" viewBox="0 0 260 260" width="260" height="260">${wheelValues.map((v,i)=>{const angle=60,start=-90+i*angle,a=start*Math.PI/180,b=(start+angle)*Math.PI/180,x1=130+130*Math.cos(a),y1=130+130*Math.sin(a),x2=130+130*Math.cos(b),y2=130+130*Math.sin(b),mid=(start+angle/2)*Math.PI/180,iconX=130+59*Math.cos(mid),iconY=130+59*Math.sin(mid),tx=130+91*Math.cos(mid),ty=130+91*Math.sin(mid);let labelRotation=mid*180/Math.PI;if(labelRotation>90||labelRotation<-90)labelRotation+=180;return '<path d="M130 130 L'+x1+' '+y1+' A130 130 0 0 1 '+x2+' '+y2+' Z" fill="'+colors[i]+'" stroke="#FFFFFF" stroke-width="2.5"/><image href="/assets/leaf-coin-gold.webp" x="'+(iconX-9)+'" y="'+(iconY-9)+'" width="18" height="18"/><text x="'+tx+'" y="'+ty+'" transform="rotate('+labelRotation+' '+tx+' '+ty+')" text-anchor="middle" dominant-baseline="middle" font-size="15" font-weight="900" fill="'+(i%2===0?'#FFFFFF':'var(--theme-dark)')+'">'+v+'</text>';}).join("")}</svg></div><button type="button" class="wheel-center-badge" data-action="spin" ${used>=5||state.spinInProgress?"disabled":""}><span>SPIN</span></button></div><button class="btn spin-now" data-action="spin" ${used>=5||state.spinInProgress?"disabled":""}>${used>=5?"Daily Spins Complete":"Spin Now ("+left+" Left)"}</button></div>`;
}

function renderScratch(){
  const used=Math.min(5,Math.max(0,Number(state.data.today.scratch_used)||0)),left=5-used;
  return `${screenTitle("Scratch & Win")}<div class="scratch-stage"><div class="spin-attempts spin-daily scratch-daily"><span>${left} Cards Left Today</span><b class="spin-slot-row">${Array.from({length:5},(_,i)=>'<i class="spin-slot '+(i<left?'filled':'hollow')+'"></i>').join('')}</b></div><div class="scratch-card scratch-premium" id="scratch-card"><div class="scratch-card-back"><div class="scratch-emblem"><img src="/assets/leaf-coin-gold.webp" alt="Gold Leaf Coin"></div><div id="scratch-result"><strong>YOUR REWARD</strong><p>Gold Leaf Coins</p></div><div class="scratch-prompt">✨ Scratch Here to Reveal</div></div><canvas id="scratch-canvas" class="scratch-canvas"></canvas></div><button class="btn spin-now scratch-reveal-button" data-action="scratch" ${used>=5?"disabled":""}>${used>=5?"All Cards Used Today":"Reveal Card ("+left+" Left)"}</button></div>`;
}

function renderQuiz(){
  const q=state.data.quizzes[0],seedCount=Number(state.data.engagement?.seed_count||0);
  const giftBoxIcon='<span class="seed-tracker-gift" aria-hidden="true"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h18v12H3zM2 5h20v4H2zM12 5v16"/><path d="M12 5H7.5a2.5 2.5 0 1 1 2.5-2.5C10 4 12 5 12 5Zm0 0h4.5A2.5 2.5 0 1 0 14 2.5C14 4 12 5 12 5Z"/></svg></span>';
  const progress='<div class="seed-tracker-card"><div class="seed-progress-label"><b>'+seedCount+' / 11 Leaves Collected</b><span>Daily Mystery Box</span></div><div class="seed-progress-row"><div class="seed-progress-track"><i style="width:'+Math.min(100,seedCount/11*100)+'%"></i></div>'+giftBoxIcon+'</div><small class="seed-tracker-caption">Collect all 11 leaves to unlock your surprise</small></div>';
  if(seedCount>=11&&!q)return screenTitle("Easy Math Quiz","Your eleven daily leaves are collected.")+'<div class="panel quiz-seed-success"><div class="quiz-sprout">'+leafIconMarkup("quiz-seed-image")+'</div><h2>Eleven leaves collected!</h2><p>Your Daily Mystery Box is unlocked.</p>'+progress+'<button class="btn" data-action="open" data-screen="home">Go to Daily Mystery Box</button></div>';
  if(q?.attempted&&q.is_correct)return screenTitle("Quiz & trivia","Correct answer — now claim your leaf.")+'<section class="quiz-seed-claim-screen"><div class="quiz-seed-hero"><div class="quiz-correct-pill">✓ CORRECT ANSWER</div><div class="quiz-seed-emblem">'+leafIconMarkup("quiz-seed-image")+'</div><h2>Correct! Claim +1 Leaf</h2></div>'+progress+'<button class="btn quiz-seed-ad-cta" data-action="seed-claim" data-question="'+q.id+'"><span class="quiz-ad-play">▶</span>Claim +1 Leaf</button></section>';
  const options=Array.isArray(q?.options)?q.options:[];
  return screenTitle("Easy Math Quiz","Solve one question at a time. A correct answer unlocks one leaf claim.")+'<div class="panel"><div class="attempt-head"><span class="tag">QUESTION '+(q?.sequence||1)+'</span><b>'+seedCount+' / 11 leaves</b></div>'+progress+'<h2 class="math-question">'+esc(q?.question||"")+'</h2><div class="math-options">'+options.map((o,i)=>'<button class="btn btn-line" data-action="quiz-answer" data-question="'+(q?.id||0)+'" data-index="'+i+'">'+String.fromCharCode(65+i)+'. '+esc(o)+'</button>').join("")+'</div><small>One correct answer unlocks one leaf claim after a verified rewarded ad. No direct quiz coin reward.</small></div>';
}

function renderTasks(category=""){
  const tasks=(state.data.tasks||[]).filter(t=>!category||t.category===category);
  const cats=["All","YouTube / Video Watch","Other Video Platform","App Offers","Website / Signup","Survey Wall"];
  return `${screenTitle(category||"Task marketplace","Explore available partner tasks.")}<div class="tabs">${cats.map(c=>`<button data-action="task-filter" data-category="${c==="All"?"":c}" class="${(category||"")===(c==="All"?"":c)?"active":""}">${c}</button>`).join("")}</div><div class="panel">${tasks.length?tasks.map(t=>{
    const video=/video/i.test(String(t.category||""));
    const thumb=t.thumbnail_url?`<img src="${esc(t.thumbnail_url)}" alt="" style="width:${video?"90px":"64px"};height:${video?"60px":"64px"};aspect-ratio:${video?"3/2":"1/1"};object-fit:cover;border-radius:10px;flex-shrink:0;border:1px solid var(--border)">`:"";
    return `<div class="activity-row" style="align-items:center;gap:12px">${thumb}<div style="flex:1;min-width:0"><strong>${esc(t.title)}</strong><p style="margin:4px 0;color:var(--muted);font-size:11px">${esc(t.description||"")}</p><small>${t.partner_name?esc(t.partner_name)+" · ":""}✦ ${num(t.reward_coins)} coins</small></div><button class="btn btn-sm" data-action="task-open" data-id="${esc(t.id)}">Open</button></div>`;
  }).join(""):'<div class="empty">No tasks available in this category right now.</div>'}</div>`;
}

/* Exact Hatchable Notifications Screen (Mark All Read + All / Rewards / Contests Filters + Icon Badges) */
function renderNotifications(){
  const ns=state.data.notifications||[],filter=state.notificationFilter||"all";
  const category=n=>{const t=(String(n.title||"")+" "+String(n.body||"")).toLowerCase();if(/contest|weekly|champion|leaderboard|rank|position/.test(t))return "contests";if(/reward|coin|promo|survey|gift|redemption|referral|seed|leaf|bonus|credit|payout|upi|withdrawal/.test(t))return "rewards";return "all"};
  const filtered=filter==="all"?ns:ns.filter(n=>category(n)===filter);
  const notifIcon=n=>{
    const t=(String(n.title||"")+" "+String(n.body||"")).toLowerCase();
    const chosen=String(n.icon||"").toLowerCase();
    const svg=b=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+b+'</svg>';
    if(chosen==="coin")return ['<img src="/assets/leaf-coin-gold.webp" alt="" width="26" height="26" style="display:block;width:26px;height:26px;object-fit:contain">',"coin"];
    if(chosen==="gift")return [svg('<path d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8M3 7h18v5H3zM12 7v14"/>'),"promo"];
    if(chosen==="trophy")return [svg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/>'),"announcement"];
    if(chosen==="bell")return [svg('<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>'),"system"];
    if(chosen==="announcement"||String(n.id||"").startsWith("ann_")||n.type==="announcement"||/announcement|surveys are live|survey are live|notice/.test(t))return [svg('<path d="m3 11 18-5v12L3 13v-2Z"/><path d="M11 15 13 21h3l-2-7M5 14l1 5h3l-1-5"/>'),"announcement"];
    if(/withdraw|redemption|gift.?card|payout|upi|rejected|approved|processing/.test(t))return [svg('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h4"/>'),"redemption"];
    if(/promo|coupon|gift|mystery box|bonus/.test(t))return [svg('<path d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8M3 7h18v5H3zM12 7v14"/>'),"promo"];
    if(/coin|reward|credit|survey/.test(t))return ['<img src="/assets/leaf-coin-gold.webp" alt="" width="26" height="26" style="display:block;width:26px;height:26px;object-fit:contain">',"coin"];
    return [svg('<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>'),"system"];
  };
  const body=n=>esc(n.body||"").replace(/([+]?\d[\d,]*\s*(?:gold\s+leaf\s+coins?|coins?)|₹\d[\d,]*)/gi,'<strong class="notification-coin-highlight">$1</strong>');
  const filters=[["all","All"],["rewards","Rewards"],["contests","Contests"]];
  return `${screenTitle("Notifications","Stay up to date with your Leaf Earn activity.")}<div class="notification-toolbar"><button type="button" class="notification-read-all" data-action="read-all">✓ Mark all as read</button></div><nav class="notification-filters" aria-label="Notification categories">${filters.map(([id,label])=>'<button type="button" class="notification-filter '+(filter===id?'active':'')+'" data-action="notification-filter" data-filter="'+id+'">'+label+'</button>').join("")}</nav><section class="notification-list">${filtered.length?filtered.map(n=>{const [glyph,kind]=notifIcon(n);return `<button type="button" class="notification-card ${n.is_read?"is-read":"is-unread"}" data-action="notif-tap" data-id="${esc(n.id)}" data-screen="${esc(n.screen||"home")}" data-code="${esc(n.code||"")}"><span class="notification-icon-badge ${kind}">${glyph}</span><span class="notification-card-copy"><strong>${esc(n.title)}</strong><small class="notification-body">${body(n)}</small><small class="notification-time">${time(n.created_at)}</small></span>${n.is_read?"":'<i class="notification-unread-dot" aria-label="Unread"></i>'}</button>`}).join(""):'<div class="notification-empty">🔔<b>All caught up</b>You don’t have any notifications yet.</div>'}</section>`;
}

/* Exact Hatchable Withdrawal History Page */
function renderWalletHistoryPage(kind){
  const d=state.data||{};
  if(kind==="coins"){
    const latest=(d.transactions||[]).slice(0,25);
    return '<section class="wallet-history-fullpage"><header class="wallet-history-page-header"><button type="button" class="wallet-history-back" data-action="wallet-history-back">←</button><h1>Coin History</h1></header><div class="wallet-history-page-content"><div class="lifetime-earned-summary"><span class="lifetime-earned-label">LIFETIME EARNED COINS</span><strong><img src="/assets/leaf-coin.webp" width="24" height="24">'+num(d.wallet?.lifetime_earned||0)+'</strong></div><div class="wallet-coin-history">'+activityList(latest)+'</div></div></section>';
  }
  const filter=state.walletHistoryFilter||"all",all=(d.redemptions||[]).slice().sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
  const pending=["pending","under_review","approved","processing"],filtered=all.filter(r=>filter==="all"||(filter==="success"?r.status==="completed":filter==="pending"?pending.includes(r.status):r.status==="rejected"));
  const labels={pending:"Pending review",under_review:"Under review",approved:"Approved",processing:"Processing",completed:"Fulfilled",rejected:"Rejected"};
  const rows=filtered.map(r=>{const upi=r.payment_method==="upi",status=r.status||"pending",k=status==="completed"?"success":status==="rejected"?"rejected":"pending";return '<article class="redemption-user-card wallet-history-redemption"><div class="redemption-user-head"><div><strong>'+(upi?"UPI payout":"Google Play Gift Card")+' · ₹'+num(r.gift_value_inr)+'</strong><small>'+esc(time(r.created_at))+' · Request ID '+esc(String(r.id).slice(0,12))+'</small></div><span class="tag '+k+'">'+esc(labels[status]||status.replaceAll("_"," "))+'</span></div><div class="redemption-user-coins"><img class="coin-ledger-icon" src="/assets/leaf-coin.webp" width="18" height="18"> '+num(r.coin_cost)+' coins · '+(status==="rejected"?"refunded":"deducted / held")+'</div>'+(r.gift_card_code?'<div class="issued-code"><small>Your Google Play gift-card code</small><b>'+esc(r.gift_card_code)+'</b></div>':"")+(upi&&r.upi_id?'<p class="redemption-note">UPI ID: '+esc(r.upi_id)+'</p>':"")+(r.admin_note?'<p class="redemption-note">Admin note: '+esc(r.admin_note)+'</p>':"")+(r.fulfillment_reference?'<p class="redemption-note">Payment reference: '+esc(r.fulfillment_reference)+'</p>':"")+(r.refunded_at?'<div class="refund-label">✓ Exact coin amount refunded to your wallet · '+esc(time(r.refunded_at))+'</div>':status==="rejected"?'<div class="redemption-note">Request rejected. Check your wallet balance for the refund posting.</div>':status!=="completed"?'<div class="request-progress">Your request is in the admin review queue.</div>':"")+'</article>'}).join("");
  return '<section class="wallet-history-fullpage"><header class="wallet-history-page-header"><button type="button" class="wallet-history-back" data-action="wallet-history-back">←</button><h1>Withdrawal History</h1></header><div class="wallet-history-page-content"><div class="redemption-filter-tabs wallet-history-tabs">'+[["all","All"],["success","Success"],["pending","Pending"],["rejected","Rejected"]].map(([id,label])=>'<button type="button" class="btn btn-sm '+(filter===id?"":"btn-line")+'" data-action="wallet-history-filter" data-filter="'+id+'">'+label+'</button>').join("")+'</div><div class="wallet-history-results">'+(rows||'<div class="empty"><b>No requests found</b>There are no withdrawal requests in this filter.</div>')+'</div></div></section>';
}

function modalHtml(){
  if(!state.modal)return "";
  const d=state.data,m=state.modalData||{};
  if(state.modal==="checkin-history"){
    const rows=d.checkins||[];
    const content=rows.length?rows.map(x=>'<div class="checkin-history-row"><span><b>'+esc(date(x.checkin_date))+'</b><small>Day '+num(x.day_number)+' · Daily Check-in</small></span><strong>+'+num(x.reward_coins)+' coins</strong></div>').join(""):'<div class="empty"><b>No check-ins yet</b></div>';
    return '<div class="modal-backdrop wallet-history-backdrop" data-action="dismiss-modal"><section class="modal wallet-history-modal checkin-history-modal"><div class="modal-head"><div><div class="eyebrow">YOUR STREAK JOURNEY</div><h3>Check-in History</h3></div><button type="button" class="close-btn" data-action="close-modal">×</button></div><div class="checkin-history-list">'+content+'</div></section></div>';
  }
  if(state.modal==="contest-prizes"){
    const prizes=[["#1","800 coins"],["#2","600 coins"],["#3","500 coins"],["#4–#5","300 coins each"],["#6–#7","200 coins each"],["#8–#10","100 coins each"]];
    return '<div class="modal-backdrop wallet-history-backdrop" data-action="dismiss-modal"><section class="modal contest-prizes-modal"><div class="modal-head"><div><div class="eyebrow">WEEKLY REWARDS</div><h3>Top 10 Prize Spots</h3></div><button type="button" class="close-btn" data-action="close-modal">×</button></div>'+prizes.map(([rank,reward])=>'<div class="contest-prize-row"><b>'+rank+'</b><span>'+reward+'</span></div>').join("")+'</section></div>';
  }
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
    </style><div class="le-reward-wait-backdrop" role="dialog" aria-modal="true" aria-label="Reward confirmed"><section class="le-reward-wait-sheet"><div class="le-reward-handle"></div><div class="le-reward-emblem-wrap"><span class="le-reward-spark s1">✦</span><span class="le-reward-spark s2">✧</span><span class="le-reward-spark s3">✧</span><span class="le-reward-spark s4">✦</span>${isSeed?leafIconMarkup("le-reward-emblem"):'<img class="le-reward-emblem" src="/assets/leaf-coin-gold.webp" alt="Gold Leaf Coin" width="82" height="82">' }</div><div class="le-reward-status">✓ REWARD CONFIRMED</div><h2 class="le-reward-headline">${headline}</h2><p class="le-reward-subtitle">${isSeed?"Your leaf has been added successfully.":"Your Gold Leaf Coins have been credited successfully."}</p><button class="le-reward-continue ${left===0?"is-ready":""}" id="le-reward-continue" data-action="cooldown-continue" style="--wait-progress:${progress}%" ${left>0?"disabled":""}>${left>0?"Continue in "+left+"s...":buttonReady}</button></section></div>`;
  }
  if(state.modal==="mystery-win")return `<div class="modal-backdrop mystery-backdrop"><div class="modal mystery-win-card"><div class="mystery-chest">🎁</div><div class="eyebrow">DAILY MYSTERY BOX OPENED</div><h2>You grew your balance!</h2><div class="mystery-reward">+${num(m.reward)} <small>GOLD LEAF COINS</small></div><button class="btn" data-action="close-modal" style="width:100%">Awesome</button></div></div>`;
  if(state.modal==="redeem"){
    const isUpi=m.payment_method==="upi";
    return `<div class="modal-backdrop" data-action="dismiss-modal"><div class="modal"><div class="modal-head"><h3>${isUpi?"Confirm UPI payout":"Confirm gift-card request"}</h3><button class="close-btn" data-action="close-modal">×</button></div><p>Request ₹<b>${num(m.value_inr)}</b> for <b>${num(m.coins_required)} coins</b>?</p>${isUpi?'<div class="field" style="margin-top:15px"><label>Your UPI ID</label><input id="upi-id" type="text" placeholder="name@bank" required></div>':""}<button class="btn redeem-confirm" data-action="confirm-redeem" data-id="${esc(m.id)}" style="width:100%;margin-top:12px">Confirm request</button></div></div>`;
  }
  if(state.modal==="task"){
    const isVid=/video/i.test(String(m.category||""));
    const reqSec=Math.max(0,Number(m.video_duration_seconds||0));
    const rewardCoins=Math.max(0,Number(m.reward_coins||0));
    const completedIds=Array.isArray(state.data?.rawUser?.completed_task_ids)?state.data.rawUser.completed_task_ids:[];
    const alreadyClaimed=completedIds.includes(String(m.id));
    const startedAt=Number(m.startedAt||0);
    const elapsedSec=startedAt?Math.floor((Date.now()-startedAt)/1000):0;
    const remSec=startedAt?Math.max(0,reqSec-elapsedSec):reqSec;
    const readyToClaim=!alreadyClaimed && startedAt>0 && remSec===0 && rewardCoins>0;
    const bannerImg=m.thumbnail_url?`<div style="margin:10px 0;border-radius:14px;overflow:hidden;border:1px solid var(--border);${isVid?"aspect-ratio:3/2;width:100%":"aspect-ratio:1/1;width:180px;margin-inline:auto"}"><img src="${esc(m.thumbnail_url)}" alt="" style="width:100%;height:100%;object-fit:cover;display:block"></div>`:"";
    const ctaText=isVid?"Watch Video ↗":m.category==="App Offers"?"Install / Open App ↗":m.category==="Survey Wall"?"Start Survey ↗":"Open Partner Website ↗";
    const claimBtn=alreadyClaimed
      ? `<button type="button" class="btn btn-line" disabled style="width:100%;margin-top:10px">✓ Reward Already Claimed</button>`
      : rewardCoins>0
        ? `<button type="button" id="task-claim-btn" class="btn ${readyToClaim?"":"btn-line"}" data-action="task-claim" data-id="${esc(m.id)}" ${readyToClaim?"":"disabled"} style="width:100%;margin-top:10px">${!startedAt?(isVid?"Watch Video First to Unlock Coins":"Complete Activity First to Unlock Coins"):remSec>0?`Watch / Complete (${remSec}s left)…`:`Collect +${num(rewardCoins)} Coins`}</button>`
        : "";
    return `<div class="modal-backdrop" data-action="dismiss-modal"><div class="modal"><div class="modal-head"><h3>${esc(m.title)}</h3><button class="close-btn" data-action="close-modal">×</button></div>${bannerImg}<p>${esc(m.description||"")}</p>${m.partner_name?`<p style="margin:6px 0;font-size:12px;color:var(--muted)"><b>${isVid?"Channel / Creator":"Partner"}:</b> ${esc(m.partner_name)}</p>`:""}${m.requirements?`<p style="margin:6px 0;font-size:12px;color:var(--muted)"><b>Steps:</b> ${esc(m.requirements)}</p>`:""}<p style="margin:10px 0">Reward: <b>${num(rewardCoins)} coins</b>${isVid&&reqSec>0?` · Watch ${num(reqSec)}s`:""}</p>${m.external_url?'<a class="btn" data-action="task-visit" data-id="'+esc(m.id)+'" href="'+esc(m.external_url)+'" target="_blank" rel="noopener noreferrer" style="display:block;text-align:center;margin-top:12px">'+ctaText+'</a>':""}${claimBtn}</div></div>`;
  }
  if(state.modal==="edit-profile"){
    const g=state.profile||{},p=g.profile||{},c=g.cosmetics||{},unlockedFrames=c.unlocked_frames||["bronze_basic"],unlockedThemes=c.unlocked_themes||["classic_white_lime"],unlockedAvatars=c.unlocked_avatars||["leaf_striker"];
    const avatarIds=Object.keys(STARTER_AVATAR_META),frames=["bronze_basic","silver_metallic","gold_radiant","diamond_frame","emerald_crown"],themes=["classic_white_lime","mint_dew","sunset_gold","diamond_mint_cyan","emerald_night","ocean_sapphire","rose_quartz","violet_dusk","crimson_flare","graphite_aurora"];
    const tierOrder=["bronze","silver","gold","diamond","emerald"],currentTier=p.current_tier||"bronze",tierAllowed=t=>p.creator_badge===true||tierOrder.indexOf(currentTier)>=tierOrder.indexOf(t);
    const frameLabel=x=>({bronze_basic:"Bronze",silver_metallic:"Silver",gold_radiant:"Gold",diamond_frame:"Diamond King",emerald_crown:"Emerald"})[x]||x;
    const themeLabel=x=>({classic_white_lime:"Classic White-Lime",mint_dew:"Mint Dew",sunset_gold:"Sunset Gold",diamond_mint_cyan:"Diamond Ice",emerald_night:"Emerald Night",ocean_sapphire:"Ocean Sapphire",rose_quartz:"Rose Quartz",violet_dusk:"Violet Dusk",crimson_flare:"Crimson Flare",graphite_aurora:"Graphite Aurora"})[x]||x;
    const frameTier={bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"},themeTier={classic_white_lime:"bronze",mint_dew:"silver",ocean_sapphire:"silver",sunset_gold:"gold",rose_quartz:"gold",diamond_mint_cyan:"diamond",violet_dusk:"diamond",crimson_flare:"diamond",emerald_night:"emerald",graphite_aurora:"emerald"},bannerTier={soft_mint_wave:"bronze",cyber_emerald_matrix:"silver",royal_gold_nebula:"gold",diamond_aurora:"diamond",obsidian_emerald:"emerald",royal_velvet:"gold"},nameStyleTier={classic_forest:"bronze",silver_shimmer:"silver",royal_gold:"gold",diamond_king:"diamond",emerald_legend:"emerald"};
    const unlockedFrameSet=new Set(unlockedFrames),unlockedThemeSet=new Set(unlockedThemes),unlockedAvatarSet=new Set(unlockedAvatars);
    const tile=(group,id,title,selected,owned,visual,extra="")=>'<label class="cosmetic-tile '+(selected?"selected ":"")+(owned?"":"locked")+'"><input type="radio" name="'+group+'" value="'+esc(id)+'" '+(selected?"checked ":"")+'><span class="cosmetic-visual '+extra+'">'+visual+(owned?"":'<i class="cosmetic-lock">🔒</i>')+'</span><b>'+esc(title)+'</b></label>';
    const unlockedBadges=(g.badges||[]).filter(x=>Number(x.current_tier)>0),featured=p.featured_badge_ids||[];
    const featuredSlots=[0,1,2].map(i=>{const id=featured[i],b=unlockedBadges.find(x=>x.badge_family_id===id);return '<div class="cosmetic-feature-slot">'+(id?badgeSprite(id,b?.current_tier||0,false)+'<b>'+esc(prettyBadgeName(id))+'</b>':'<span class="cosmetic-empty-slot">＋</span><small>Empty</small>')+'</div>'}).join("");
    const initFrame=({bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"})[p.equipped_frame_id]||"bronze";
    return '<div class="modal-backdrop"><div class="modal xp-customise-modal"><div class="modal-head"><h3>Profile Customisation Hub</h3><button class="close-btn" data-action="close-modal">×</button></div><form id="profile-form" novalidate>'+
     '<div class="xp-live-preview profile-card-theme-'+esc(p.equipped_theme_id||"classic_white_lime")+'"><div class="eyebrow">LIVE PREVIEW</div><div class="xp-preview-banner banner-'+esc(p.profile_banner_id||"soft_mint_wave")+'" id="xp-preview-banner">'+profileBannerLayer(p.profile_banner_id||"soft_mint_wave")+'</div><div class="xp-preview-avatar sprite-frame sprite-frame-'+initFrame+'" id="xp-preview-avatar" style="position:relative"><span class="avatar-face">'+avatarVisual(p.avatar_id)+'</span><span id="xp-preview-frame-ring" style="position:absolute;inset:-6%;pointer-events:none;'+sheetSpriteStyle(initFrame)+'"></span></div><b id="xp-preview-name" class="name-style-'+esc(p.name_style_id||"classic_forest")+'">'+esc(p.display_name||"Leaf User")+'</b><small id="xp-preview-handle">'+esc(p.username||"@leaf_user")+'</small><small id="xp-preview-bio">'+esc(p.bio||"")+'</small>'+(p.creator_badge?'<span class="creator-tier-pill">'+creatorBadgeImage()+'Verified Creator</span>':'<span class="xp-tier-pill">'+esc(({bronze:"BRONZE",silver:"SILVER",gold:"GOLD",diamond:"DIAMOND · DIAMOND KING",emerald:"EMERALD"})[p.current_tier||"bronze"])+'</span>')+'</div>'+
     '<div class="field"><label>Display name · 3–20 characters</label><input name="display_name" maxlength="20" value="'+esc(p.display_name||"")+'"></div>'+
     '<div class="field"><label>@Username · lower-case handle</label><input name="username" maxlength="21" value="'+esc(p.username||"")+'"></div>'+
     '<div class="field"><label>Bio · up to 80 characters</label><textarea name="bio" rows="2" maxlength="80" placeholder="A short line about you">'+esc(p.bio||"")+'</textarea></div>'+
     '<section class="cosmetic-section"><div class="cosmetic-section-head"><b>Preset Avatars</b><small>Choose your profile identity</small></div><div class="cosmetic-avatar-grid">'+avatarIds.map(id=>tile("avatar_id",id,prettyBadgeName(id),id===(p.avatar_id||"leaf_striker"),!!STARTER_AVATAR_META[id]||unlockedAvatarSet.has(id),avatarVisual(id))).join("")+'</div></section>'+
     '<section class="cosmetic-section"><div class="cosmetic-section-head"><b>Tier Avatar Frames</b><small>Unlock with Profile Tiers</small></div><div class="cosmetic-frame-grid">'+frames.map(id=>tile("equipped_frame_id",id,frameLabel(id),id===(p.equipped_frame_id||"bronze_basic"),unlockedFrameSet.has(id)||tierAllowed(frameTier[id]),AvatarWithFrame({avatar_id:p.avatar_id,frame_class:frameTier[id]},44))).join("")+'</div></section>'+
     '<section class="cosmetic-section"><div class="cosmetic-section-head"><b>Card Themes</b><small>Visual style for your profile cards</small></div><div class="cosmetic-theme-grid">'+themes.map(id=>tile("equipped_theme_id",id,themeLabel(id),id===(p.equipped_theme_id||"classic_white_lime"),unlockedThemeSet.has(id)||tierAllowed(themeTier[id]),'<span class="theme-swatch theme-'+id+'"></span>')).join("")+'</div></section>'+
     '<section class="cosmetic-section"><div class="cosmetic-section-head"><b>Profile Banner / Background</b><small>Higher tiers unlock more looks</small></div><div class="cosmetic-banner-grid">'+[["soft_mint_wave","Mint Breeze · Starter"],["cyber_emerald_matrix","Cyber Emerald Matrix · Silver"],["royal_gold_nebula","Royal Gold Nebula · Gold"],["diamond_aurora","Diamond Prism Aurora · Diamond King"],["obsidian_emerald","Obsidian Dragon Fire · Emerald"],["royal_velvet","Sovereign Royal Velvet · Gold / Creator Pass"]].map(([id,title])=>tile("profile_banner_id",id,title,id===(p.profile_banner_id||"soft_mint_wave"),tierAllowed(bannerTier[id]),'<span class="banner-swatch banner-'+id+'">'+profileBannerLayer(id,true)+'</span>')).join("")+'</div></section>'+
     '<section class="cosmetic-section"><div class="cosmetic-section-head"><b>Premium Name Styles &amp; Colors</b><small>One style per unlocked tier</small></div><div class="cosmetic-name-grid">'+[["classic_forest","Classic Forest"],["silver_shimmer","Silver Shimmer"],["royal_gold","Royal Gold"],["diamond_king","Diamond King"],["emerald_legend","Emerald Legend"]].map(([id,title])=>tile("name_style_id",id,title,id===(p.name_style_id||"classic_forest"),tierAllowed(nameStyleTier[id]),'<span class="name-style-'+id+'">Leaf</span>')).join("")+'</div></section>'+
     '<section class="cosmetic-section"><div class="cosmetic-section-head"><b>Featured Badges</b><small>Choose up to 3</small></div><div class="cosmetic-feature-slots" id="xp-featured-slots">'+featuredSlots+'</div><div class="xp-feature-picker">'+unlockedBadges.map(b=>'<label><input type="checkbox" name="featured_badge_ids" value="'+esc(b.badge_family_id)+'" '+(featured.includes(b.badge_family_id)?'checked':'')+'>'+badgeSprite(b.badge_family_id,b.current_tier,false)+'<span>'+esc(prettyBadgeName(b.badge_family_id))+'</span></label>').join("")+'</div><small>Only badges already unlocked on this account can be pinned.</small></section>'+
     '<div class="notice">Locked frames, themes and avatars can be previewed here, but will only save once their tier unlocks.</div><button class="btn" type="submit" style="width:100%;margin-top:14px">Apply Changes</button></form></div></div>';
  }
  if(state.modal==="delete")return '<div class="modal-backdrop" data-action="dismiss-modal"><div class="modal"><div class="modal-head"><h3>Request account deletion</h3><button class="close-btn" data-action="close-modal">×</button></div><form id="deletion-request-form"><div class="field"><label>Reason</label><select name="reason"><option>Not earning enough rewards</option><option>Privacy concerns</option><option>Created a duplicate account</option><option>Other</option></select></div><div class="field"><label>Additional details</label><textarea name="explanation" rows="3"></textarea></div><button class="btn btn-danger" type="submit" style="width:100%;margin-top:10px">Submit Deletion Request</button></form></div></div>';
  if(state.modal==="app-update"){
    const force=!!m.force_update;
    const dlUrl=String(m.download_url||d.settings?.apk_download_url||"https://github.com/sycogreen/Leaf-Earn-App/releases/latest/download/Leaf-Earn.apk");
    return `<div class="modal-backdrop" ${force?"":'data-action="dismiss-modal"'}><div class="modal"><div class="modal-head"><div><div class="eyebrow">NEW RELEASE AVAILABLE</div><h3>Update Leaf Earn (v${esc(m.latest_version_name||"New")})</h3></div>${force?"":'<button class="close-btn" data-action="close-modal">×</button>'}</div><p style="margin:10px 0;color:var(--muted);font-size:13px;line-height:1.6">${esc(m.release_notes||"A newer version of Leaf Earn is available with bug fixes and new rewards.")}</p><a class="btn" href="${esc(dlUrl)}" target="_blank" rel="noopener noreferrer" style="display:block;text-align:center;margin-top:14px">⬇ Download Latest APK</a>${force?"":'<button type="button" class="btn btn-line" data-action="close-modal" style="width:100%;margin-top:8px">Remind Me Later</button>'}</div></div>`;
  }
  return "";
}

function renderScreen(){
  switch(state.view){
    case "home":return renderHome();case "wallet":return renderWallet();case "wallet-withdrawals":return renderWalletHistoryPage("withdrawals");case "wallet-coins":return renderWalletHistoryPage("coins");case "leaderboard":return renderLeaderboard();case "refer":return renderRefer();case "profile":return renderProfile();case "public-profile":return renderPublicProfile();case "settings":return renderSettings();case "report":return renderBugReportScreen();case "suggest":return renderSuggestionScreen();case "notifications":return renderNotifications();case "checkin":return renderCheckin();case "spin":return renderSpin();case "scratch":return renderScratch();case "tasks":return renderTasks(state.taskCategory||"");case "surveys":return `<iframe class="leaf-cpx-survey-frame" src="https://offers.cpx-research.com/index.php?app_id=38109&ext_user_id=${encodeURIComponent(state.session?.uid||"")}" style="position:fixed;inset:0;width:100vw;height:100dvh;border:0;z-index:40;background:#fff"></iframe><button type="button" data-action="cpx-home" style="position:fixed;bottom:10px;left:10px;z-index:2147483647;padding:8px 14px;border:1px solid #E5E7EB;border-radius:12px;background:#fff;font-weight:700">← Home</button>`;case "drexi":return `<iframe class="leaf-cpx-survey-frame" src="https://drexi-10-offerwall.onrender.com/wall/?app=${encodeURIComponent(state.data?.settings?.drexi_app_id||"drx_leaf_earn")}&user_id=${encodeURIComponent(state.session?.uid||"")}" style="position:fixed;inset:0;width:100vw;height:100dvh;border:0;z-index:40;background:#fff"></iframe><button type="button" data-action="cpx-home" aria-label="Close Drexi 10 Offerwall" style="position:fixed;top:calc(env(safe-area-inset-top) + 12px);right:12px;z-index:2147483647;width:36px;height:36px;border:1px solid #E5E7EB;border-radius:999px;background:rgba(255,255,255,.94);color:#111827;font-size:16px;font-weight:800;display:grid;place-items:center;box-shadow:0 4px 14px rgba(0,0,0,.14)">✕</button>`;case "quiz":return renderQuiz();case "privacy":case "terms":case "about":case "support":return renderLegal(state.view);default:return renderHome();
  }
}

function render(){
  if(state.data)applyTheme();
  if(!state.data){root.innerHTML="";return}
  if(state.view==="scratch")requestAnimationFrame(initScratchCanvas);
  if(state.view==="surveys"||state.view==="drexi"){root.innerHTML='<div class="app-shell leaf-app" data-view="'+state.view+'">'+renderScreen()+'</div>';return}
  if(state.view==="wallet-withdrawals"||state.view==="wallet-coins"){root.innerHTML='<div class="app-shell leaf-app wallet-history-page-shell" data-view="'+state.view+'"><main class="wallet-history-page-main">'+renderScreen()+'</main></div>';return}
  root.innerHTML='<div class="app-shell leaf-app" data-view="'+state.view+'">'+header()+'<main>'+renderScreen()+'</main>'+bottom()+modalHtml()+'</div>';
  if(state.view==="checkin"){
    const tickCheckin=()=>{
      const el=document.getElementById("checkin-countdown");
      if(!el)return;
      const now=new Date();
      const istMs=now.getTime()+(5.5*3600000);
      const istDate=new Date(istMs);
      const nextMidIstMs=Date.UTC(istDate.getUTCFullYear(),istDate.getUTCMonth(),istDate.getUTCDate()+1,0,0,0);
      const remMs=Math.max(0,nextMidIstMs-istMs);
      const h=String(Math.floor(remMs/3600000)).padStart(2,"0");
      const m=String(Math.floor((remMs%3600000)/60000)).padStart(2,"0");
      const s=String(Math.floor((remMs%60000)/1000)).padStart(2,"0");
      el.textContent=`${h}:${m}:${s}`;
    };
    tickCheckin();
    if(window.__leafCheckinTimer)clearInterval(window.__leafCheckinTimer);
    window.__leafCheckinTimer=setInterval(tickCheckin,1000);
  }
}

/* 10-Second Reward Confirmed Bottom Sheet */
let adCooldownTimer=null;
function startUnifiedCooldown(reward,source="reward",rewardLabel="Coins"){
  if(adCooldownTimer)clearInterval(adCooldownTimer);
  const amount=Math.max(0,Number(reward)||0),label=String(rewardLabel||"Coins"),isSeed=/leaf|seed/i.test(label);
  state.modal="reward-cooldown";
  state.modalData={reward:amount,rewardLabel:label,source:String(source||"reward"),cooldownEndTime:Date.now()+10000};
  render();
  adCooldownTimer=setInterval(()=>{
    if(state.modal!=="reward-cooldown"||!state.modalData){clearInterval(adCooldownTimer);adCooldownTimer=null;return}
    const end=Number(state.modalData.cooldownEndTime),remaining=Math.max(0,end-Date.now()),left=Math.max(0,Math.ceil(remaining/1000)),progress=Math.max(0,Math.min(100,((10000-remaining)/10000)*100));
    const btn=document.getElementById("le-reward-continue");
    if(btn){
      btn.style.setProperty("--wait-progress",progress+"%");
      btn.disabled=left>0;
      btn.classList.toggle("is-ready",left===0);
      btn.textContent=left>0?"Continue in "+left+"s...":(isSeed?"Collect +"+num(amount)+" Leaf • Continue":"Collect +"+num(amount)+" Coins • Continue");
    }
    if(left<=0){clearInterval(adCooldownTimer);adCooldownTimer=null;}
  },100);
}

async function runRewardAction(action,extra={}){
  try{
    if(action==="claim_daily"){
      const r=await postAction("claim_daily");
      if(state.data?.rawUser&&typeof state.data.rawUser.coins==="number"){
        state.data.wallet.balance=Number(state.data.rawUser.coins);
        state.data.wallet.lifetime_earned=Number(state.data.rawUser.lifetime_earned||state.data.wallet.lifetime_earned||0);
      }
      startUnifiedCooldown(r.reward,"daily-checkin","Coins");
      refresh().catch(()=>{});
    }
    else if(action==="spin"){
      if(state.spinInProgress)return;
      state.spinInProgress=true;
      const r=await postAction("spin");
      const visualOrder=Array.isArray(state.data.settings?.spin_rewards)&&state.data.settings.spin_rewards.length===6?state.data.settings.spin_rewards.map(x=>Number(x.coins||1)):[1,5,10,15,20,30],idx=visualOrder.indexOf(Number(r.coins)),wheel=document.getElementById("spin-wheel");
      if(wheel&&idx!==-1){
        const nextRot=state.currentRotation+(6*360)+(((-90-(-60+idx*60))-(state.currentRotation%360)+360)%360);
        wheel.style.transition="transform 3.5s cubic-bezier(0.15, 0.85, 0.25, 1)";
        wheel.style.transform=`rotate(${nextRot}deg)`;
        await new Promise(res=>setTimeout(res,3600));
        state.currentRotation=nextRot;try{localStorage.setItem("leaf_spin_current_rotation",String(nextRot))}catch(e){}
      }
      state.spinInProgress=false;
      state.data.today.spin_used=Math.min(5,Number(state.data.today.spin_used||0)+1);
      if(state.data?.rawUser&&typeof state.data.rawUser.coins==="number"){
        state.data.wallet.balance=Number(state.data.rawUser.coins);
        state.data.wallet.lifetime_earned=Number(state.data.rawUser.lifetime_earned||state.data.wallet.lifetime_earned||0);
      }
      startUnifiedCooldown(r.coins,"spin","Coins");
      refresh().catch(()=>{});
    }else if(action==="scratch"){
      state.scratchInProgress=true;
      const r=await postAction("scratch");
      state.scratchInProgress=false;
      state.data.today.scratch_used=Math.min(5,Number(state.data.today.scratch_used||0)+1);
      if(state.data?.rawUser&&typeof state.data.rawUser.coins==="number"){
        state.data.wallet.balance=Number(state.data.rawUser.coins);
        state.data.wallet.lifetime_earned=Number(state.data.rawUser.lifetime_earned||state.data.wallet.lifetime_earned||0);
      }
      revealScratch(r.coins);startUnifiedCooldown(r.coins,"scratch","Coins");refresh().catch(()=>{});
    }
    else if(action==="seed_claim"){
      await postAction("seed_claim",extra);
      const nextSeed=Math.min(11,Number(state.data.engagement?.seed_count||0)+1);
      state.data.engagement.seed_count=nextSeed;
      startUnifiedCooldown(1,"quiz-seed","Leaf");refresh().catch(()=>{});
    }
    else if(action==="quiz_answer"){const r=await postAction("quiz_answer",extra);toast(r.correct?"Correct! Claim your +1 Leaf.":"Not quite — try again.");render()}
  }catch(e){state.spinInProgress=false;toast(e.message)}
}

let unityRewardPending=null;
window.onUnityRewardedComplete=()=>{if(!unityRewardPending)return;const p=unityRewardPending;unityRewardPending=null;runRewardAction(p.action,p.extra)};
window.onUnityRewardedFailed=reason=>{unityRewardPending=null;toast(reason||"Ad was not completed.")};
function showRewardAdGate(action,extra={}){
  const bridge=window.AndroidUnityAds;
  const placement=state.data?.settings?.unity_ads?.placement_id||"BP_Rewarded_Android";
  if(bridge&&typeof bridge.showRewarded==="function"){unityRewardPending={action,extra};bridge.showRewarded(placement)}
  else runRewardAction(action,extra);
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
  const grad=ctx.createLinearGradient(0,0,w,h);
  grad.addColorStop(0,"#fff0b4");grad.addColorStop(.22,"#c18a2d");grad.addColorStop(.48,"#ffe9a0");grad.addColorStop(.72,"#a86d20");grad.addColorStop(1,"#f5d77b");
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  for(let x=-h;x<w+h;x+=20){ctx.strokeStyle="rgba(255,255,255,.22)";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+h,h);ctx.stroke()}
  ctx.fillStyle="rgba(255,255,255,.45)";ctx.font="24px sans-serif";ctx.textAlign="center";ctx.fillText("✦   ✧   ❖   ✧   ✦",w/2,h*.34);
  ctx.fillStyle="#654516";ctx.font="800 12px DM Sans, sans-serif";ctx.fillText("✨ SCRATCH HERE TO REVEAL",w/2,h*.56);
  canvas.dataset.ready="1";
  let drawing=false,lastPoint=null;
  const point=e=>{const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
  const scratch=e=>{
    const p=point(e);ctx.globalCompositeOperation="destination-out";ctx.lineCap="round";ctx.lineJoin="round";ctx.lineWidth=42;
    ctx.beginPath();if(lastPoint){ctx.moveTo(lastPoint.x,lastPoint.y);ctx.lineTo(p.x,p.y)}else ctx.moveTo(p.x,p.y);ctx.stroke();
    ctx.beginPath();ctx.arc(p.x,p.y,21,0,Math.PI*2);ctx.fill();lastPoint=p;
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;let clear=0;
    for(let i=3;i<pixels.length;i+=32)if(pixels[i]<20)clear++;
    if(clear/(pixels.length/32)>.45&&!canvas.dataset.started){canvas.dataset.started="1";const b=document.querySelector(".scratch-reveal-button[data-action='scratch']");if(b&&!b.disabled)b.click()}
  };
  canvas.style.touchAction="none";
  canvas.addEventListener("pointerdown",e=>{if(canvas.dataset.started)return;drawing=true;lastPoint=null;canvas.setPointerCapture(e.pointerId);scratch(e);e.preventDefault()});
  canvas.addEventListener("pointermove",e=>{if(drawing){scratch(e);e.preventDefault()}});
  canvas.addEventListener("pointerup",()=>{drawing=false;lastPoint=null});
  canvas.addEventListener("pointercancel",()=>{drawing=false;lastPoint=null});
}

root.addEventListener("click",async e=>{
  const tab=e.target.closest("[data-tab]");if(tab){setTab(tab.dataset.tab);return}
  const b=e.target.closest("[data-action]");if(!b)return;
  const a=b.dataset.action;

  if(a==="open")navTo(b.dataset.screen);
  else if(a==="quiz")navTo("quiz");
  else if(a==="notifications")navTo("notifications");
  else if(a==="notification-filter"){state.notificationFilter=["all","rewards","contests"].includes(b.dataset.filter)?b.dataset.filter:"all";render()}
  else if(a==="read-all"){
    try{
      const fb=await getFb(),uid=state.session.uid;
      const unread=(state.data.notifications||[]).filter(n=>!n.is_read&&!String(n.id).startsWith("ann_"));
      await Promise.all(unread.map(n=>fb.updateDoc(fb.doc(fb.db,"users",uid,"notifications",n.id),{is_read:true}).catch(()=>{})));
      const annIds=(state.data.notifications||[]).filter(n=>String(n.id).startsWith("ann_")).map(n=>n.id);
      try{
        const prev=JSON.parse(localStorage.getItem("leaf_read_ann_"+uid)||"[]");
        localStorage.setItem("leaf_read_ann_"+uid,JSON.stringify([...new Set([...prev,...annIds])]));
      }catch(e){}
      state.data.notifications=(state.data.notifications||[]).map(n=>({...n,is_read:true}));
      state.data.unread_notifications=0;
      toast("Notifications marked as read.");render();
    }catch(err){}
  }
  else if(a==="notif-tap"){
    const nid=b.dataset.id,uid=state.session.uid;
    if(nid){
      if(String(nid).startsWith("ann_")){
        try{
          const prev=JSON.parse(localStorage.getItem("leaf_read_ann_"+uid)||"[]");
          localStorage.setItem("leaf_read_ann_"+uid,JSON.stringify([...new Set([...prev,nid])]));
        }catch(e){}
      }else{
        getFb().then(fb=>fb.updateDoc(fb.doc(fb.db,"users",uid,"notifications",nid),{is_read:true})).catch(()=>{});
      }
      state.data.notifications=(state.data.notifications||[]).map(n=>n.id===nid?{...n,is_read:true}:n);
      state.data.unread_notifications=state.data.notifications.filter(n=>!n.is_read).length;
    }
    if(b.dataset.code){try{await navigator.clipboard.writeText(b.dataset.code);toast("Redeem code copied: "+b.dataset.code)}catch(err){}}
    navTo(b.dataset.screen||"home");
  }
  else if(a==="open-public-profile"){await openPublicProfile(b.dataset.username||"",b.dataset.userId||"")}
  else if(a==="back-public-profile"){state.view=state.publicProfilePrevious||"leaderboard";state.publicProfile=null;render()}
  else if(a==="edit-own-public-profile"){state.view="profile";state.tab="profile";state.modal="edit-profile";render()}
  else if(a==="social-follow"){
    if(b.disabled)return;
    b.disabled=true;
    try{
      const fb=await getFb(),uid=state.session.uid,targetId=b.dataset.userId;
      if(!targetId||targetId===uid)return;
      const meSnap=await fb.getDoc(fb.doc(fb.db,"users",uid));
      const curList=Array.isArray(meSnap.data()?.following_uids)?meSnap.data().following_uids:[];
      const already=curList.includes(targetId);
      const nextList=already?curList.filter(x=>x!==targetId):[...new Set([...curList,targetId])];
      await fb.updateDoc(fb.doc(fb.db,"users",uid),{following_uids:nextList,following:nextList.length});
      await fb.updateDoc(fb.doc(fb.db,"users",targetId),{followers:fb.increment(already?-1:1)}).catch(()=>{});
      if(state.data?.rawUser){state.data.rawUser.following_uids=nextList;state.data.rawUser.following=nextList.length;}
      if(state.publicProfile)state.publicProfile={...state.publicProfile,is_following:!already,followers:Math.max(0,(state.publicProfile.followers||0)+(already?-1:1))};
      render();toast(already?"Unfollowed":"Following!");
    }catch(err){toast("Could not update follow status.")}finally{if(b.isConnected)b.disabled=false;}
  }
  else if(a==="cpx-home"){navTo("home");refresh().catch(()=>{});}
  else if(a==="brand-home")navTo("home");
  else if(a==="back"){if(!handleInAppBack())navTo("home");}
  else if(a==="inbox-open"||a==="profile-dm-soon")toast("Direct Messages coming soon!");
  else if(a==="profile-badges-tab"){state.profileBadgeTab=b.dataset.badgeTab==="secret"?"secret":"achievements";render()}
  else if(a==="profile-search-toggle"){state.userSearchOpen=!state.userSearchOpen;render()}
  else if(a==="profile-search-close"){state.userSearchOpen=false;render()}
  else if(a==="edit-profile"){state.modal="edit-profile";render()}
  else if(a==="delete-account"){state.modal="delete";render()}
  else if(a==="checkin-history-open"){state.modal="checkin-history";render()}
  else if(a==="contest-prizes"){state.modal="contest-prizes";render()}
  else if(a==="cooldown-continue"||a==="close-modal"){if(state.modal==="app-update"&&state.modalData?.latest_version_code){try{sessionStorage.setItem("leaf_dismissed_update_v",String(state.modalData.latest_version_code))}catch(err){}}state.modal="";state.modalData=null;render();if(state.view==="scratch")initScratchCanvas()}
  else if(a==="dismiss-modal"&&e.target===b){state.modal="";state.modalData=null;render()}
  else if(a==="claim-daily")showRewardAdGate("claim_daily");
  else if(a==="spin")showRewardAdGate("spin");
  else if(a==="scratch")showRewardAdGate("scratch");
  else if(a==="quiz-answer")runRewardAction("quiz_answer",{answer_index:Number(b.dataset.index)});
  else if(a==="seed-claim")showRewardAdGate("seed_claim");
  else if(a==="mystery-box"){try{const r=await postAction("mystery_box");state.data.wallet.balance=Number(state.data.wallet.balance||0)+Number(r.reward||0);state.data.wallet.lifetime_earned=Number(state.data.wallet.lifetime_earned||0)+Number(r.reward||0);state.data.engagement.mystery_claimed=true;state.modal="mystery-win";state.modalData={reward:r.reward};render();refresh().catch(()=>{})}catch(err){toast(err.message)}}
  else if(a==="promo-apply"){
    const input=document.getElementById("promo-code-input");
    const code=String(input?.value||"").trim();
    if(!code){toast("Invalid Promo code");return;}
    b.disabled=true;b.textContent="Applying…";
    try{
      state.busy=false;
      const r=await postAction("promo_redeem",{code});
      if(input)input.value="";
      state.data.wallet.balance=Number(state.data.wallet.balance||0)+Number(r.reward||0);
      state.data.wallet.lifetime_earned=Number(state.data.wallet.lifetime_earned||0)+Number(r.reward||0);
      render();
      const msg="Promo code applied! +"+r.reward+" coins credited.";
      toast(msg);
      refresh().catch(()=>{});
      const box=document.getElementById("promo-inline-msg");
      if(box){box.textContent="✓ "+msg;box.style.display="block";box.style.background="#ecfdf5";box.style.color="#15803d";box.style.border="1px solid #86efac";}
    }catch(err){
      const errMsg=err?.message||"Invalid Promo code";
      toast(errMsg);
      const box=document.getElementById("promo-inline-msg");
      if(box){box.textContent="✕ "+errMsg;box.style.display="block";box.style.background="#fef2f2";box.style.color="#b91c1c";box.style.border="1px solid #fecaca";}
    }finally{
      state.busy=false;
      if(b.isConnected){b.disabled=false;b.textContent="Apply code";}
    }
  }
  else if(a==="telegram-join"){window.open(state.data.settings.telegram_channel_url||"https://t.me/LeafEarnOfficial","_blank")}
  else if(a==="telegram-open"){window.open(state.data.settings.telegram_channel_url||"https://t.me/LeafEarnOfficial","_blank");setTimeout(()=>{state.telegramReady=true;render()},5000)}
  else if(a==="telegram-claim"){try{await postAction("telegram_claim");state.data.wallet.balance=Number(state.data.wallet.balance||0)+10;state.data.wallet.lifetime_earned=Number(state.data.wallet.lifetime_earned||0)+10;state.data.user.telegram_joined=true;render();toast("Telegram bonus claimed · +10 coins");refresh().catch(()=>{})}catch(err){toast(err.message)}}
  else if(a==="copy-code"){await navigator.clipboard.writeText(state.data.user.referral_code);toast("Referral code copied.")}
  else if(a==="copy-link"){
    const baseApk=String(state.data.settings?.referral_landing_url||"https://leaf-earn-1.web.app/download").trim();
    const sep=baseApk.includes("?")?"&":"?";
    const url=baseApk+sep+"ref="+encodeURIComponent(state.data.user.referral_code);
    await navigator.clipboard.writeText(url);toast("Link Copied!");
  }
  else if(a==="wallet-method"){state.walletMethod=b.dataset.method==="upi"?"upi":"google_play";render()}
  else if(a==="wallet-history-open"){state.walletHistoryFilter="all";state.view=b.dataset.history==="coins"?"wallet-coins":"wallet-withdrawals";pushScreenHistory(state.view,"wallet");render()}
  else if(a==="wallet-history-back"){state.view="wallet";render()}
  else if(a==="wallet-history-filter"){state.walletHistoryFilter=b.dataset.filter;render()}
  else if(a==="task-filter"){state.taskCategory=b.dataset.category||"";navTo("tasks")}
  else if(a==="task-open"){const task=(state.data.tasks||[]).find(t=>String(t.id)===String(b.dataset.id));state.modal="task";state.modalData={...task,startedAt:0};render()}
  else if(a==="task-visit"){
    if(!state.modalData)return;
    if(!state.modalData.startedAt)state.modalData.startedAt=Date.now();
    const reqSec=Math.max(0,Number(state.modalData.video_duration_seconds||0));
    const rewardCoins=Math.max(0,Number(state.modalData.reward_coins||0));
    if(window.__leafTaskTimer)clearInterval(window.__leafTaskTimer);
    window.__leafTaskTimer=setInterval(()=>{
      if(state.modal!=="task"||!state.modalData){clearInterval(window.__leafTaskTimer);window.__leafTaskTimer=null;return;}
      const elapsed=Math.floor((Date.now()-Number(state.modalData.startedAt||0))/1000);
      const rem=Math.max(0,reqSec-elapsed);
      const btn=document.getElementById("task-claim-btn");
      if(btn){
        if(rem>0){
          btn.disabled=true;
          btn.classList.add("btn-line");
          btn.textContent=`Watch / Complete (${rem}s left)…`;
        }else{
          btn.disabled=false;
          btn.classList.remove("btn-line");
          btn.textContent=`Collect +${num(rewardCoins)} Coins`;
          clearInterval(window.__leafTaskTimer);
          window.__leafTaskTimer=null;
        }
      }
    },400);
  }
  else if(a==="task-claim"){
    const task=state.modalData;
    if(!task)return;
    const reqSec=Math.max(0,Number(task.video_duration_seconds||0));
    const rewardCoins=Math.max(0,Number(task.reward_coins||0));
    const elapsed=task.startedAt?Math.floor((Date.now()-Number(task.startedAt))/1000):0;
    if(!task.startedAt||elapsed<reqSec){toast(`Please watch/complete for ${Math.max(1,reqSec-elapsed)} more seconds.`);return;}
    const completedIds=Array.isArray(state.data?.rawUser?.completed_task_ids)?state.data.rawUser.completed_task_ids:[];
    if(completedIds.includes(String(task.id))){toast("Reward already claimed for this task.");return;}
    b.disabled=true;b.textContent="Crediting…";
    try{
      const fb=await getFb(),uid=state.session.uid;
      const nextCompleted=[...new Set([...completedIds,String(task.id)])];
      await fb.updateDoc(fb.doc(fb.db,"users",uid),{
        coins:fb.increment(rewardCoins),
        lifetime_earned:fb.increment(rewardCoins),
        xp:fb.increment(rewardCoins),
        completed_task_ids:nextCompleted
      });
      await fb.addDoc(fb.collection(fb.db,"users",uid,"transactions"),{
        title:`Task Completed: ${task.title||"Partner Task"}`,
        activity_type:"task_reward",
        amount:rewardCoins,
        status:"completed",
        reference:`task_${task.id}`,
        created_at:new Date().toISOString()
      });
      await fb.addDoc(fb.collection(fb.db,"users",uid,"notifications"),{
        title:`🎉 Task Reward Credited! (+${rewardCoins} Coins)`,
        body:`+${rewardCoins} Gold Leaf Coins added for completing "${task.title||"Partner Task"}".`,
        screen:"wallet-coins",
        is_read:false,
        created_at:new Date().toISOString()
      }).catch(()=>{});
      if(state.data?.rawUser)state.data.rawUser.completed_task_ids=nextCompleted;
      state.data.wallet.balance=Number(state.data.wallet.balance||0)+rewardCoins;
      state.data.wallet.lifetime_earned=Number(state.data.wallet.lifetime_earned||0)+rewardCoins;
      state.modal="";state.modalData=null;
      render();
      toast(`+${rewardCoins} Coins credited!`);
      refresh().catch(()=>{});
    }catch(err){
      toast(err?.message||"Could not claim task reward.");
      if(b.isConnected){b.disabled=false;b.textContent=`Collect +${num(rewardCoins)} Coins`;}
    }
  }
  else if(a==="redeem"){const p=state.data.packages.find(x=>String(x.id)===String(b.dataset.id));state.modal="redeem";state.modalData={...p,payment_method:state.walletMethod||"google_play"};render()}
  else if(a==="confirm-redeem"){
    const pkg=state.modalData,upiId=document.getElementById("upi-id")?.value?.trim()||"";
    if(pkg.payment_method==="upi"&&!upiId.includes("@")){toast("Enter a valid UPI ID");return}
    if(state.data.wallet.balance<pkg.coins_required){toast("Not enough coins");return}
    b.disabled=true;b.textContent="Submitting…";
    try{
      const fb=await getFb(),uid=state.session.uid;
      const isUpi=pkg.payment_method==="upi";
      const label=isUpi?"UPI payout":"Google Play Gift Card";
      await fb.updateDoc(fb.doc(fb.db,"users",uid),{coins:fb.increment(-pkg.coins_required)});
      await fb.addDoc(fb.collection(fb.db,"redemptions"),{uid,email:state.data.user.email,payment_method:pkg.payment_method,gift_value_inr:pkg.value_inr,coin_cost:pkg.coins_required,upi_id:upiId,status:"pending",created_at:new Date().toISOString()});
      await fb.addDoc(fb.collection(fb.db,"users",uid,"transactions"),{title:`${label} · ₹${pkg.value_inr}`,amount:-pkg.coins_required,status:"pending",created_at:new Date().toISOString()});
      await fb.addDoc(fb.collection(fb.db,"users",uid,"notifications"),{
        title:`Your ₹${pkg.value_inr} ${label} request submitted`,
        body:`${num(pkg.coins_required)} coins held. Your redemption request is now in the admin review queue.`,
        screen:"wallet-withdrawals",
        is_read:false,
        created_at:new Date().toISOString()
      });
      state.modal="";state.modalData=null;toast("Withdrawal request submitted!");await refresh();
    }catch(err){toast(err.message);b.disabled=false}
  }
  else if(a==="save-settings-btn"){
    try{
      const fb=await getFb(),pg=state.profile?.profile||{};
      const privacy={...(pg.privacy_settings||{})},notifications={...(pg.notification_settings||{})};
      document.querySelectorAll("[data-setting-group]").forEach(inp=>{
        if(inp.dataset.settingGroup==="privacy")privacy[inp.dataset.settingKey]=inp.checked;
        else notifications[inp.dataset.settingKey]=inp.checked;
      });
      await fb.updateDoc(fb.doc(fb.db,"users",state.session.uid),{privacy_settings:privacy,notification_settings:notifications});
      toast("Settings saved!");await refresh();
    }catch(err){toast("Could not save settings.")}
  }
  else if(a==="signout"){const fb=await getFb();await fb.signOutHybrid();location.replace("/login.html")}
});

/* Live Preview Input & Change Handlers + User Search */
root.addEventListener("input",e=>{
  if(e.target.id==="user-search-input"){
    const q=e.target.value.trim().toLowerCase();
    state.userSearchQuery=e.target.value;
    const box=document.getElementById("user-search-results");
    if(!box)return;
    if(q.length<2){box.innerHTML='<small class="xp-hint">Type at least 2 characters to search public profiles.</small>';return;}
    getFb().then(fb=>fb.getDocs(fb.collection(fb.db,"users"))).then(snap=>{
      const matches=snap.docs.map(d=>({id:d.id,...d.data()})).filter(u=>`${u.name||""} ${u.username||""}`.toLowerCase().includes(q)).slice(0,15);
      box.innerHTML=matches.length?matches.map(u=>'<div class="social-user-row"><button type="button" class="social-user-main" data-action="open-public-profile" data-user-id="'+esc(u.id)+'" data-username="'+esc(u.username||"")+'">'+AvatarWithFrame({avatar_id:u.avatar_id,current_tier:computeTier(u.xp||u.lifetime_earned||0)},40)+'<span class="social-row-name"><strong>'+esc(u.name||"Leaf User")+'</strong><small>'+esc(u.username||"@leaf_user")+'</small></span></button></div>').join(""):'<small class="xp-hint">No matching public profiles found.</small>';
    }).catch(()=>{});
  }
  if(e.target.matches('#profile-form [name="display_name"]')){const n=document.getElementById("xp-preview-name");if(n)n.textContent=e.target.value||"Leaf User"}
  if(e.target.matches('#profile-form [name="username"]')){const n=document.getElementById("xp-preview-handle");if(n)n.textContent=e.target.value||"@leaf_user"}
  if(e.target.matches('#profile-form [name="bio"]')){const n=document.getElementById("xp-preview-bio");if(n)n.textContent=e.target.value}
});

root.addEventListener("change",async e=>{
  if(e.target.matches('#profile-form [name="featured_badge_ids"]')){
    const checked=Array.from(document.querySelectorAll('#profile-form [name="featured_badge_ids"]:checked')).map(x=>x.value);
    if(checked.length>3){e.target.checked=false;toast("You can feature up to 3 badges.");return;}
    const slotsBox=document.getElementById("xp-featured-slots");
    if(slotsBox){
      const unlockedBadges=(state.profile?.badges||[]).filter(x=>Number(x.current_tier)>0);
      slotsBox.innerHTML=[0,1,2].map(i=>{const id=checked[i],b=unlockedBadges.find(x=>x.badge_family_id===id);return '<div class="cosmetic-feature-slot">'+(id?badgeSprite(id,b?.current_tier||0,false)+'<b>'+esc(prettyBadgeName(id))+'</b>':'<span class="cosmetic-empty-slot">＋</span><small>Empty</small>')+'</div>'}).join("");
    }
    return;
  }
  if(e.target.matches('#profile-form [name="equipped_frame_id"]')){
    document.querySelectorAll('#profile-form [name="equipped_frame_id"]').forEach(r=>r.closest(".cosmetic-tile")?.classList.toggle("selected",r.checked));
    const target=document.getElementById("xp-preview-avatar"),ring=document.getElementById("xp-preview-frame-ring"),frames={bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"};
    const fk=frames[e.target.value]||"bronze";
    if(target){target.classList.remove("sprite-frame-bronze","sprite-frame-silver","sprite-frame-gold","sprite-frame-diamond","sprite-frame-emerald");target.classList.add("sprite-frame-"+fk);}
    if(ring)ring.setAttribute("style","position:absolute;inset:-6%;pointer-events:none;"+sheetSpriteStyle(fk));
    return;
  }
  if(e.target.matches('#profile-form [name="equipped_theme_id"]')){
    document.querySelectorAll('#profile-form [name="equipped_theme_id"]').forEach(r=>r.closest(".cosmetic-tile")?.classList.toggle("selected",r.checked));
    const preview=document.querySelector(".xp-live-preview"),themes=["classic_white_lime","mint_dew","sunset_gold","diamond_mint_cyan","emerald_night","ocean_sapphire","rose_quartz","violet_dusk","crimson_flare","graphite_aurora"];
    if(preview){preview.classList.remove(...themes.map(x=>"profile-card-theme-"+x));preview.classList.add("profile-card-theme-"+(themes.includes(e.target.value)?e.target.value:"classic_white_lime"));}
    return;
  }
  if(e.target.matches('#profile-form [name="profile_banner_id"]')){
    document.querySelectorAll('#profile-form [name="profile_banner_id"]').forEach(r=>r.closest(".cosmetic-tile")?.classList.toggle("selected",r.checked));
    const banner=document.getElementById("xp-preview-banner");if(banner){banner.className="xp-preview-banner banner-"+e.target.value;banner.innerHTML=profileBannerLayer(e.target.value);}
    return;
  }
  if(e.target.matches('#profile-form [name="name_style_id"]')){
    document.querySelectorAll('#profile-form [name="name_style_id"]').forEach(r=>r.closest(".cosmetic-tile")?.classList.toggle("selected",r.checked));
    const name=document.getElementById("xp-preview-name");if(name){name.className="name-style-"+e.target.value;}
    return;
  }
  if(e.target.matches('#profile-form [name="avatar_id"]')){
    document.querySelectorAll('#profile-form [name="avatar_id"]').forEach(r=>r.closest(".cosmetic-tile")?.classList.toggle("selected",r.checked));
    const target=document.querySelector("#xp-preview-avatar .avatar-face");if(target)target.innerHTML=avatarVisual(e.target.value);
    return;
  }
  if(e.target.matches("[data-setting-group]")){
    const group=e.target.dataset.settingGroup,key=e.target.dataset.settingKey,pg=state.profile?.profile||{};
    const privacy={...(pg.privacy_settings||{})},notifications={...(pg.notification_settings||{})};
    if(group==="privacy")privacy[key]=e.target.checked;else notifications[key]=e.target.checked;
    const fb=await getFb();
    await fb.updateDoc(fb.doc(fb.db,"users",state.session.uid),{privacy_settings:privacy,notification_settings:notifications});
    toast("Settings saved.");await refresh();
  }
});

root.addEventListener("submit",async e=>{
  e.preventDefault();
  const f=e.target,fb=await getFb(),uid=state.session.uid;
  if(f.id==="profile-form"){
    const btn=f.querySelector('button[type="submit"]');
    if(btn){btn.disabled=true;btn.textContent="Saving…"}
    try{
      const p=state.profile?.profile||{};
      const tierOrder=["bronze","silver","gold","diamond","emerald"],currentTier=p.current_tier||"bronze",tierAllowed=t=>p.creator_badge===true||tierOrder.indexOf(currentTier)>=tierOrder.indexOf(t);
      const frameTier={bronze_basic:"bronze",silver_metallic:"silver",gold_radiant:"gold",diamond_frame:"diamond",emerald_crown:"emerald"};
      const themeTier={classic_white_lime:"bronze",mint_dew:"silver",ocean_sapphire:"silver",sunset_gold:"gold",rose_quartz:"gold",diamond_mint_cyan:"diamond",violet_dusk:"diamond",crimson_flare:"diamond",emerald_night:"emerald",graphite_aurora:"emerald"};
      const bannerTier={soft_mint_wave:"bronze",cyber_emerald_matrix:"silver",royal_gold_nebula:"gold",diamond_aurora:"diamond",obsidian_emerald:"emerald",royal_velvet:"gold"};
      const nameStyleTier={classic_forest:"bronze",silver_shimmer:"silver",royal_gold:"gold",diamond_king:"diamond",emerald_legend:"emerald"};

      const form=new FormData(f);
      const chosenFrame=String(form.get("equipped_frame_id")||p.equipped_frame_id||"bronze_basic");
      const chosenTheme=String(form.get("equipped_theme_id")||p.equipped_theme_id||"classic_white_lime");
      const chosenBanner=String(form.get("profile_banner_id")||p.profile_banner_id||"soft_mint_wave");
      const chosenNameStyle=String(form.get("name_style_id")||p.name_style_id||"classic_forest");

      const displayName=String(form.get("display_name")||p.display_name||"Leaf User").trim();
      if(displayName.length<3){toast("Display name must be at least 3 characters.");if(btn){btn.disabled=false;btn.textContent="Apply Changes"}return}
      const rawHandle=String(form.get("username")||p.username||"@leaf_user").trim().toLowerCase();
      const username=rawHandle.startsWith("@")?rawHandle:"@"+rawHandle;
      const featured=form.getAll("featured_badge_ids").map(String).slice(0,3);

      await fb.updateDoc(fb.doc(fb.db,"users",uid),{
        name:displayName,
        username,
        bio:String(form.get("bio")||"").trim(),
        avatar_id:String(form.get("avatar_id")||p.avatar_id||"leaf_striker"),
        equipped_frame_id:tierAllowed(frameTier[chosenFrame]||"bronze")?chosenFrame:(p.equipped_frame_id||"bronze_basic"),
        equipped_theme_id:tierAllowed(themeTier[chosenTheme]||"bronze")?chosenTheme:(p.equipped_theme_id||"classic_white_lime"),
        profile_banner_id:tierAllowed(bannerTier[chosenBanner]||"bronze")?chosenBanner:(p.profile_banner_id||"soft_mint_wave"),
        name_style_id:tierAllowed(nameStyleTier[chosenNameStyle]||"bronze")?chosenNameStyle:(p.name_style_id||"classic_forest"),
        featured_badge_ids:featured
      });
      if(state.profile?.profile){
        Object.assign(state.profile.profile,{
          display_name:displayName,
          username,
          bio:String(form.get("bio")||"").trim(),
          avatar_id:String(form.get("avatar_id")||p.avatar_id||"leaf_striker"),
          equipped_frame_id:tierAllowed(frameTier[chosenFrame]||"bronze")?chosenFrame:(p.equipped_frame_id||"bronze_basic"),
          equipped_theme_id:tierAllowed(themeTier[chosenTheme]||"bronze")?chosenTheme:(p.equipped_theme_id||"classic_white_lime"),
          profile_banner_id:tierAllowed(bannerTier[chosenBanner]||"bronze")?chosenBanner:(p.profile_banner_id||"soft_mint_wave"),
          name_style_id:tierAllowed(nameStyleTier[chosenNameStyle]||"bronze")?chosenNameStyle:(p.name_style_id||"classic_forest"),
          featured_badge_ids:featured
        });
      }
      if(state.data?.user)state.data.user.name=displayName;
      if(state.data?.rawUser)Object.assign(state.data.rawUser,{name:displayName,username,bio:String(form.get("bio")||"").trim()});
      state.modal="";
      render();
      toast("Profile saved!");
      refresh().catch(()=>{});
    }catch(err){
      toast(err.message);
      if(btn){btn.disabled=false;btn.textContent="Apply Changes"}
    }
  }
  else if(f.id==="bug-report-form"){
    const d=new FormData(f);
    await postAction("bug_report_submit",{subject:d.get("subject"),description:d.get("description")});
    f.reset();toast("Report submitted. Thank you!");navTo("settings");
  }
  else if(f.id==="suggestion-form"){
    const d=new FormData(f);
    await postAction("suggestion_submit",{title:d.get("title"),description:d.get("description")});
    f.reset();toast("Thank you! Your suggestion has been sent.");navTo("settings");
  }
  else if(f.id==="deletion-request-form"){
    const btn=f.querySelector('button[type="submit"]');
    if(btn){btn.disabled=true;btn.textContent="Submitting…";}
    try{
      const d=new FormData(f);
      await postAction("deletion_request_submit",{reason:d.get("reason"),explanation:d.get("explanation")});
      state.modal="";state.modalData=null;
      render();
      toast("Submitted! Deletion request sent for admin review.");
    }catch(err){
      toast(err?.message||"Could not submit deletion request.");
      if(btn){btn.disabled=false;btn.textContent="Submit Deletion Request";}
    }
  }
});

async function boot(){
  const finishSplash=()=>{const splash=document.getElementById("launch-splash");if(splash)splash.remove()};
  try{
    const fb=await getFb();
    fb.onAuthStateChanged(fb.auth,async user=>{
      if(!user){finishSplash();location.replace("/login.html");return}
      state.session=user;
      const payload=await loadFromFirestore(user.uid);
      if(!payload){finishSplash();location.replace("/login.html");return}
      state.data=payload;
      history.replaceState({leafEarn:true,leafIndex:0,view:"home",tab:"home"},"",location.pathname+location.search+"#home");
      const CURRENT_APP_VERSION_CODE=1;
      const upd=payload.settings?.app_update;
      const latestCode=Number(upd?.latest_version_code||0);
      if(upd&&latestCode>CURRENT_APP_VERSION_CODE){
        const dismissedVer=sessionStorage.getItem("leaf_dismissed_update_v");
        if(upd.force_update||dismissedVer!==String(latestCode)){
          state.modal="app-update";
          state.modalData=upd;
        }
      }
      render();
      finishSplash();
      startRealtimeNotificationListener(user.uid,fb);
      initNativeNotifications(user.uid,payload.rawUser,state.profile?.profile?.notification_settings);
    });
  }catch(e){root.innerHTML='<div class="loading">'+esc(e.message)+'</div>';finishSplash()}
}

boot();
})();
