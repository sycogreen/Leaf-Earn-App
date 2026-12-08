(() => {
"use strict";
const root = document.getElementById("app");

const hideExternalFloatingNode = node => {
  if (!node || node === root || node.id === "launch-splash" || node.nodeType !== 1) return;
  const tag = node.tagName?.toLowerCase(), id = String(node.id || ""), cls = typeof node.className === "string" ? node.className : "";
  if ((tag === "a" && (node.target === "_blank" || /hatchable/i.test(node.href || ""))) || /badge/i.test(id + " " + cls)) {
    node.style.setProperty("display", "none", "important");
  }
};
if (document.body) {
  Array.from(document.body.children).forEach(hideExternalFloatingNode);
  new MutationObserver(r => r.forEach(rec => rec.addedNodes.forEach(hideExternalFloatingNode))).observe(document.body, { childList: true });
}

try {
  const incoming = new URLSearchParams(location.search).get("ref");
  if (incoming && /^[A-Z0-9_-]{3,16}$/i.test(incoming.trim())) localStorage.setItem("leaf_pending_referral_code", incoming.trim().toUpperCase());
} catch (e) {}

const state = {
  session: null, data: null, profile: null, publicProfile: null, publicProfileUsername: "", publicProfileCache: new Map(),
  view: "home", tab: "home", leader: null, modal: "", modalData: null, busy: false,
  walletMethod: "google_play", walletHistoryFilter: "all", telegramReady: false,
  currentRotation: Number(localStorage.getItem("leaf_spin_current_rotation") || 0) || 0,
  userSearchQuery: "", userSearchResults: [], userSearchOpen: false, profileBadgeTab: "achievements",
  redemptionSubmitting: false, redemptionError: "", spinInProgress: false
};

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = v => Number(v || 0).toLocaleString("en-IN");
const compactCoins = v => { const n = Number(v || 0); if (n >= 10000000) return (n / 10000000).toFixed(2) + " Cr"; if (n >= 1000000) return (n / 1000000).toFixed(2) + "M"; if (n >= 100000) return (n / 100000).toFixed(2) + "L"; if (n >= 10000) return (n / 1000).toFixed(1) + "K"; return num(n); };
const date = v => v ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
const time = v => v ? new Date(v).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

function leafIconMarkup(className = "") {
  return '<img class="' + esc(className) + ' leaf-vector-icon" src="/assets/leaf-icon-custom.png" alt="Leaf" width="64" height="64" loading="eager">';
}

function toast(message) {
  const el = document.querySelector(".toast");
  if (el) el.remove();
  const d = document.createElement("div");
  d.className = "toast";
  d.textContent = String(message || "Done");
  document.body.append(d);
  setTimeout(() => d.remove(), 2800);
}

const CHECKIN_REWARDS = [10, 15, 20, 25, 30, 40, 100];
const SPIN_POOL = [{ coins: 1, weight: 35 }, { coins: 5, weight: 30 }, { coins: 10, weight: 20 }, { coins: 15, weight: 10 }, { coins: 20, weight: 4 }, { coins: 30, weight: 1 }];
const DEFAULT_PACKAGES = [
  { id: 1, payment_method: "google_play", value_inr: 15, coins_required: 1500, active: true, inventory_count: null },
  { id: 2, payment_method: "google_play", value_inr: 30, coins_required: 3000, active: true, inventory_count: null },
  { id: 3, payment_method: "google_play", value_inr: 50, coins_required: 5000, active: true, inventory_count: null },
  { id: 4, payment_method: "google_play", value_inr: 100, coins_required: 10000, active: true, inventory_count: null },
  { id: 5, payment_method: "upi", value_inr: 10, coins_required: 1000, active: true, inventory_count: null },
  { id: 6, payment_method: "upi", value_inr: 50, coins_required: 5000, active: true, inventory_count: null },
  { id: 7, payment_method: "upi", value_inr: 100, coins_required: 10000, active: true, inventory_count: null }
];

const BADGE_DEFS = [
  { id: "streak_master", name: "Streak Master", thresholds: [3, 7, 30], titles: ["Seedling", "Rooted", "Evergreen"] },
  { id: "active_legend", name: "Active Legend", thresholds: [5, 15, 45], titles: ["Regular", "Dedicated", "Unstoppable"] },
  { id: "spin_virtuoso", name: "Spin Virtuoso", thresholds: [5, 25, 100], titles: ["Spinner", "Wheel Pro", "Fortune Master"] },
  { id: "scratch_artist", name: "Scratch Artist", thresholds: [5, 25, 100], titles: ["Scratcher", "Card Sharp", "Golden Touch"] },
  { id: "brainiac", name: "Brainiac", thresholds: [5, 25, 100], titles: ["Thinker", "Scholar", "Math Genius"] },
  { id: "mystery_seeker", name: "Mystery Seeker", thresholds: [1, 5, 15], titles: ["Opener", "Explorer", "Vault Hunter"] },
  { id: "squad_builder", name: "Squad Builder", thresholds: [1, 5, 15], titles: ["Recruiter", "Leader", "Community Titan"] },
  { id: "vault_wealth", name: "Vault & Wealth", thresholds: [500, 2500, 10000], titles: ["Saver", "Collector", "Leaf Tycoon"] }
];

const STARTER_AVATAR_META = {
  leaf_striker: { name: "Leaf Striker" }, neon_visor: { name: "Neon Visor" }, pitch_ace: { name: "Pitch Ace" },
  shadow_leaf: { name: "Shadow Leaf" }, beat_drop: { name: "Beat Drop" }, emerald_blade: { name: "Emerald Blade" },
  sky_scout: { name: "Sky Scout" }, pixel_queen: { name: "Pixel Queen" }, mint_spark: { name: "Mint Spark" }
};
const avatarVisual = id => {
  const key = STARTER_AVATAR_META[id] ? id : "leaf_striker";
  return `<span class="starter-avatar-art starter-avatar-${key}" role="img" aria-label="${esc(STARTER_AVATAR_META[key].name)}"></span>`;
};
const socialAvatar = p => avatarVisual(p?.avatar_id || "leaf_striker");
const PROFILE_BANNER_IMAGES = {
  obsidian_emerald: "https://i.ibb.co/bgS5yrbq/1795667835163.png",
  diamond_aurora: "https://i.ibb.co/x8tQgQv4/1795667856660.png",
  royal_velvet: "https://i.ibb.co/jv3XLsRX/1795667875427.png"
};
const profileBannerLayer = (id, lazy = false) => {
  const src = PROFILE_BANNER_IMAGES[String(id || "")];
  return src ? `<img class="profile-banner-image" src="${src}" alt="" loading="${lazy ? "lazy" : "eager"}">` : "";
};
const CREATOR_BADGE_IMAGE_URL = "https://i.ibb.co/Wp30YhZT/1795599530081.png";
const creatorBadgeImage = (cls = "") => `<img class="creator-badge-image ${cls}" src="${CREATOR_BADGE_IMAGE_URL}" alt="Verified Creator">`;

function badgeSprite(id, tier = 0, locked = false) {
  const key = String(id || "").replace(/^secret_/, "");
  if (key === "creator_badge") return `<span class="leaf-badge-wrap creator-badge-art ${locked ? "is-locked" : ""}">${creatorBadgeImage()}</span>`;
  const n = Math.max(0, Math.min(3, Number(tier) || 0)), roman = { 1: "I", 2: "II", 3: "III" };
  return `<span class="leaf-badge-wrap ${n ? "tiered tier-" + n : ""} ${locked ? "is-locked" : ""}"><span class="leaf-badge-sprite badge-art-${esc(key)}"></span>${locked ? '<i class="badge-lock">🔒</i>' : n ? `<i class="badge-tier-pill">${roman[n]}</i>` : ""}</span>`;
}
const secretBadgeSprite = (id, open) => open ? badgeSprite(id, 0, false) : '<span class="leaf-badge-wrap secret-hidden"><span class="secret-question">?</span><i class="badge-lock">🔒</i></span>';
const prettyBadgeName = id => String(id || "").replace(/^secret_/, "").replaceAll("_", " ").replace(/\w/g, x => x.toUpperCase());

function AvatarWithFrame(p = {}, size = 40) {
  const n = Math.max(1, Number(size) || 40);
  const frameMap = { bronze_basic: "bronze", silver_metallic: "silver", gold_radiant: "gold", diamond_frame: "diamond", emerald_crown: "emerald" };
  const frame = String(p.frame_class || p.current_tier || frameMap[p.equipped_frame_id] || "bronze").replace(/[^a-z]/g, "");
  return `<span class="avatar-with-frame social-mini-avatar xp-avatar-frame tier-frame-${esc(frame)} sprite-frame sprite-frame-${esc(frame)}" style="position:relative;width:${n}px;height:${n}px;min-width:${n}px;min-height:${n}px;flex:0 0 ${n}px;border-radius:50%;overflow:hidden;--avatar-icon-size:${Math.round(n * 0.55)}px"><span class="avatar-face">${socialAvatar(p)}</span></span>`;
}

function generateMathQuestion(seq) {
  const a = Math.floor(Math.random() * 25) + 5, b = Math.floor(Math.random() * 20) + 3, ans = a + b;
  const arr = Array.from(new Set([ans, ans + 2, ans - 1, ans + 5])).sort(() => Math.random() - 0.5);
  return { id: Date.now(), sequence: seq, question: `What is ${a} + ${b}?`, options: arr.map(String), correct_index: arr.indexOf(ans), attempted: false, is_correct: false };
}

function getFb() {
  return new Promise((resolve, reject) => {
    if (window.LeafFirebase) return resolve(window.LeafFirebase);
    let tries = 0;
    const t = setInterval(() => {
      if (window.LeafFirebase) { clearInterval(t); resolve(window.LeafFirebase); }
      else if (++tries > 40) { clearInterval(t); reject(new Error("Firebase SDK failed to load.")); }
    }, 100);
  });
}

function computeTier(xp) {
  if (xp >= 10000) return "emerald";
  if (xp >= 5000) return "diamond";
  if (xp >= 2000) return "gold";
  if (xp >= 500) return "silver";
  return "bronze";
}

async function loadUserDataFromFirestore(uid) {
  const fb = await getFb();
  const userRef = fb.doc(fb.db, "users", uid);
  const snap = await fb.getDoc(userRef);
  if (!snap.exists()) return null;

  const u = snap.data(), today = todayIST();
  const updates = {};
  if (u.spin_date !== today) { u.spin_used = 0; updates.spin_date = today; updates.spin_used = 0; }
  if (u.scratch_date !== today) { u.scratch_used = 0; updates.scratch_date = today; updates.scratch_used = 0; }
  if (u.ads_date !== today) { u.ads_used = 0; updates.ads_date = today; updates.ads_used = 0; }
  if (u.seed_date !== today) { u.seed_count = 0; u.mystery_claimed = false; updates.seed_date = today; updates.seed_count = 0; updates.mystery_claimed = false; }
  if (Object.keys(updates).length) await fb.updateDoc(userRef, updates).catch(() => {});

  const [txSnap, redSnap, refSnap, annSnap] = await Promise.all([
    fb.getDocs(fb.query(fb.collection(fb.db, "users", uid, "transactions"), fb.orderBy("created_at", "desc"), fb.limit(25))).catch(() => ({ docs: [] })),
    fb.getDocs(fb.query(fb.collection(fb.db, "redemptions"), fb.where("uid", "==", uid))).catch(() => ({ docs: [] })),
    fb.getDocs(fb.query(fb.collection(fb.db, "referrals"), fb.where("referrer_uid", "==", uid))).catch(() => ({ docs: [] })),
    fb.getDocs(fb.query(fb.collection(fb.db, "announcements"), fb.orderBy("created_at", "desc"), fb.limit(10))).catch(() => ({ docs: [] }))
  ]);

  const transactions = txSnap.docs.map(d => ({ id: d.id, description: d.data().title, ...d.data() }));
  const redemptions = redSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const referrals = refSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const notifications = annSnap.docs.map(d => ({ id: d.id, title: d.data().title, body: d.data().body, created_at: d.data().created_at, is_read: false }));

  const xp = Number(u.xp || u.lifetime_earned || 0);
  const currentTier = computeTier(xp);
  const qualifiedRefs = referrals.filter(r => r.status === "rewarded" || Number(r.checkin_days || 0) >= 3).length;

  const badgeProgress = {
    streak_master: Number(u.streak || 0),
    active_legend: Number(u.streak || 0),
    spin_virtuoso: Number(u.total_spins || u.spin_used || 0),
    scratch_artist: Number(u.total_scratches || u.scratch_used || 0),
    brainiac: Number(u.total_quizzes || u.seed_count || 0),
    mystery_seeker: Number(u.total_mystery || (u.mystery_claimed ? 1 : 0)),
    squad_builder: qualifiedRefs,
    vault_wealth: Number(u.lifetime_earned || 0)
  };
  const badges = BADGE_DEFS.map(def => {
    const val = badgeProgress[def.id] || 0;
    const tierNo = val >= def.thresholds[2] ? 3 : val >= def.thresholds[1] ? 2 : val >= def.thresholds[0] ? 1 : 0;
    return { badge_family_id: def.id, current_tier: tierNo, progress_value: val };
  });
  badges.push({ badge_family_id: "secret_first_sprout", current_tier: 1, progress_value: 100 });
  if (currentTier === "emerald") badges.push({ badge_family_id: "secret_emerald_legend", current_tier: 1, progress_value: 100 });

  state.profile = {
    account: { email: u.email, created_at: u.created_at },
    profile: {
      display_name: u.name || "Leaf User", username: u.username || "@leaf_user", bio: u.bio || "",
      avatar_id: u.avatar_id || "leaf_striker", equipped_theme_id: u.equipped_theme_id || "classic_white_lime",
      equipped_frame_id: u.equipped_frame_id || "bronze_basic", profile_banner_id: u.profile_banner_id || "soft_mint_wave",
      name_style_id: u.name_style_id || "classic_forest", current_tier: currentTier,
      creator_badge: !!u.is_verified_creator, followers: Number(u.followers || 0), following: Number(u.following || 0),
      featured_badge_ids: Array.isArray(u.featured_badge_ids) ? u.featured_badge_ids : []
    },
    stats: { lifetime_xp: xp, current_streak: Number(u.streak || 0) },
    badges, badge_definitions: BADGE_DEFS
  };

  const currentQuiz = state.data?.quizzes?.[0] || generateMathQuestion((u.seed_count || 0) + 1);
  return {
    user: { id: uid, name: u.name, email: u.email, referral_code: u.referral_code, age_verified: true, telegram_joined: !!u.telegram_joined, equipped_theme_id: u.equipped_theme_id || "classic_white_lime", preferences: {} },
    wallet: { balance: Number(u.coins || 0), lifetime_earned: Number(u.lifetime_earned || 0) },
    current_streak: Number(u.streak || 0),
    today: { checkin_claimed: u.last_checkin_date === today, spin_used: Number(u.spin_used || 0), scratch_used: Number(u.scratch_used || 0), ads_used: Number(u.ads_used || 0) },
    engagement: { seed_count: Number(u.seed_count || 0), mystery_claimed: !!u.mystery_claimed },
    settings: { checkin_rewards: CHECKIN_REWARDS, upi_payouts_enabled: true, cpx_surveys_enabled: true, mystery_box: { required_seeds: 11 } },
    packages: DEFAULT_PACKAGES, transactions, redemptions, referrals, notifications, unread_notifications: notifications.length,
    quizzes: Number(u.seed_count || 0) >= 11 ? [] : [currentQuiz],
    achievements: [
      { key: "coins_500", kind: "coins", goal: 500, progress: Number(u.lifetime_earned || 0), reward: 50, claimed: !!u.ach_coins_500 },
      { key: "coins_2500", kind: "coins", goal: 2500, progress: Number(u.lifetime_earned || 0), reward: 200, claimed: !!u.ach_coins_2500 },
      { key: "coins_10000", kind: "coins", goal: 10000, progress: Number(u.lifetime_earned || 0), reward: 800, claimed: !!u.ach_coins_10000 },
      { key: "ref_3", kind: "referrals", goal: 3, progress: qualifiedRefs, reward: 100, claimed: !!u.ach_ref_3 },
      { key: "ref_10", kind: "referrals", goal: 10, progress: qualifiedRefs, reward: 400, claimed: !!u.ach_ref_10 }
    ]
  };
}

async function refresh() {
  if (!state.session?.uid) return;
  const fresh = await loadUserDataFromFirestore(state.session.uid);
  if (fresh) { state.data = fresh; render(); }
}

async function postAction(action, extra = {}) {
  if (state.busy) return null;
  state.busy = true;
  try {
    const fb = await getFb(), uid = state.session.uid, userRef = fb.doc(fb.db, "users", uid), today = todayIST();
    const recordTx = async (title, amount) => fb.addDoc(fb.collection(fb.db, "users", uid, "transactions"), { title, amount, status: "completed", created_at: new Date().toISOString() });

    if (action === "claim_daily") {
      if (state.data.today.checkin_claimed) throw new Error("Already claimed today.");
      const nextStreak = (state.data.current_streak || 0) + 1, reward = CHECKIN_REWARDS[(nextStreak - 1) % 7];
      await fb.updateDoc(userRef, { coins: fb.increment(reward), lifetime_earned: fb.increment(reward), xp: fb.increment(reward), streak: nextStreak, last_checkin_date: today });
      await recordTx(`Daily Check-in (Day ${nextStreak})`, reward);
      return { ok: true, reward };
    }
    if (action === "spin") {
      if (state.data.today.spin_used >= 5) throw new Error("Daily spins complete.");
      const totalW = SPIN_POOL.reduce((s, x) => s + x.weight, 0);
      let r = Math.random() * totalW, won = 1;
      for (const item of SPIN_POOL) if ((r -= item.weight) <= 0) { won = item.coins; break; }
      await fb.updateDoc(userRef, { coins: fb.increment(won), lifetime_earned: fb.increment(won), xp: fb.increment(won), spin_date: today, spin_used: fb.increment(1), total_spins: fb.increment(1) });
      await recordTx("Spin & Win Reward", won);
      return { ok: true, credited: true, coins: won };
    }
    if (action === "scratch") {
      if (state.data.today.scratch_used >= 5) throw new Error("All cards used today.");
      const pool = [2, 5, 8, 12, 15, 25], won = pool[Math.floor(Math.random() * pool.length)];
      await fb.updateDoc(userRef, { coins: fb.increment(won), lifetime_earned: fb.increment(won), xp: fb.increment(won), scratch_date: today, scratch_used: fb.increment(1), total_scratches: fb.increment(1) });
      await recordTx("Scratch Card Reward", won);
      return { ok: true, coins: won };
    }
    if (action === "quiz_answer") {
      const q = state.data.quizzes[0];
      if (!q) throw new Error("No active question.");
      if (Number(extra.answer_index) === Number(q.correct_index)) { q.attempted = true; q.is_correct = true; return { ok: true, correct: true }; }
      state.data.quizzes = [generateMathQuestion((state.data.engagement.seed_count || 0) + 1)];
      return { ok: true, correct: false };
    }
    if (action === "seed_claim") {
      const nextSeed = Math.min(11, (state.data.engagement.seed_count || 0) + 1);
      await fb.updateDoc(userRef, { seed_date: today, seed_count: nextSeed, total_quizzes: fb.increment(1), xp: fb.increment(5) });
      state.data.quizzes = nextSeed >= 11 ? [] : [generateMathQuestion(nextSeed + 1)];
      return { ok: true, seed_count: nextSeed };
    }
    if (action === "mystery_box") {
      if (state.data.engagement.seed_count < 11) throw new Error("Collect 11 leaves first.");
      if (state.data.engagement.mystery_claimed) throw new Error("Already opened today.");
      const reward = Math.floor(Math.random() * 86) + 15;
      await fb.updateDoc(userRef, { coins: fb.increment(reward), lifetime_earned: fb.increment(reward), xp: fb.increment(reward), mystery_claimed: true, total_mystery: fb.increment(1) });
      await recordTx("Daily Mystery Box Reward", reward);
      return { ok: true, reward };
    }
    if (action === "promo_redeem") {
      const code = String(extra.code || "").trim().toUpperCase();
      if (!code) throw new Error("Enter a promo code.");
      const promoSnap = await fb.getDoc(fb.doc(fb.db, "promo_codes", code));
      if (!promoSnap.exists() || !promoSnap.data().active) throw new Error("Invalid or expired promo code.");
      const usedRef = fb.doc(fb.db, "users", uid, "used_promos", code);
      if ((await fb.getDoc(usedRef)).exists()) throw new Error("Promo code already used.");
      const reward = Number(promoSnap.data().reward || 20);
      await fb.setDoc(usedRef, { used_at: new Date().toISOString() });
      await fb.updateDoc(userRef, { coins: fb.increment(reward), lifetime_earned: fb.increment(reward) });
      await recordTx(`Promo Code (${code})`, reward);
      return { ok: true, reward };
    }
    if (action === "telegram_claim") {
      if (state.data.user.telegram_joined) throw new Error("Already claimed.");
      await fb.updateDoc(userRef, { telegram_joined: true, coins: fb.increment(10), lifetime_earned: fb.increment(10) });
      await recordTx("Telegram Community Bonus", 10);
      return { ok: true, reward: 10 };
    }
    if (action === "achievement_claim") {
      const ach = state.data.achievements.find(a => a.key === extra.achievement_key);
      if (!ach || ach.claimed || ach.progress < ach.goal) throw new Error("Not eligible yet.");
      await fb.updateDoc(userRef, { [`ach_${ach.key}`]: true, coins: fb.increment(ach.reward), lifetime_earned: fb.increment(ach.reward) });
      await recordTx("Achievement Milestone Bonus", ach.reward);
      return { ok: true, reward: ach.reward };
    }
    return { ok: true };
  } finally { state.busy = false; }
}

const themeTokens = {
  forest: { primary: "#15803D", dark: "#14532D", tint: "#F0FDF4", sage: "#86B99A", cream: "#F7FCF8", ink: "#173322" },
  classic_white_lime: { primary: "#397A35", dark: "#244B35", tint: "#E6EDE1", sage: "#91A98B", cream: "#F8F6ED", ink: "#17291E" },
  mint_dew: { primary: "#16866B", dark: "#105B4B", tint: "#DFF7ED", sage: "#69B99A", cream: "#F2FCF7", ink: "#124B3C" },
  sunset_gold: { primary: "#B7791F", dark: "#704718", tint: "#FFF0CF", sage: "#D8A84B", cream: "#FFFAF1", ink: "#633C12" },
  diamond_mint_cyan: { primary: "#087E9A", dark: "#17445C", tint: "#DDF7FC", sage: "#83CBD8", cream: "#F4FCFF", ink: "#17445C" },
  emerald_night: { primary: "#087346", dark: "#103E2B", tint: "#D5F0DF", sage: "#247B51", cream: "#F3FBF5", ink: "#103E2B" },
  ocean_sapphire: { primary: "#1463A5", dark: "#123A63", tint: "#E2F1FF", sage: "#77B7E8", cream: "#F5FAFF", ink: "#163B5C" },
  rose_quartz: { primary: "#B85D78", dark: "#71364D", tint: "#FCE8EF", sage: "#D99AAF", cream: "#FFF7FA", ink: "#552B3C" },
  violet_dusk: { primary: "#7040B8", dark: "#3B1F6E", tint: "#F1EAFE", sage: "#A78BFA", cream: "#FAF8FF", ink: "#2F2050" }
};
function applyTheme() {
  const key = state.profile?.profile?.equipped_theme_id || "classic_white_lime";
  const t = themeTokens[key] || themeTokens.classic_white_lime, s = document.documentElement.style;
  s.setProperty("--forest", t.primary); s.setProperty("--forest-dark", t.dark); s.setProperty("--tint", t.tint);
  s.setProperty("--sage", t.sage); s.setProperty("--cream", t.cream); s.setProperty("--ink", t.ink);
  s.setProperty("--theme-primary", t.primary); s.setProperty("--theme-dark", t.dark); s.setProperty("--theme-tint", t.tint);
  document.body.dataset.theme = key;
}

const navItems = [["home", "home", "Home"], ["wallet", "wallet", "Wallet"], ["leaderboard", "leaderboard", "Leaderboard"], ["refer", "refer", "Refer"], ["profile", "profile", "Profile"]];
const icon = n => ({ home: '<svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>', wallet: '<svg viewBox="0 0 24 24"><path d="M4 6h15a2 2 0 0 1 2 2v11H4a2 2 0 0 1-2-2V6a3 3 0 0 1 3-3h13"/><path d="M16 12h5"/></svg>', leaderboard: '<svg viewBox="0 0 24 24"><path d="M8 20h8M12 3v17M6 7h12l-1 6H7zM4 20h16"/></svg>', refer: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c.3-3.5 2.2-5.5 5.5-5.5s5.2 2 5.5 5.5"/></svg>', profile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3-6 8-6s8 2 8 6"/></svg>', notification: '<svg viewBox="0 0 24 24"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>', scratch: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 16 4-5 3 3 3-5"/></svg>', trophy: '<svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/></svg>' })[n] || '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>';
const featureIcon = n => ({ spin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3v6m9 3h-6m-3 9v-6m-9-3h6"/><circle cx="12" cy="12" r="2"/></svg>', leaderboard: '<svg viewBox="0 0 24 24"><path d="M4 20h16M7 16V9h3v7m2 0V4h3v12m2 0v-5h3v5"/></svg>', google_play: '<svg viewBox="0 0 32 32"><path fill="#34A853" d="M4 3.8v24.4c0 .8.9 1.3 1.6.8L20 16 5.6 3c-.7-.6-1.6 0-1.6.8Z"/><path fill="#4285F4" d="m20 16 5.3-4.8L7 1.2 20 16Z"/><path fill="#FBBC04" d="m20 16 5.3 4.8L7 30.8 20 16Z"/><path fill="#EA4335" d="m25.3 11.2 4.1 2.4c1.1.7 1.1 2.3 0 3l-4.1 2.4L20 16l5.3-4.8Z"/></svg>', upi: '<svg viewBox="0 0 32 32"><path d="M4 9h18l-4-4m4 4-4 4" fill="none" stroke="#F28C28" stroke-width="3" stroke-linecap="round"/><path d="M28 23H10l4 4m-4-4 4-4" fill="none" stroke="#138A52" stroke-width="3" stroke-linecap="round"/></svg>' })[n] || icon(n);

function navTo(view) { state.view = view; if (navItems.some(x => x[0] === view)) state.tab = view; state.modal = ""; render(); if (view === "leaderboard") loadLeaderboard(); }
function setTab(tab) { navTo(tab); }

async function loadLeaderboard() {
  try {
    const fb = await getFb();
    const q = fb.query(fb.collection(fb.db, "users"), fb.orderBy("lifetime_earned", "desc"), fb.limit(50));
    const snap = await fb.getDocs(q);
    const entries = snap.docs.map((d, idx) => {
      const u = d.data();
      return {
        rank: idx + 1, profile_user_id: d.id, display_name: u.name || "Leaf User", profile_username: u.username || "@leaf_user",
        weekly_coins: Number(u.lifetime_earned || 0), avatar_id: u.avatar_id || "leaf_striker",
        frame_class: ({ bronze_basic: "bronze", silver_metallic: "silver", gold_radiant: "gold", diamond_frame: "diamond", emerald_crown: "emerald" })[u.equipped_frame_id] || computeTier(u.xp || u.lifetime_earned || 0),
        tier: computeTier(u.xp || u.lifetime_earned || 0), name_style_id: u.name_style_id || "classic_forest",
        creator_badge: !!u.is_verified_creator, is_me: d.id === state.session?.uid
      };
    });
    const endOfWeek = new Date(); endOfWeek.setDate(endOfWeek.getDate() + (7 - endOfWeek.getDay()));
    state.leader = { ends_at: endOfWeek.toISOString(), total: entries.length, entries };
    if (state.view === "leaderboard") render();
  } catch (e) {}
}

function header() {
  const d = state.data, inner = !navItems.some(x => x[0] === state.view);
  return `<header class="topbar"><div style="display:flex;align-items:center;gap:10px">${inner ? '<button class="icon-btn" data-action="back">‹</button>' : ''}<button type="button" class="brand brand-home" data-action="brand-home"><img class="brand-full-logo" src="/assets/leaf-earn-brand.webp" alt="Leaf Earn" width="36" height="36"><span>Leaf Earn</span></button></div><div class="top-actions"><button class="coin-pill coin-pill-button" data-tab="wallet" type="button"><span class="coin-icon"><img src="/assets/leaf-coin.webp" alt=""></span><span class="coin-compact">${compactCoins(d.wallet.balance)}</span><small>COINS</small></button><button class="icon-btn" data-action="notifications">${icon("notification")}${d.unread_notifications ? '<i class="dot"></i>' : ''}</button></div></header>`;
}
function bottom() {
  const profile = state.profile?.profile || { avatar_id: "leaf_striker" };
  return `<nav class="bottom-nav">${navItems.map(([id, ico, label]) => `<button class="nav-item ${state.tab === id ? "active" : ""}" data-tab="${id}"><span>${id === "profile" ? `<span class="nav-profile-avatar">${socialAvatar(profile)}</span>` : featureIcon(ico)}</span>${label}</button>`).join("")}</nav>`;
}
const screenTitle = (title, sub = "") => `<div class="screen-title"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>`;
const activityList = rows => !rows?.length ? '<div class="empty">◌<b>No activity yet</b>Your coin activity will appear here.</div>' : `<div class="activity-list">${rows.map(t => `<div class="activity-row"><div class="activity-label"><div><strong>${esc(t.description || t.title || "Coin activity")}</strong><small>${time(t.created_at)} · ${esc(t.status || "completed")}</small></div></div><span class="${t.amount < 0 ? "amount-minus" : "amount-plus"}"><img class="coin-ledger-icon" src="/assets/leaf-coin.webp" alt="" width="16" height="16">${t.amount > 0 ? "+" : ""}${num(t.amount)}</span></div>`).join("")}</div>`;

function renderHome() {
  const d = state.data, streak = d.current_streak || 0;
  const nextPkg = [...d.packages].filter(p => p.coins_required > d.wallet.balance).sort((a, b) => a.coins_required - b.coins_required)[0];
  const target = nextPkg?.coins_required || 1500, remaining = Math.max(0, target - d.wallet.balance), progress = Math.min(100, (d.wallet.balance / target) * 100);
  const spinLeft = Math.max(0, 5 - d.today.spin_used), scratchLeft = Math.max(0, 5 - d.today.scratch_used);

  return `<div class="greeting"><h1>Hello, ${esc(d.user.name)}</h1></div>
  <section class="hero home-hero-compact"><div class="home-hero-layout"><div class="hero-copy"><div class="home-hero-streak">🔥 ${streak} day streak</div><h2>Daily Rewards &amp; Streaks</h2><p>Check in daily, climb the leaderboard &amp; unlock gift cards.</p><button class="btn btn-light ${d.today.checkin_claimed ? "hero-reward-claimed" : ""}" data-action="open" data-screen="checkin">${d.today.checkin_claimed ? "Today's reward claimed ✓" : "Claim Daily Reward"}</button><div class="contest-home-badge" data-action="open" data-screen="leaderboard">🏆 Weekly Contest · Win up to 800 Coins</div></div><div class="home-hero-gift"><span class="home-hero-gift-emoji">🎁</span></div></div></section>
  <section class="goal-strip goal-strip-link" data-tab="wallet"><div class="goal-top"><span>YOUR NEXT REWARD</span><b>${remaining ? num(remaining) + " coins to go" : "Reward goal reached"}</b></div><div class="goal-track"><i style="width:${progress}%"></i></div><small>Next milestone: ₹${num(nextPkg?.value_inr || 15)} · ${num(target)} coins</small></section>
  <div class="section-head"><div><h2>Ways to earn</h2></div></div>
  <div class="earn-grid home-earn-grid">
    <button class="earn-card" data-action="open" data-screen="spin"><span class="earn-icon">${featureIcon("spin")}</span><strong>Spin & Win</strong><small>A little luck, five times daily</small><span class="reward">${spinLeft} tries left · ${spinLeft ? "Available" : "Done"}</span></button>
    <button class="earn-card" data-action="open" data-screen="scratch"><span class="earn-icon">${icon("scratch")}</span><strong>Scratch & Win</strong><small>Reveal your reward</small><span class="reward">${scratchLeft} cards left · ${scratchLeft ? "Available" : "Done"}</span></button>
  </div>
  <section class="home-discovery-section"><div class="section-head"><div><h2>📊 Top Surveys &amp; Milestones</h2></div></div><div class="home-discovery-track">
    <button type="button" class="home-discovery-card" data-action="open" data-screen="surveys"><span class="home-discovery-media"><span class="home-discovery-icon">📊</span></span><strong>CPX Research</strong><span class="home-discovery-meta"><small>Survey Wall</small><b>Earn coins</b></span></button>
    <button type="button" class="home-discovery-card" data-action="open" data-screen="achievements"><span class="home-discovery-media"><span class="home-discovery-icon">🏆</span></span><strong>Achievements</strong><span class="home-discovery-meta"><small>Milestones</small><b>Bonus coins</b></span></button>
  </div></section>
  <section class="panel seed-box-card"><div class="seed-box-top"><div><div class="eyebrow">DAILY BONUS</div><h2>Daily Mystery Box</h2><p>Collect 11 leaves from quiz answers to unlock a surprise.</p></div><div class="seed-treasure">🎁</div></div><div class="seed-progress-label"><b>${d.engagement.seed_count} / 11 Leaves Collected</b><span>${d.engagement.mystery_claimed ? "Opened today" : d.engagement.seed_count >= 11 ? "Ready to open" : "Keep answering quizzes"}</span></div><div class="seed-track"><i style="width:${Math.min(100, (d.engagement.seed_count / 11) * 100)}%"></i></div><div class="seed-dots">${Array.from({ length: 11 }, (_, i) => '<i class="' + (i < d.engagement.seed_count ? "filled" : "") + '">' + leafIconMarkup("home-leaf-node-icon") + '</i>').join("")}</div><button class="btn" data-action="${d.engagement.seed_count >= 11 ? "mystery-box" : "quiz"}" ${d.engagement.mystery_claimed ? "disabled" : ""}>${d.engagement.mystery_claimed ? "Mystery Box opened today" : d.engagement.seed_count >= 11 ? "Unlock Daily Mystery Box →" : "Collect all 11 leaves to unlock"}</button></section>
  <section class="panel promo-entry home-promo-entry"><div class="eyebrow">BONUS COINS</div><h3>Redeem Promo Code</h3><div class="field"><input id="promo-code-input" maxlength="32" placeholder="Enter your promo code" autocapitalize="characters"></div><button class="btn" data-action="promo-apply">Apply code</button></section>
  <div class="section-head home-community-heading"><div><h2>Community bonus</h2></div></div>
  <div class="home-community-list"><div class="home-community-row"><div class="home-community-name"><span class="home-telegram-icon"><svg viewBox="0 0 24 24"><path d="M21.7 3.4 18.5 20c-.24 1.17-.9 1.46-1.82.91l-5.04-3.72-2.43 2.34c-.27.27-.5.5-1.02.5l.36-5.13 9.34-8.44c.41-.36-.09-.56-.63-.2L5.72 13.42.77 11.87c-1.08-.34-1.1-1.08.23-1.6L20.36 2.8c.9-.34 1.68.2 1.34.6Z" fill="currentColor"/></svg></span><strong>Join Telegram</strong></div>${d.user.telegram_joined ? '<button class="btn btn-sm" data-action="telegram-join">Joined ✓</button>' : state.telegramReady ? '<button class="btn btn-sm" data-action="telegram-claim">+ 🪙 10 coins</button>' : '<button class="btn btn-sm" data-action="telegram-open">+ 🪙 10 coins</button>'}</div></div>`;
}

function renderWallet() {
  const d = state.data, method = state.walletMethod || "google_play", upi = method === "upi";
  return `<section class="wallet-hero wallet-hero-stacked"><div class="wallet-balance-copy"><div class="eyebrow">AVAILABLE BALANCE</div><div class="wallet-total"><img class="wallet-balance-coin" src="/assets/leaf-coin.webp" alt="" width="38" height="38"><strong>${num(d.wallet.balance)}</strong></div><p>Gold Leaf Coins</p></div><div class="wallet-coin-stack"><span class="wallet-stack-coin coin-back"><img src="/assets/leaf-coin.webp" alt=""></span><span class="wallet-stack-coin coin-mid"><img src="/assets/leaf-coin.webp" alt=""></span><span class="wallet-stack-coin coin-front"><img src="/assets/leaf-coin.webp" alt=""></span></div></section>
  <div class="wallet-history-actions"><button type="button" class="wallet-history-action" data-action="wallet-history-open" data-history="withdrawals"><span class="wallet-history-action-copy"><strong>Withdrawal History</strong><small>Gift card &amp; UPI requests</small></span><span>›</span></button><button type="button" class="wallet-history-action" data-action="wallet-history-open" data-history="coins"><span class="wallet-history-action-copy"><strong>Coin History</strong><small>Latest 25 transactions</small></span><span>›</span></button></div>
  <div class="payout-switch"><button data-action="wallet-method" data-method="google_play" class="${!upi ? "active" : ""}">${featureIcon("google_play")} Google Play</button><button data-action="wallet-method" data-method="upi" class="${upi ? "active" : ""}">${featureIcon("upi")} UPI transfer</button></div>
  <div class="package-grid">${d.packages.filter(p => p.payment_method === method).map(p => `<article class="package-card gift-package"><div class="gift-banner ${upi ? "upi-banner" : "play-banner"}">${upi ? featureIcon("upi") : featureIcon("google_play")}<div><strong>${upi ? "Instant UPI Transfer" : "Google Play Gift Card"}</strong><small>${upi ? "Direct bank transfer" : "Redeem with Google Play code"}</small></div></div><div class="value">₹${num(p.value_inr)}</div><div class="coins-cost"><img class="coin-ledger-icon" src="/assets/leaf-coin.webp" alt="" width="18" height="18"> ${num(p.coins_required)} coins</div><button class="btn ${d.wallet.balance < p.coins_required ? "btn-line" : ""}" data-action="redeem" data-id="${p.id}" ${d.wallet.balance < p.coins_required ? "disabled" : ""}>${d.wallet.balance < p.coins_required ? "Not enough coins" : upi ? "Request UPI payout" : "Request gift card"}</button></article>`).join("")}</div>`;
}

function renderLeaderboard() {
  const l = state.leader;
  if (!l) return screenTitle("Weekly Leaderboard", "Loading rankings…");
  const entries = l.entries || [], podiumEntries = [1, 2, 3].map(r => entries.find(u => u.rank === r) || null), listEntries = entries.filter(u => u.rank >= 4);
  const prizeValues = { 1: 800, 2: 600, 3: 500 };
  const podiumSlot = (u, rank) => {
    const medal = rank === 1 ? "gold" : rank === 2 ? "silver" : "bronze", reward = prizeValues[rank];
    if (!u) return `<div class="podium-slot podium-${medal} podium-open"><div class="podium-person"><div class="podium-avatar podium-avatar-${medal}"><span>＋</span></div><strong>Open Spot</strong><span class="podium-prize">🪙 ${reward}</span></div><div class="podium-step"><b>#${rank}</b></div></div>`;
    return `<div class="podium-slot podium-${medal}"><div class="podium-person"><div class="podium-avatar podium-avatar-${medal}">${AvatarWithFrame(u, rank === 1 ? 66 : 54)}</div><strong class="name-style-${esc(u.name_style_id)}">${esc(u.display_name)}${u.is_me ? " <i>You</i>" : ""}</strong><small>${esc(u.profile_username)}</small><b class="podium-coins"><img src="/assets/leaf-coin.webp" width="17" height="17">${num(u.weekly_coins)}</b><span class="podium-prize">${rank === 1 ? "🏆 " : ""}${reward}</span></div><div class="podium-step"><b>#${rank}</b><span>${rank === 1 ? "CHAMPION" : rank === 2 ? "RUNNER-UP" : "THIRD PLACE"}</span></div></div>`;
  };
  return `<main class="leaderboard-screen">${screenTitle("Weekly Leaderboard", "Climb the ranks. Earn your place.")}<section class="leaderboard-podium-card"><div class="podium-heading"><span>THIS WEEK’S TOP PLAYERS</span><h2>Champions Circle</h2></div><div class="podium-stage">${podiumSlot(podiumEntries[1], 2)}${podiumSlot(podiumEntries[0], 1)}${podiumSlot(podiumEntries[2], 3)}</div></section><section class="leaderboard-standings-card"><div class="leaderboard-list-head"><div><span class="eyebrow">THE CHASE</span><h2>Weekly Standings</h2></div><span>${num(l.total)} players</span></div>${listEntries.map(u => `<div class="leaderboard-rank-row"><span class="rank-number">#${u.rank}</span>${AvatarWithFrame(u, 42)}<span class="rank-player"><strong>${esc(u.display_name)}${u.is_me ? " <i>You</i>" : ""}</strong><small>${esc(u.profile_username)}</small></span><span class="rank-score"><b><img src="/assets/leaf-coin.webp" width="17" height="17">${num(u.weekly_coins)}</b></span></div>`).join("") || '<div class="leaderboard-empty"><span>🌱</span><b>More spots waiting</b></div>'}</section></main>`;
}

function renderRefer() {
  const d = state.data, code = d.user.referral_code, url = `https://leaf-earn-1.web.app/login.html?ref=${encodeURIComponent(code)}`;
  const qualified = d.referrals.filter(x => x.status === "rewarded" || Number(x.checkin_days || 0) >= 3).length;
  return `${screenTitle("Refer & Earn")}<section class="ref-hero ref-hero-compact"><div class="ref-coin-glow"><img src="/assets/leaf-coin-gold.webp" alt=""></div><h2>Invite Friends, Earn 200 Coins</h2><div class="ref-split-rewards"><div><small>YOU GET</small><strong>200 Coins</strong><em>After 3 friend check-ins</em></div><div><small>FRIEND GETS</small><strong>50 Coins</strong><em>Instant on signup</em></div></div><div class="ref-code-row"><strong>${esc(code)}</strong><button class="ref-code-copy" data-action="copy-code">Copy</button></div><div class="ref-actions"><a class="ref-whatsapp-btn" href="https://wa.me/?text=${encodeURIComponent("Join Leaf Earn with my invite code " + code + " and claim 50 bonus coins! " + url)}" target="_blank">Share on WhatsApp</a></div></section><div class="ref-stats"><div class="stat-card"><small>Invites</small><strong>${d.referrals.length}</strong></div><div class="stat-card"><small>Qualified</small><strong>${qualified}</strong></div></div>`;
}

function renderProfile() {
  const g = state.profile, pg = g?.profile || {}, stats = g?.stats || {}, badgeMap = new Map((g?.badges || []).map(x => [x.badge_family_id, x]));
  const unlockedCount = (g?.badges || []).filter(x => Number(x.current_tier) > 0).length;
  const badgeCards = BADGE_DEFS.map(def => {
    const b = badgeMap.get(def.id) || { current_tier: 0, progress_value: 0 }, tierNo = Number(b.current_tier || 0), goal = def.thresholds[Math.min(tierNo, 2)], pct = tierNo >= 3 ? 100 : Math.min(100, (b.progress_value / goal) * 100);
    return `<article class="xp-badge-card tier-${tierNo}">${badgeSprite(def.id, tierNo, tierNo === 0)}<div class="xp-badge-copy"><b>${esc(def.name)}</b><span>${esc(tierNo ? def.titles[tierNo - 1] : "Locked")}</span><small>${num(b.progress_value)} / ${num(goal)}</small><div class="xp-progress"><i style="width:${pct}%"></i></div></div></article>`;
  }).join("");
  const secretCards = ["first_sprout", "emerald_legend", "curious_explorer", "perfect_week"].map(id => {
    const open = !!badgeMap.get("secret_" + id);
    return `<article class="xp-secret-card ${open ? "unlocked" : ""}">${secretBadgeSprite(id, open)}<b>${open ? prettyBadgeName(id) : "???"}</b><small>${open ? "Unlocked" : "Secret badge"}</small></article>`;
  }).join("");

  return `<div class="profile-page-heading"><h1>Your Leaf Profile</h1><div class="profile-heading-actions"><button type="button" class="profile-round-action" data-action="open" data-screen="settings">⚙️</button></div></div>
  <section class="xp-instagram-profile profile-card-theme-${esc(pg.equipped_theme_id || "classic_white_lime")}"><div class="xp-profile-cover banner-${esc(pg.profile_banner_id || "soft_mint_wave")}">${profileBannerLayer(pg.profile_banner_id)}</div><div class="xp-profile-main"><div class="xp-profile-avatar-stage">${AvatarWithFrame(pg, 84)}</div><h2 class="xp-profile-display-name name-style-${esc(pg.name_style_id || "classic_forest")}">${esc(pg.display_name)}</h2><div class="xp-profile-handle">${esc(pg.username)}</div>${pg.creator_badge ? '<span class="xp-creator-unlocked-pill">✓ Verified Creator</span>' : ""}${pg.bio ? `<p class="xp-profile-bio">${esc(pg.bio)}</p>` : ""}<small class="xp-profile-streak">🔥 ${num(stats.current_streak)} day streak · Member since ${date(g?.account?.created_at)}</small></div></section>
  <div class="xp-instagram-metrics"><div><b>${num(stats.lifetime_xp)}</b><small>Leaf XP</small></div><div><b>${num(unlockedCount)}</b><small>Badges</small></div><div><b>${num(pg.followers || 0)}</b><small>Followers</small></div><div><b>${num(pg.following || 0)}</b><small>Following</small></div></div>
  <div class="xp-profile-primary-actions"><button class="btn xp-edit-profile-btn" data-action="edit-profile">Edit Profile &amp; Customise</button></div>
  <section class="panel xp-achievements xp-profile-badges"><div class="xp-badge-tabs"><button type="button" class="${state.profileBadgeTab !== "secret" ? "active" : ""}" data-action="profile-badges-tab" data-badge-tab="achievements">Achievements</button><button type="button" class="${state.profileBadgeTab === "secret" ? "active" : ""}" data-action="profile-badges-tab" data-badge-tab="secret">Secret Badges</button></div><div class="xp-badge-grid ${state.profileBadgeTab === "secret" ? "hidden" : ""}">${badgeCards}</div><div class="xp-secret-grid ${state.profileBadgeTab === "secret" ? "" : "hidden"}">${secretCards}</div></section>`;
}

function renderSettings() {
  const pg = state.profile?.profile || {}, acc = state.profile?.account || {};
  return `<div class="profile-page-heading"><h1>Settings</h1></div>
  <section class="xp-settings-summary"><div class="xp-settings-avatar">${AvatarWithFrame(pg, 48)}</div><div class="xp-settings-identity"><b>${esc(pg.display_name)}</b><span>${esc(acc.email)}</span></div><button class="xp-settings-edit" data-action="edit-profile">✎</button></section>
  <section class="xp-settings-group"><h3>Legal &amp; Support</h3>
    <button class="xp-clean-setting-row xp-clean-link" data-action="open" data-screen="terms"><span class="xp-setting-label">Terms &amp; Conditions</span><span>›</span></button>
    <button class="xp-clean-setting-row xp-clean-link" data-action="open" data-screen="privacy"><span class="xp-setting-label">Privacy Policy</span><span>›</span></button>
    <button class="xp-clean-setting-row xp-clean-link" data-action="open" data-screen="about"><span class="xp-setting-label">About Leaf Earn</span><span>›</span></button>
  </section>
  <section class="xp-settings-account-actions"><button data-action="signout">Sign out on this device</button></section>`;
}

function renderAchievements() {
  const rows = state.data.achievements || [];
  return `${screenTitle("Achievements & Milestones", "Claim bonus coins for reaching milestones.")}<div class="achievement-grid">${rows.map(a => {
    const unlocked = a.progress >= a.goal, pct = Math.min(100, (a.progress / a.goal) * 100);
    return `<article class="panel achievement-card"><h3>${a.kind === "coins" ? `Earn ${num(a.goal)} lifetime coins` : `Invite ${num(a.goal)} qualified friends`}</h3><div class="attempt-track"><i style="width:${pct}%"></i></div><small>${num(Math.min(a.progress, a.goal))} / ${num(a.goal)}</small><div class="achievement-reward">Bonus: <b>+${num(a.reward)} Coins</b></div>${a.claimed ? '<span class="tag">Claimed ✓</span>' : unlocked ? `<button class="btn btn-sm" data-action="achievement-claim" data-key="${esc(a.key)}">Claim</button>` : '<span class="tag pending">In progress</span>'}</article>`;
  }).join("")}</div>`;
}

function renderCheckin() {
  const d = state.data, streak = d.current_streak || 0, claimed = !!d.today.checkin_claimed, activeIndex = claimed ? Math.max(0, (streak - 1) % 7) : streak % 7;
  return `${screenTitle("Daily Check-in", "Build your streak. Collect your Gold Leaf Coins.")}<section class="checkin-hero"><div class="checkin-hero-copy"><span class="checkin-streak-pill">🔥 ${streak} Day Streak</span><h2>${claimed ? "Streak secured!" : "Your next reward awaits"}</h2></div></section><section class="checkin-rewards-section"><div class="checkin-reward-grid">${CHECKIN_REWARDS.map((v, i) => { const done = claimed ? i <= activeIndex : i < activeIndex, active = !claimed && i === activeIndex; return `<article class="checkin-reward-card ${done ? "is-claimed" : active ? "is-active" : "is-locked"}"><span class="checkin-day-label">DAY ${i + 1}</span><strong class="checkin-reward-value">${num(v)} <small>coins</small></strong></article>`; }).join("")}</div><button class="btn checkin-claim-cta" data-action="claim-daily" ${claimed ? "disabled" : ""}>${claimed ? "✓ Claimed • Come back tomorrow" : "Check In Now!"}</button></section>`;
}

function renderSpin() {
  const used = Math.min(5, state.data.today.spin_used || 0), left = 5 - used, wheelValues = [1, 5, 10, 15, 20, 30], colors = ["var(--theme-primary)", "#FFFFFF", "var(--theme-primary)", "#FFFFFF", "var(--theme-primary)", "#FFFFFF"];
  return `${screenTitle("Spin & Win")}<div class="spin-stage"><div class="spin-attempts spin-daily"><span>${left} Spins Left Today</span></div><div class="wheel-wrap"><div class="wheel-pointer"></div><div class="wheel" id="spin-wheel" style="transform:rotate(${state.currentRotation}deg)"><svg class="leaf-wheel-svg" viewBox="0 0 260 260" width="260" height="260">${wheelValues.map((v, i) => { const start = -90 + i * 60, a = start * Math.PI / 180, b = (start + 60) * Math.PI / 180, x1 = 130 + 130 * Math.cos(a), y1 = 130 + 130 * Math.sin(a), x2 = 130 + 130 * Math.cos(b), y2 = 130 + 130 * Math.sin(b), mid = (start + 30) * Math.PI / 180, tx = 130 + 91 * Math.cos(mid), ty = 130 + 91 * Math.sin(mid); return `<path d="M130 130 L${x1} ${y1} A130 130 0 0 1 ${x2} ${y2} Z" fill="${colors[i]}" stroke="#FFFFFF" stroke-width="2.5"/><text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="middle" font-size="16" font-weight="900" fill="${i % 2 === 0 ? "#FFFFFF" : "var(--theme-dark)"}">${v}</text>`; }).join("")}</svg></div><button type="button" class="wheel-center-badge" data-action="spin" ${used >= 5 || state.spinInProgress ? "disabled" : ""}><span>SPIN</span></button></div><button class="btn spin-now" data-action="spin" ${used >= 5 || state.spinInProgress ? "disabled" : ""}>${used >= 5 ? "Daily Spins Complete" : "Spin Now (" + left + " Left)"}</button></div>`;
}

function renderScratch() {
  const used = Math.min(5, state.data.today.scratch_used || 0), left = 5 - used;
  return `${screenTitle("Scratch & Win")}<div class="scratch-stage"><div class="spin-attempts spin-daily"><span>${left} Cards Left Today</span></div><div class="scratch-card scratch-premium" id="scratch-card"><div class="scratch-card-back"><div id="scratch-result"><strong>YOUR REWARD</strong><p>Gold Leaf Coins</p></div></div><canvas id="scratch-canvas" class="scratch-canvas"></canvas></div><button class="btn spin-now scratch-reveal-button" data-action="scratch" ${used >= 5 ? "disabled" : ""}>${used >= 5 ? "All Cards Used Today" : "Reveal Card (" + left + " Left)"}</button></div>`;
}

function renderQuiz() {
  const q = state.data.quizzes[0], seedCount = Number(state.data.engagement?.seed_count || 0);
  if (seedCount >= 11 && !q) return screenTitle("Easy Math Quiz", "Eleven leaves collected!") + `<div class="panel"><h2>Daily Mystery Box Unlocked!</h2><button class="btn" data-action="open" data-screen="home">Go to Daily Mystery Box</button></div>`;
  if (q?.attempted && q.is_correct) return screenTitle("Easy Math Quiz", "Correct answer!") + `<div class="panel"><h2>Correct! Claim +1 Leaf</h2><button class="btn" data-action="seed-claim" data-question="${q.id}">Claim +1 Leaf</button></div>`;
  return screenTitle("Easy Math Quiz", `${seedCount} / 11 leaves collected`) + `<div class="panel"><h2 class="math-question">${esc(q.question)}</h2><div class="math-options">${q.options.map((o, i) => `<button class="btn btn-line" data-action="quiz-answer" data-question="${q.id}" data-index="${i}">${String.fromCharCode(65 + i)}. ${esc(o)}</button>`).join("")}</div></div>`;
}

function renderNotifications() {
  const ns = state.data.notifications || [];
  return `${screenTitle("Notifications")}<section class="notification-list">${ns.length ? ns.map(n => `<div class="notification-card"><span class="notification-card-copy"><strong>${esc(n.title)}</strong><small>${esc(n.body)}</small><small>${time(n.created_at)}</small></span></div>`).join("") : '<div class="notification-empty">🔔<b>All caught up</b>No notifications yet.</div>'}</section>`;
}

function renderWalletHistoryPage(kind) {
  const d = state.data;
  if (kind === "coins") return `<section class="wallet-history-fullpage"><header class="wallet-history-page-header"><button type="button" class="wallet-history-back" data-action="wallet-history-back">←</button><h1>Coin History</h1></header>${activityList(d.transactions)}</section>`;
  return `<section class="wallet-history-fullpage"><header class="wallet-history-page-header"><button type="button" class="wallet-history-back" data-action="wallet-history-back">←</button><h1>Withdrawal History</h1></header>${d.redemptions.length ? d.redemptions.map(r => `<div class="panel"><strong>${r.payment_method === "upi" ? "UPI" : "Google Play"} · ₹${num(r.gift_value_inr)}</strong><small>Status: ${esc(r.status)} · ${time(r.created_at)}</small>${r.gift_card_code ? `<div class="issued-code"><b>${esc(r.gift_card_code)}</b></div>` : ""}</div>`).join("") : '<div class="empty">No withdrawal requests yet.</div>'}</section>`;
}

function modalHtml() {
  if (!state.modal) return "";
  const m = state.modalData || {};
  if (state.modal === "reward-cooldown") {
    const left = Math.max(0, Math.ceil((Number(m.cooldownEndTime || 0) - Date.now()) / 1000));
    return `<div class="modal-backdrop"><section class="modal" style="text-align:center"><h2>✓ +${num(m.reward)} ${esc(m.rewardLabel || "Coins")}</h2><p>Your reward has been added to your wallet.</p><button class="btn" id="le-reward-continue" data-action="cooldown-continue" ${left > 0 ? "disabled" : ""} style="width:100%;margin-top:12px">${left > 0 ? `Continue in ${left}s...` : "Continue"}</button></section></div>`;
  }
  if (state.modal === "mystery-win") return `<div class="modal-backdrop"><div class="modal" style="text-align:center"><h2>🎁 Daily Mystery Box!</h2><p>You won <b>+${num(m.reward)} Gold Leaf Coins</b></p><button class="btn" data-action="close-modal" style="width:100%">Awesome</button></div></div>`;
  if (state.modal === "redeem") {
    const isUpi = m.payment_method === "upi";
    return `<div class="modal-backdrop" data-action="dismiss-modal"><div class="modal"><div class="modal-head"><h3>Confirm Request</h3><button class="close-btn" data-action="close-modal">×</button></div><p>Redeem <b>${num(m.coins_required)} coins</b> for ₹<b>${num(m.value_inr)}</b>?</p>${isUpi ? '<div class="field"><label>Your UPI ID</label><input id="upi-id" placeholder="name@bank"></div>' : ""}<button class="btn redeem-confirm" data-action="confirm-redeem" data-id="${m.id}" style="width:100%">Confirm Request</button></div></div>`;
  }
  if (state.modal === "edit-profile") {
    const p = state.profile?.profile || {};
    const avatars = Object.keys(STARTER_AVATAR_META);
    const themes = ["classic_white_lime", "mint_dew", "sunset_gold", "diamond_mint_cyan", "emerald_night", "ocean_sapphire", "rose_quartz", "violet_dusk"];
    const frames = ["bronze_basic", "silver_metallic", "gold_radiant", "diamond_frame", "emerald_crown"];
    return `<div class="modal-backdrop"><div class="modal xp-customise-modal"><div class="modal-head"><h3>Customise Profile</h3><button class="close-btn" data-action="close-modal">×</button></div><form id="profile-form">
      <div class="field"><label>Display Name</label><input name="display_name" maxlength="20" value="${esc(p.display_name || "")}" required></div>
      <div class="field"><label>Bio</label><textarea name="bio" rows="2" maxlength="80">${esc(p.bio || "")}</textarea></div>
      <div class="field"><label>Avatar</label><select name="avatar_id">${avatars.map(id => `<option value="${id}" ${p.avatar_id === id ? "selected" : ""}>${STARTER_AVATAR_META[id].name}</option>`).join("")}</select></div>
      <div class="field"><label>Avatar Frame</label><select name="equipped_frame_id">${frames.map(id => `<option value="${id}" ${p.equipped_frame_id === id ? "selected" : ""}>${prettyBadgeName(id)}</option>`).join("")}</select></div>
      <div class="field"><label>App &amp; Card Theme</label><select name="equipped_theme_id">${themes.map(id => `<option value="${id}" ${p.equipped_theme_id === id ? "selected" : ""}>${prettyBadgeName(id)}</option>`).join("")}</select></div>
      <button class="btn" type="submit" style="width:100%">Save Changes</button>
    </form></div></div>`;
  }
  return "";
}

function renderScreen() {
  switch (state.view) {
    case "home": return renderHome();
    case "wallet": return renderWallet();
    case "wallet-withdrawals": return renderWalletHistoryPage("withdrawals");
    case "wallet-coins": return renderWalletHistoryPage("coins");
    case "leaderboard": return renderLeaderboard();
    case "refer": return renderRefer();
    case "profile": return renderProfile();
    case "settings": return renderSettings();
    case "achievements": return renderAchievements();
    case "notifications": return renderNotifications();
    case "checkin": return renderCheckin();
    case "spin": return renderSpin();
    case "scratch": return renderScratch();
    case "quiz": return renderQuiz();
    case "surveys": return `<iframe src="https://offers.cpx-research.com/index.php?app_id=38109&ext_user_id=${encodeURIComponent(state.session?.uid || "")}" style="width:100%;height:80vh;border:0"></iframe>`;
    default: return renderHome();
  }
}

function render() {
  if (!state.data) { root.innerHTML = ""; return; }
  applyTheme();
  if (state.view === "scratch") requestAnimationFrame(initScratchCanvas);
  root.innerHTML = `<div class="app-shell leaf-app" data-view="${state.view}">${header()}<main>${renderScreen()}</main>${bottom()}${modalHtml()}</div>`;
}

let adCooldownTimer = null;
function startUnifiedCooldown(reward, source = "reward", rewardLabel = "Coins") {
  if (adCooldownTimer) clearInterval(adCooldownTimer);
  state.modal = "reward-cooldown";
  state.modalData = { reward, rewardLabel, source, cooldownEndTime: Date.now() + 4000 };
  render();
  adCooldownTimer = setInterval(() => {
    const left = Math.max(0, Math.ceil((state.modalData.cooldownEndTime - Date.now()) / 1000));
    const btn = document.getElementById("le-reward-continue");
    if (btn) { btn.disabled = left > 0; btn.textContent = left > 0 ? `Continue in ${left}s...` : "Continue"; }
    if (left <= 0) { clearInterval(adCooldownTimer); adCooldownTimer = null; }
  }, 250);
}

async function runRewardAction(action, extra = {}) {
  try {
    if (action === "claim_daily") { const r = await postAction("claim_daily"); startUnifiedCooldown(r.reward, "daily-checkin", "Coins"); await refresh(); }
    else if (action === "spin") {
      if (state.spinInProgress) return;
      state.spinInProgress = true;
      const r = await postAction("spin"), visualOrder = [1, 5, 10, 15, 20, 30], idx = visualOrder.indexOf(Number(r.coins)), wheel = document.getElementById("spin-wheel");
      if (wheel && idx !== -1) {
        const nextRot = state.currentRotation + (6 * 360) + (((-90 - (-60 + idx * 60)) - (state.currentRotation % 360) + 360) % 360);
        wheel.style.transition = "transform 3.5s cubic-bezier(0.15, 0.85, 0.25, 1)";
        wheel.style.transform = `rotate(${nextRot}deg)`;
        await new Promise(res => setTimeout(res, 3600));
        state.currentRotation = nextRot; localStorage.setItem("leaf_spin_current_rotation", String(nextRot));
      }
      state.spinInProgress = false; startUnifiedCooldown(r.coins, "spin", "Coins"); await refresh();
    } else if (action === "scratch") { const r = await postAction("scratch"); startUnifiedCooldown(r.coins, "scratch", "Coins"); await refresh(); }
    else if (action === "seed_claim") { await postAction("seed_claim", extra); startUnifiedCooldown(1, "quiz-seed", "Leaf"); await refresh(); }
    else if (action === "quiz_answer") { const r = await postAction("quiz_answer", extra); toast(r.correct ? "Correct! Claim your +1 Leaf." : "Wrong answer, try the next one!"); render(); }
  } catch (e) { state.spinInProgress = false; toast(e.message); }
}

let unityRewardPending = null;
window.onUnityRewardedComplete = () => { if (!unityRewardPending) return; const p = unityRewardPending; unityRewardPending = null; runRewardAction(p.action, p.extra); };
window.onUnityRewardedFailed = reason => { unityRewardPending = null; toast(reason || "Ad was not completed."); };
function showRewardAdGate(action, extra = {}) {
  const bridge = window.AndroidUnityAds;
  if (bridge && typeof bridge.showRewarded === "function") { unityRewardPending = { action, extra }; bridge.showRewarded("BP_Rewarded_Android"); }
  else runRewardAction(action, extra);
}

function initScratchCanvas() {
  const canvas = document.getElementById("scratch-canvas");
  if (!canvas || canvas.dataset.ready) return;
  const rect = canvas.getBoundingClientRect(); canvas.width = Math.max(1, rect.width); canvas.height = Math.max(1, rect.height);
  const ctx = canvas.getContext("2d"); ctx.fillStyle = "#c18a2d"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#fff"; ctx.font = "bold 14px sans-serif"; ctx.textAlign = "center"; ctx.fillText("✨ SCRATCH HERE TO REVEAL", canvas.width / 2, canvas.height / 2);
  canvas.dataset.ready = "1";
  canvas.addEventListener("pointerdown", () => { if (!canvas.dataset.started) { canvas.dataset.started = "1"; document.querySelector('[data-action="scratch"]')?.click(); } });
}

root.addEventListener("click", async e => {
  const tab = e.target.closest("[data-tab]");
  if (tab) { setTab(tab.dataset.tab); return; }
  const b = e.target.closest("[data-action]");
  if (!b) return;
  const a = b.dataset.action;

  if (a === "open") navTo(b.dataset.screen);
  else if (a === "quiz") navTo("quiz");
  else if (a === "notifications") navTo("notifications");
  else if (a === "brand-home" || a === "back" || a === "wallet-history-back") navTo("home");
  else if (a === "profile-badges-tab") { state.profileBadgeTab = b.dataset.badgeTab; render(); }
  else if (a === "edit-profile") { state.modal = "edit-profile"; render(); }
  else if (a === "cooldown-continue" || a === "close-modal") { state.modal = ""; state.modalData = null; render(); }
  else if (a === "dismiss-modal" && e.target === b) { state.modal = ""; state.modalData = null; render(); }
  else if (a === "claim-daily") showRewardAdGate("claim_daily");
  else if (a === "spin") showRewardAdGate("spin");
  else if (a === "scratch") showRewardAdGate("scratch");
  else if (a === "quiz-answer") runRewardAction("quiz_answer", { answer_index: Number(b.dataset.index) });
  else if (a === "seed-claim") showRewardAdGate("seed_claim");
  else if (a === "mystery-box") { try { const r = await postAction("mystery_box"); await refresh(); state.modal = "mystery-win"; state.modalData = { reward: r.reward }; render(); } catch (err) { toast(err.message); } }
  else if (a === "achievement-claim") { try { const r = await postAction("achievement_claim", { achievement_key: b.dataset.key }); toast(`+${r.reward} coins claimed!`); await refresh(); } catch (err) { toast(err.message); } }
  else if (a === "promo-apply") { const code = document.getElementById("promo-code-input")?.value || ""; try { const r = await postAction("promo_redeem", { code }); toast(`Promo applied · +${r.reward} coins`); await refresh(); } catch (err) { toast(err.message); } }
  else if (a === "telegram-open") { window.open("https://t.me/LeafEarnOfficial", "_blank"); setTimeout(() => { state.telegramReady = true; render(); }, 5000); }
  else if (a === "telegram-claim") { try { await postAction("telegram_claim"); toast("+10 coins added!"); await refresh(); } catch (err) { toast(err.message); } }
  else if (a === "copy-code") { await navigator.clipboard.writeText(state.data.user.referral_code); toast("Referral code copied!"); }
  else if (a === "wallet-method") { state.walletMethod = b.dataset.method; render(); }
  else if (a === "wallet-history-open") { state.view = b.dataset.history === "coins" ? "wallet-coins" : "wallet-withdrawals"; render(); }
  else if (a === "redeem") { const p = state.data.packages.find(x => Number(x.id) === Number(b.dataset.id)); state.modal = "redeem"; state.modalData = { ...p, payment_method: state.walletMethod }; render(); }
  else if (a === "confirm-redeem") {
    const pkg = state.modalData, upiId = document.getElementById("upi-id")?.value?.trim() || "";
    if (pkg.payment_method === "upi" && !upiId.includes("@")) { toast("Enter a valid UPI ID"); return; }
    if (state.data.wallet.balance < pkg.coins_required) { toast("Not enough coins"); return; }
    b.disabled = true; b.textContent = "Submitting...";
    try {
      const fb = await getFb(), uid = state.session.uid;
      await fb.updateDoc(fb.doc(fb.db, "users", uid), { coins: fb.increment(-pkg.coins_required) });
      await fb.addDoc(fb.collection(fb.db, "redemptions"), { uid, email: state.data.user.email, payment_method: pkg.payment_method, gift_value_inr: pkg.value_inr, coin_cost: pkg.coins_required, upi_id: upiId, status: "pending", created_at: new Date().toISOString() });
      await fb.addDoc(fb.collection(fb.db, "users", uid, "transactions"), { title: `${pkg.payment_method === "upi" ? "UPI Payout" : "Google Play Gift Card"} · ₹${pkg.value_inr}`, amount: -pkg.coins_required, status: "pending", created_at: new Date().toISOString() });
      state.modal = ""; state.modalData = null; toast("Withdrawal request submitted!"); await refresh();
    } catch (err) { toast(err.message); b.disabled = false; }
  } else if (a === "signout") { const fb = await getFb(); await fb.signOutHybrid(); location.replace("/login.html"); }
});

root.addEventListener("submit", async e => {
  if (e.target.id === "profile-form") {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      const fb = await getFb();
      await fb.updateDoc(fb.doc(fb.db, "users", state.session.uid), {
        name: String(f.get("display_name") || "Leaf User").trim(),
        bio: String(f.get("bio") || "").trim(),
        avatar_id: String(f.get("avatar_id") || "leaf_striker"),
        equipped_frame_id: String(f.get("equipped_frame_id") || "bronze_basic"),
        equipped_theme_id: String(f.get("equipped_theme_id") || "classic_white_lime")
      });
      state.modal = ""; toast("Profile updated!"); await refresh();
    } catch (err) { toast(err.message); }
  }
});

async function boot() {
  const finishSplash = () => { const s = document.getElementById("launch-splash"); if (s) s.remove(); };
  try {
    const fb = await getFb();
    fb.onAuthStateChanged(fb.auth, async user => {
      if (!user) { finishSplash(); location.replace("/login.html"); return; }
      state.session = user;
      const data = await loadUserDataFromFirestore(user.uid);
      if (!data) { finishSplash(); location.replace("/login.html"); return; }
      state.data = data; render(); finishSplash();
    });
  } catch (e) { root.innerHTML = `<div class="loading">Error loading app: ${esc(e.message)}</div>`; finishSplash(); }
}

boot();
})();
