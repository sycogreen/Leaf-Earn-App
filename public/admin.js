(() => {
"use strict";
const root = document.getElementById("admin");
const ALLOWED_ADMINS = ["sycogreen1@gmail.com", "deepakdhamu1@gmail.com"];

const state = {
  user: null,
  data: null,
  tab: "overview",
  filter: "",
  verifiedOnly: false,
  busy: false,
  codeFor: "",
  redemptionFilter: "pending",
  showArchivedTasks: false
};
let allHistoryCache = [];

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = v => Number(v || 0).toLocaleString("en-IN");
const date = v => v ? new Date(v).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
const dateIST = v => v ? new Date(v).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }) : "—";
const parseCoinNum = v => {
  const n = Number(String(v ?? "0").replace(/'/g, "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
};
const safeDocId = v => String(v ?? "").trim().replace(/[\/.#$\[\]]+/g, "_") || ("doc_" + Math.random().toString(36).slice(2, 10));

function message(t, success = false) {
  const el = document.querySelector(".toast");
  if (el) el.remove();
  const n = document.createElement("div");
  n.className = "toast" + (success ? " toast-success" : "");
  n.textContent = t;
  document.body.append(n);
  setTimeout(() => n.remove(), 3400);
}

function getFb() {
  return new Promise((resolve, reject) => {
    if (window.LeafFirebase) return resolve(window.LeafFirebase);
    let tries = 0;
    const t = setInterval(() => {
      if (window.LeafFirebase) { clearInterval(t); resolve(window.LeafFirebase); }
      else if (++tries > 45) { clearInterval(t); reject(new Error("Firebase SDK failed to load.")); }
    }, 100);
  });
}

async function notifyUser(fb, uid, title, body, screen = "home", code = "") {
  if (!uid) return;
  try {
    await fb.addDoc(fb.collection(fb.db, "users", uid, "notifications"), {
      title,
      body,
      screen,
      code,
      is_read: false,
      created_at: new Date().toISOString()
    });
  } catch (e) {}
}

function showGate(note = "Sign in with your authorized Leaf Earn administrator Google account.") {
  root.innerHTML = `<main style="min-height:100vh;display:grid;place-items:center;padding:22px;background:#F4F6F9">
    <section style="width:min(430px,100%);background:#fff;border:1px solid #E5E7EB;border-radius:24px;padding:30px;box-shadow:0 18px 55px #244b3512;text-align:center">
      <div style="display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:24px">
        <img src="/assets/leaf-earn-brand.webp" alt="" width="48" height="48">
        <div style="font-weight:800;color:#111827;text-align:left">Leaf Earn<small style="display:block;font-size:10px;letter-spacing:1.5px;color:#4B5563">SECURE ADMIN ACCESS</small></div>
      </div>
      <h1 style="font-size:26px;color:#111827;margin:0 0 8px">Admin Verification</h1>
      <p style="color:#4B5563;line-height:1.6;margin:0 0 20px;font-size:13px">${esc(note)}</p>
      <button id="admin-google-btn" type="button" style="width:100%;border:0;border-radius:12px;background:#16A34A;color:white;padding:14px;font:inherit;font-weight:800;cursor:pointer">Continue with Admin Google Account</button>
      <a href="/index.html" style="display:block;text-align:center;margin-top:18px;color:#16A34A;font-size:13px;font-weight:700">Return to User App ↗</a>
    </section>
  </main>`;

  document.getElementById("admin-google-btn")?.addEventListener("click", async () => {
    const btn = document.getElementById("admin-google-btn");
    btn.disabled = true;
    btn.textContent = "Verifying Google Account…";
    try {
      const fb = await getFb();
      const cred = await fb.signInWithGoogleHybrid();
      const email = String(cred.user?.email || "").toLowerCase();
      if (!ALLOWED_ADMINS.includes(email)) {
        await fb.signOutHybrid();
        throw new Error(`Access denied for ${email}. Only authorized admin accounts can open this console.`);
      }
      state.user = cred.user;
      await load();
    } catch (err) {
      showGate(err.message || "Verification failed.");
    }
  });
}

async function safeGetDocs(fb, colName) {
  try {
    const snap = await fb.getDocs(fb.collection(fb.db, colName));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    return [];
  }
}

async function load() {
  try {
    const fb = await getFb();
    const [
      usersRaw,
      redemptionsRaw,
      promoCodesRaw,
      tasksRaw,
      submissionsRaw,
      referralsRaw,
      packagesRaw,
      settingsRaw,
      bugReports,
      messageReports,
      suggestions,
      deletionRequests,
      auditLogs,
      cpxAlerts
    ] = await Promise.all([
      safeGetDocs(fb, "users"),
      safeGetDocs(fb, "redemptions"),
      safeGetDocs(fb, "promo_codes"),
      safeGetDocs(fb, "tasks"),
      safeGetDocs(fb, "task_submissions"),
      safeGetDocs(fb, "referrals"),
      safeGetDocs(fb, "packages"),
      safeGetDocs(fb, "settings"),
      safeGetDocs(fb, "bug_reports"),
      safeGetDocs(fb, "message_reports"),
      safeGetDocs(fb, "suggestions"),
      safeGetDocs(fb, "deletion_requests"),
      safeGetDocs(fb, "audit_logs"),
      safeGetDocs(fb, "cpx_alerts")
    ]);

    const users = usersRaw.map(u => ({
      ...u,
      user_id: u.id,
      username: u.username || u.name || "leaf_user",
      name: u.name || "Leaf User",
      email: u.email || "",
      referral_code: u.referral_code || "",
      balance: Number(u.coins || 0),
      coins: Number(u.coins || 0),
      lifetime_earned: Number(u.lifetime_earned || 0),
      streak: Number(u.streak || 0),
      xp: Number(u.xp || u.lifetime_earned || 0),
      account_status: u.account_status || "active",
      is_verified_creator: u.is_verified_creator === true,
      recent_referrals_7d: Number(u.recent_referrals_7d || 0),
      created_at: u.created_at || ""
    })).sort((a, b) => (new Date(b.created_at || 0).getTime() || 0) - (new Date(a.created_at || 0).getTime() || 0));

    const redemptions = redemptionsRaw
      .map(r => ({
        ...r,
        user_id: r.uid || r.user_id || "",
        username: r.username || r.email || "Leaf user",
        status: r.status || "pending"
      }))
      .sort((a, b) => (new Date(b.created_at || 0).getTime() || 0) - (new Date(a.created_at || 0).getTime() || 0));

    const promo_codes = promoCodesRaw.map(p => ({
      ...p,
      code: p.code || p.id,
      coin_reward: Number(p.reward ?? p.coin_reward ?? 0),
      max_uses: Number(p.max_uses ?? 100),
      current_uses: Number(p.current_uses ?? 0),
      expires_at: p.expires_at || null,
      is_active: p.active !== false && p.is_active !== false
    }));

    const defaultPackages = [
      { id: "1", payment_method: "google_play", value_inr: 15, coins_required: 1500, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
      { id: "2", payment_method: "google_play", value_inr: 30, coins_required: 3000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
      { id: "3", payment_method: "google_play", value_inr: 50, coins_required: 5000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
      { id: "4", payment_method: "google_play", value_inr: 100, coins_required: 10000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
      { id: "5", payment_method: "upi", value_inr: 30, coins_required: 3000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
      { id: "6", payment_method: "upi", value_inr: 50, coins_required: 5000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
      { id: "7", payment_method: "upi", value_inr: 100, coins_required: 10000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 }
    ];
    const packages = packagesRaw.length ? packagesRaw : defaultPackages;

    const settingsMap = {};
    settingsRaw.forEach(s => { settingsMap[s.id] = s.value; });

    const byStatus = { pending: 0, under_review: 0, approved: 0, processing: 0, completed: 0, rejected: 0 };
    let coinsRedeemed = 0;
    redemptions.forEach(r => {
      const st = r.status || "pending";
      if (byStatus[st] !== undefined) byStatus[st]++;
      if (st === "completed") coinsRedeemed += Number(r.coin_cost || 0);
    });

    const now = new Date();
    const istMs = now.getTime() + (5.5 * 3600000);
    const istDate = new Date(istMs);
    const day = istDate.getUTCDay();
    const startUtcMs = Date.UTC(istDate.getUTCFullYear(), istDate.getUTCMonth(), istDate.getUTCDate() - day, 0, 0, 0) - (5.5 * 3600000);
    const endUtcMs = startUtcMs + (7 * 86400000) - 1000;
    const prevStartUtcMs = startUtcMs - (7 * 86400000);
    const prevEndUtcMs = startUtcMs - 1000;
    const prevWeekKey = new Date(prevStartUtcMs + (5.5 * 3600000)).toISOString().slice(0, 10);

    const isEligibleWeekly = t => {
      const amt = Number(t.amount ?? t.coins ?? 0);
      if (!Number.isFinite(amt) || amt <= 0) return false;
      const rawType = String(t.activity_type || t.title || "").toLowerCase().trim();
      const ref = String(t.reference || "").toLowerCase().trim();
      const text = rawType + " " + ref;
      if (/referral/.test(text)) return true;
      if (/contest|prize|achievement|milestone|promo|refund/.test(text)) return false;
      if (rawType === "signup_bonus") return false;
      if (rawType === "admin_adjustment" || rawType.includes("admin")) return /referral/.test(text);
      return /(daily_checkin|check-in|checkin|spin|scratch|mystery|referral|telegram|offerwall|task|survey)/.test(text);
    };

    const byEmailUsers = new Map();
    users.forEach(u => {
      const em = String(u.email || u.user_id).toLowerCase().trim();
      const prev = byEmailUsers.get(em);
      if (!prev || (prev.user_id.startsWith("migrated_") && !u.user_id.startsWith("migrated_"))) {
        byEmailUsers.set(em, u);
      }
    });

    const weeklyScored = [];
    const lastWeekQualifiedAll = [];
    await Promise.all(Array.from(byEmailUsers.values()).map(async u => {
      const txSnap = await fb.getDocs(fb.collection(fb.db, "users", u.user_id, "transactions")).catch(() => ({ docs: [] }));
      let wkCoins = 0;
      let prevWkCoins = 0;
      txSnap.docs.forEach(td => {
        const t = td.data();
        const ts = t.created_at ? new Date(t.created_at).getTime() : 0;
        if (isEligibleWeekly(t)) {
          if (ts >= startUtcMs && ts <= endUtcMs) wkCoins += Number(t.amount ?? t.coins ?? 0);
          if (ts >= prevStartUtcMs && ts <= prevEndUtcMs) prevWkCoins += Number(t.amount ?? t.coins ?? 0);
        }
      });
      if (wkCoins >= 100) {
        weeklyScored.push({
          username: u.username || u.name || u.email || u.user_id,
          user_id: u.user_id,
          coins: wkCoins
        });
      }
      if (prevWkCoins >= 100) {
        lastWeekQualifiedAll.push({
          username: u.username || u.name || u.email || u.user_id,
          user_id: u.user_id,
          coins: prevWkCoins
        });
      }
    }));

    const rankPrize = (r, c) => Number(c || 0) < 100 ? 0 : (r === 1 ? 800 : r === 2 ? 600 : r === 3 ? 500 : (r === 4 || r === 5) ? 300 : (r === 6 || r === 7) ? 200 : (r >= 8 && r <= 10) ? 100 : 0);
    const standings = weeklyScored
      .sort((a, b) => b.coins - a.coins)
      .slice(0, 10)
      .map((u, idx) => ({
        rank: idx + 1,
        username: u.username,
        user_id: u.user_id,
        coins: u.coins,
        prize: rankPrize(idx + 1, u.coins)
      }));

    lastWeekQualifiedAll.sort((a, b) => b.coins - a.coins);
    const lastWeekStandings = lastWeekQualifiedAll.slice(0, 10).map((u, idx) => ({
      rank: idx + 1,
      username: u.username,
      user_id: u.user_id,
      coins: u.coins,
      prize: rankPrize(idx + 1, u.coins)
    }));
    const paidWeeks = settingsMap.distributed_contest_weeks && typeof settingsMap.distributed_contest_weeks === "object"
      ? settingsMap.distributed_contest_weeks
      : {};
    const lastWeekAlreadyDistributed = !!paidWeeks[prevWeekKey];

    const totalCoinsHeld = users.reduce((s, u) => s + Number(u.coins || 0), 0);
    const totalLifetime = users.reduce((s, u) => s + Number(u.lifetime_earned || 0), 0);

    state.data = {
      users,
      redemptions,
      promo_codes,
      tasks: tasksRaw,
      submissions: submissionsRaw,
      referrals: referralsRaw,
      packages,
      settingsMap,
      bug_reports: bugReports,
      message_reports: messageReports,
      suggestions,
      deletion_requests: deletionRequests,
      cpx_alerts: cpxAlerts.filter(a => !a.resolved),
      audit: auditLogs.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))),
      contest: {
        week_start: new Date(startUtcMs).toISOString().slice(0, 10),
        ends_at: endUtcMs,
        contest_ended: Date.now() > endUtcMs,
        standings,
        last_week_key: prevWeekKey,
        last_week_qualified_count: lastWeekQualifiedAll.length,
        last_week_standings: lastWeekStandings,
        last_week_distributed: lastWeekAlreadyDistributed
      },
      cpx_surveys_enabled: settingsMap.cpx_surveys_enabled !== false,
      drexi_offerwall_enabled: settingsMap.drexi_offerwall_enabled === true,
      upi_payouts_enabled: settingsMap.upi_payouts_enabled !== false,
      app_tasks_enabled: settingsMap.app_tasks_enabled !== false,
      data_integrity: {
        user_rows: users.length,
        total_wallet_coins: totalCoinsHeld,
        recorded_positive_earnings: totalLifetime,
        referral_total: referralsRaw.length,
        referral_credited_rows: referralsRaw.filter(r => r.status === "rewarded").length,
        weekly_participants: standings.length
      },
      stats: {
        total_users: users.length,
        active_users_30d: users.filter(u => u.account_status === "active").length,
        coins_redeemed: coinsRedeemed,
        pending_redemptions: byStatus.pending,
        pending_task_reviews: submissionsRaw.filter(s => s.status === "pending").length,
        active_tasks: tasksRaw.filter(t => t.active !== false && !t.deleted_at).length,
        referral_qualified: referralsRaw.filter(r => r.status === "rewarded" || Number(r.checkin_days || 0) >= 3).length,
        referral_total: referralsRaw.length,
        redemption_by_status: byStatus
      }
    };
    render();
  } catch (e) {
    root.innerHTML = `<div class="admin-shell"><div class="panel"><h1>Leaf Earn Admin</h1><p>${esc(e.message)}</p><a href="/index.html" class="btn btn-soft">Back to app</a></div></div>`;
  }
}

async function logAudit(fb, action, targetType, targetId, details = {}) {
  try {
    await fb.addDoc(fb.collection(fb.db, "audit_logs"), {
      action,
      target_type: targetType,
      target_id: String(targetId || ""),
      admin_id: state.user?.email || "admin",
      details,
      created_at: new Date().toISOString()
    });
  } catch (e) {}
}

/* CSV Parser & 2-Way Bulk Migration Engine (Users + Transaction History + Admin Data) */
function parseCsvRows(text) {
  const rows = [];
  let row = [], cell = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { cell += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ",") { row.push(cell.trim()); cell = ""; }
      else if (ch === "\n" || (ch === "\r" && next === "\n")) {
        if (ch === "\r") i++;
        row.push(cell.trim());
        if (row.some(x => x !== "")) rows.push(row);
        row = []; cell = "";
      } else if (ch !== "\r") cell += ch;
    }
  }
  if (cell !== "" || row.length) { row.push(cell.trim()); rows.push(row); }
  if (rows.length < 2) return [];
  const headers = rows[0].map(h => h.replace(/^\uFEFF/, "").toLowerCase().trim());
  return rows.slice(1).map(r => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = r[idx] ?? ""; });
    return obj;
  });
}

function setImportProgress(pct, label) {
  const safePct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const bar = document.getElementById("live-import-bar");
  const pctEl = document.getElementById("live-import-pct");
  const stEl = document.getElementById("live-import-status");
  if (bar) bar.style.width = safePct + "%";
  if (pctEl) pctEl.textContent = safePct + "%";
  if (stEl && label) stEl.textContent = label;
}

async function commitOpsInChunks(fb, ops, onChunk = null) {
  const chunkSize = 250;
  const total = ops.length || 1;
  for (let i = 0; i < ops.length; i += chunkSize) {
    const slice = ops.slice(i, i + chunkSize);
    if (typeof fb.writeBatch === "function") {
      const batch = fb.writeBatch(fb.db);
      slice.forEach(fn => batch.set(fn.ref, fn.data, { merge: true }));
      await batch.commit();
    } else {
      for (const fn of slice) {
        await fb.setDoc(fn.ref, fn.data, { merge: true });
      }
    }
    if (typeof onChunk === "function") onChunk(Math.min(ops.length, i + slice.length), total);
  }
}

async function importHatchableCsv(file) {
  if (!file) return;
  try {
    const fb = await getFb();
    const text = await file.text();
    const records = parseCsvRows(text);
    if (!records.length) { message("CSV file is empty or unreadable."); return; }

    message("Importing users & all transactions…", true);
    const userMapByEmail = new Map();
    state.data.users.forEach(u => { if (u.email) userMapByEmail.set(u.email.toLowerCase(), u.user_id); });

    const userStats = new Map();
    const txnOps = [];

    for (const r of records) {
      const email = String(r.email || r["user email"] || "").trim().toLowerCase();
      const cleanHandleRaw = String(r.username || r.user || r.name || "").replace(/^'+/, "").trim();
      const cleanNameRaw = String(r.name || r["display name"] || r.user || "").replace(/^'+/, "").trim();
      const rawUid = String(r["user id"] || r.uid || "").replace(/^'+/, "").trim();
      const username = cleanHandleRaw.startsWith("@") ? cleanHandleRaw : "@" + (cleanHandleRaw || email.split("@")[0] || "leaf_user").replace(/[^a-zA-Z0-9_]/g, "");
      const displayName = (cleanNameRaw || cleanHandleRaw.replace(/^@+/, "") || email.split("@")[0] || "Leaf User").trim();
      const activityType = String(r["activity type"] || r.activity || r.type || r.title || "Coin activity").trim();
      const coinDelta = parseCoinNum(r.coins ?? r.amount ?? 0);
      const status = String(r.status || "completed").trim() || "completed";
      const createdAt = String(r["utc timestamp"] || r["date & time (ist)"] || new Date().toISOString()).trim();
      const rawTxnId = String(r["transaction id"] || r.txn_id || r.reference || "").replace(/^'+/, "").trim();
      const txDocId = safeDocId(rawTxnId || `${email}_${createdAt}_${coinDelta}`);

      if (!email && !rawUid) continue;
      const targetUid = (email && userMapByEmail.get(email)) || ("migrated_" + safeDocId(email || rawUid));
      if (email) userMapByEmail.set(email, targetUid);

      if (!userStats.has(targetUid)) {
        userStats.set(targetUid, {
          email,
          name: displayName,
          username,
          netCoins: 0,
          posCoins: 0,
          createdAt
        });
      }
      const st = userStats.get(targetUid);
      st.netCoins += coinDelta;
      const isRefund = /refund/i.test(activityType);
      if (coinDelta > 0 && !isRefund) st.posCoins += coinDelta;
      if (createdAt && createdAt < st.createdAt) st.createdAt = createdAt;

      const titleDesc = String(r["title / description"] || r.title || r.description || activityType).trim();
      const balAfter = r["balance after"] !== undefined && r["balance after"] !== "" ? parseCoinNum(r["balance after"]) : null;
      txnOps.push({
        ref: fb.doc(fb.db, "users", targetUid, "transactions", txDocId),
        data: {
          title: titleDesc,
          activity_type: activityType,
          amount: coinDelta,
          ...(balAfter !== null ? { balance_after: balAfter } : {}),
          status,
          source: String(r.source || "hatchable_csv").trim(),
          reference: String(r.reference || rawTxnId).replace(/^'+/, "").trim(),
          created_at: createdAt
        }
      });
    }

    const userOps = [];
    for (const [uid, st] of userStats.entries()) {
      userOps.push({
        ref: fb.doc(fb.db, "users", uid),
        data: {
          email: st.email,
          name: st.name,
          username: st.username,
          coins: st.netCoins,
          lifetime_earned: Math.max(st.netCoins, st.posCoins),
          xp: Math.max(st.netCoins, st.posCoins),
          account_status: "active",
          migrated_from_hatchable: true,
          created_at: st.createdAt
        }
      });
    }

    await commitOpsInChunks(fb, userOps);
    await commitOpsInChunks(fb, txnOps);
    await logAudit(fb, "bulk_csv_migration", "system", file.name, { users: userOps.length, transactions: txnOps.length });
    message(`Imported ${userOps.length} users & ${txnOps.length} transactions!`, true);
    await load();
  } catch (err) {
    message("CSV Import Error: " + (err.message || "Failed"));
  }
}

async function importAdminSnapshotJson(file) {
  if (!file) return;
  try {
    const fb = await getFb();
    setImportProgress(5, "Reading JSON file…");
    message("Reading & syncing JSON backup…", true);
    const parsed = JSON.parse(await file.text());
    const data = Array.isArray(parsed) ? { users: parsed } : (parsed.data && typeof parsed.data === "object" ? parsed.data : parsed);
    setImportProgress(15, "Preparing users & records…");
    let count = 0;
    const emailToUid = new Map();
    state.data.users.forEach(u => { if (u.email) emailToUid.set(u.email.toLowerCase(), u.user_id); });

    if (Array.isArray(data.users)) {
      const userOps = [];
      for (const u of data.users) {
        const email = String(u.email || "").trim().toLowerCase();
        const rawUid = String(u.uid || u.user_id || u.id || "").trim();
        if (!email && !rawUid) continue;
        const coins = parseCoinNum(u.coins ?? u.balance ?? 0);
        const lifetime = parseCoinNum(u.lifetime_earned ?? u.lifetime ?? coins);
        if (coins <= 0 && lifetime <= 0 && !emailToUid.has(email) && !Array.isArray(data.transactions)) continue;
        const targetUid = (email && emailToUid.get(email)) || ("migrated_" + safeDocId(email || rawUid));
        if (email) emailToUid.set(email, targetUid);
        const cleanUser = { ...u };
        delete cleanUser.id;
        delete cleanUser.uid;
        delete cleanUser.user_id;
        delete cleanUser.source_records;
        delete cleanUser.raw_record;
        userOps.push({
          ref: fb.doc(fb.db, "users", targetUid),
          data: {
            ...cleanUser,
            email,
            coins,
            lifetime_earned: Math.max(coins, lifetime),
            xp: parseCoinNum(u.xp ?? Math.max(coins, lifetime)),
            streak: Number(u.streak || 0),
            account_status: u.account_status || "active",
            migrated_from_hatchable: true
          }
        });
        count++;
      }
      await commitOpsInChunks(fb, userOps, (done, tot) => {
        setImportProgress(15 + (done / tot) * 25, `Syncing users ${done}/${tot}…`);
      });
    }

    if (Array.isArray(data.transactions)) {
      const txnOps = [];
      for (const t of data.transactions) {
        const email = String(t.email || "").trim().toLowerCase();
        const rawUid = String(t.uid || t.user_id || "").trim();
        const targetUid = (email && emailToUid.get(email)) || (rawUid ? "migrated_" + safeDocId(rawUid) : "");
        if (!targetUid) continue;
        const amt = parseCoinNum(t.amount ?? t.coins ?? 0);
        const createdAt = String(t.created_at || t.utc_timestamp || new Date().toISOString()).trim();
        const rawTxId = String(t.transaction_id || t.id || t.reference || "").trim();
        const txDocId = safeDocId(rawTxId || `${email}_${createdAt}_${amt}`);
        txnOps.push({
          ref: fb.doc(fb.db, "users", targetUid, "transactions", txDocId),
          data: {
            title: String(t.title || t.description || t.activity_type || "Coin activity").trim(),
            activity_type: String(t.activity_type || t.title || "Coin activity").trim(),
            amount: amt,
            balance_after: t.balance_after !== undefined ? parseCoinNum(t.balance_after) : null,
            status: String(t.status || "completed").trim(),
            source: String(t.source || "hatchable_json").trim(),
            reference: String(t.reference || rawTxId).trim(),
            created_at: createdAt
          }
        });
        count++;
      }
      await commitOpsInChunks(fb, txnOps, (done, tot) => {
        setImportProgress(40 + (done / tot) * 40, `Syncing transactions ${done}/${tot}…`);
      });
    }
    setImportProgress(82, "Syncing packages, promos, redemptions & settings…");

    if (Array.isArray(data.packages)) {
      for (const p of data.packages) {
        const id = String(p.id || Date.now() + count);
        await fb.setDoc(fb.doc(fb.db, "packages", id), { ...p, id }, { merge: true });
        count++;
      }
    }
    if (Array.isArray(data.promo_codes)) {
      for (const pc of data.promo_codes) {
        const code = String(pc.code || pc.id || "").toUpperCase();
        if (!code) continue;
        await fb.setDoc(fb.doc(fb.db, "promo_codes", code), {
          reward: Number(pc.coin_reward ?? pc.reward ?? 25),
          max_uses: Number(pc.max_uses ?? 100),
          current_uses: Number(pc.current_uses ?? 0),
          expires_at: pc.expires_at || null,
          active: pc.is_active !== false && pc.active !== false,
          created_at: pc.created_at || new Date().toISOString()
        }, { merge: true });
        count++;
      }
    }
    if (Array.isArray(data.tasks)) {
      for (const t of data.tasks) {
        const id = String(t.id || "task_" + Date.now() + "_" + count);
        await fb.setDoc(fb.doc(fb.db, "tasks", id), { ...t, id }, { merge: true });
        count++;
      }
    }
    if (Array.isArray(data.redemptions)) {
      for (const r of data.redemptions) {
        const id = String(r.id || "red_" + Date.now() + "_" + count);
        await fb.setDoc(fb.doc(fb.db, "redemptions", id), { ...r, id }, { merge: true });
        count++;
      }
    }
    if (Array.isArray(data.referrals)) {
      const creditedByReferrer = new Map();
      if (Array.isArray(data.transactions)) {
        data.transactions.forEach(t => {
          const act = String(t.activity_type || t.title || "").toLowerCase();
          const amt = parseCoinNum(t.amount ?? t.coins ?? 0);
          if ((act.includes("referral_reward") || (act.includes("referral") && amt >= 200)) && amt >= 200) {
            const key = String(t.email || t.uid || "").toLowerCase();
            creditedByReferrer.set(key, (creditedByReferrer.get(key) || 0) + 1);
          }
        });
      }
      for (const ref of data.referrals) {
        const id = String(ref.id || "ref_" + Date.now() + "_" + count);
        let st = String(ref.status || "pending").toLowerCase();
        if (ref.rewarded === true || ref.rewarded_at) st = "rewarded";
        if (st !== "rewarded" && Number(ref.checkin_days || 0) >= 3) {
          const rKey = String(ref.referrer_email || ref.referrer_uid || "").toLowerCase();
          const rem = creditedByReferrer.get(rKey) || 0;
          if (rem > 0) {
            st = "rewarded";
            creditedByReferrer.set(rKey, rem - 1);
          }
        }
        await fb.setDoc(fb.doc(fb.db, "referrals", id), { ...ref, id, status: st }, { merge: true });
        count++;
      }
    }
    if (data.settings && typeof data.settings === "object") {
      for (const [k, v] of Object.entries(data.settings)) {
        await fb.setDoc(fb.doc(fb.db, "settings", k), { value: v }, { merge: true });
        count++;
      }
    }

    await logAudit(fb, "admin_snapshot_import", "system", file.name, { count });
    setImportProgress(100, `Completed · ${count} items synced!`);message(`Admin data imported (${count} items synced)!`, true);
    await load();
  } catch (err) {
    message("JSON Import Error: " + (err.message || "Invalid JSON"));
  }
}

function exportFullBackupJson() {
  const backup = {
    exported_at: new Date().toISOString(),
    users: state.data.users,
    packages: state.data.packages,
    promo_codes: state.data.promo_codes,
    tasks: state.data.tasks,
    redemptions: state.data.redemptions,
    referrals: state.data.referrals,
    settings: state.data.settingsMap
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = `leaf-earn-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  message("Full backup JSON downloaded!", true);
}

async function compressImageToDataUrl(file, maxDim = 512) {
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG, WebP or GIF image.");
  }
  if (file.size > 4 * 1024 * 1024) throw new Error("Image must be 4 MB or smaller.");
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("Could not read image."));
      image.src = objectUrl;
    });
    const scale = Math.min(1, maxDim / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.8);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function uploadCpxLogo(file) {
  if (!file) return;
  try {
    const dataUrl = await compressImageToDataUrl(file, 512);
    const input = document.getElementById("cpx-logo-url");
    if (input) input.value = dataUrl;
    const preview = document.getElementById("cpx-logo-preview");
    if (preview) preview.innerHTML = `<img src="${dataUrl}" alt="CPX Logo" style="width:100%;height:100%;object-fit:contain">`;
    message("Logo compressed and ready. Click Save CPX Research Logo.", true);
  } catch (err) {
    message(err.message || "Image compression failed.");
  }
}

function updateTaskCategoryUI(catValue) {
  const f = document.getElementById("task-form");
  if (!f) return;
  const cat = String(catValue || f.elements.category?.value || "YouTube / Video Watch");
  const isVideo = /video/i.test(cat);
  const ratioNote = document.getElementById("task-ratio-note");
  const durWrap = document.getElementById("task-duration-wrap");
  const urlLabel = document.getElementById("task-url-label");
  const urlInput = f.elements.external_url;
  const partnerLabel = document.getElementById("task-partner-label");
  const partnerInput = f.elements.partner_name;
  const reqLabel = document.getElementById("task-req-label");
  const noticeBox = document.getElementById("task-category-notice");

  if (ratioNote) {
    ratioNote.textContent = isVideo
      ? "Recommended Image Ratio: 3:2 (Landscape Video Thumbnail · e.g. 600×400)"
      : "Recommended Image Ratio: 2:2 / 1:1 (Square App/Offer Icon · e.g. 400×400)";
  }
  if (durWrap) durWrap.style.display = isVideo ? "" : "none";
  if (urlLabel) {
    urlLabel.textContent = isVideo
      ? "Video URL (YouTube / Video Link)"
      : cat === "App Offers"
        ? "Partner App / Play Store Link"
        : cat === "Survey Wall"
          ? "Partner Survey Wall URL"
          : "Partner Website / Signup URL";
  }
  if (urlInput) {
    urlInput.placeholder = isVideo
      ? "https://youtu.be/..."
      : cat === "App Offers"
        ? "https://play.google.com/store/apps/details?id=..."
        : "https://...";
  }
  if (partnerLabel) {
    partnerLabel.textContent = isVideo
      ? "Channel / Creator Name"
      : cat === "App Offers"
        ? "App / Developer Name"
        : cat === "Survey Wall"
          ? "Survey Provider Name"
          : "Website / Partner Name";
  }
  if (partnerInput) {
    partnerInput.placeholder = isVideo ? "e.g. Leaf Earn Official" : "e.g. Partner Brand";
  }
  if (reqLabel) {
    reqLabel.textContent = isVideo
      ? "Watch Notes / Instructions"
      : cat === "App Offers"
        ? "App Offer Steps (Install, Register, Open, etc.)"
        : "Verification / Completion Steps";
  }
  if (noticeBox) {
    noticeBox.textContent = isVideo
      ? "YouTube does not permit incentivized views. YouTube / Video Watch entries are shown as non-rewarded information cards; elapsed watch time is not proof of a valid view."
      : cat === "App Offers"
        ? "App Offers use a 2:2 square icon. Enter the partner app download/offer link and clear steps to earn coins."
        : cat === "Survey Wall"
          ? "Survey Wall tasks use a 2:2 square icon. Enter the survey partner URL and eligibility details."
          : "Website / Signup offers use a 2:2 square icon. Enter the partner signup link and verification notes.";
  }
  const prevImg = document.querySelector("#task-image-preview img");
  if (prevImg) {
    prevImg.style.width = isVideo ? "150px" : "100px";
    prevImg.style.height = "100px";
    prevImg.style.aspectRatio = isVideo ? "3/2" : "1/1";
  }
}

async function uploadTaskImage(file) {
  if (!file) return;
  try {
    const dataUrl = await compressImageToDataUrl(file, 420);
    const f = document.getElementById("task-form");
    const isVideo = /video/i.test(String(f?.elements?.category?.value || ""));
    if (f) f.elements.thumbnail_url.value = dataUrl;
    const preview = document.getElementById("task-image-preview");
    if (preview) {
      preview.innerHTML = `<img src="${dataUrl}" alt="Task preview" style="width:${isVideo ? "150px" : "100px"};height:100px;aspect-ratio:${isVideo ? "3/2" : "1/1"};object-fit:cover;border-radius:12px;border:1px solid var(--border)"><small style="display:block;color:var(--muted)">Compressed (${isVideo ? "3:2" : "2:2"}) · Ready to save.</small>`;
    }
    message("Task image compressed & ready!", true);
  } catch (err) {
    message(err.message || "Task image failed.");
  }
}

async function showUserHistory(userId) {
  try {
    const fb = await getFb();
    const u = state.data.users.find(x => x.user_id === userId) || {};
    const snap = await fb.getDocs(fb.collection(fb.db, "users", userId, "transactions"));
    const sortedDocs = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
    const rows = sortedDocs.map(t => {
      const amount = Number(t.amount || 0);
      return `<tr><td>${dateIST(t.created_at)}</td><td><b>${esc(t.title || t.activity_type || "Coin activity")}</b><small style="display:block;color:var(--muted)">${esc(t.activity_type || "")}</small></td><td style="font-weight:800;color:${amount < 0 ? "#b42318" : "#16803d"};white-space:nowrap">${amount > 0 ? "+" : ""}${num(amount)}</td><td>${esc(t.status || "completed")}</td></tr>`;
    }).join("");
    const markup = `<div id="user-history-overlay" style="position:fixed;inset:0;z-index:10000;background:rgba(10,20,14,.62);display:flex;justify-content:flex-end"><section role="dialog" aria-modal="true" style="width:min(820px,100%);height:100dvh;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#fff;padding:22px 18px 80px;box-shadow:-12px 0 40px rgba(0,0,0,.2)"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px"><div><div class="eyebrow">MANAGEMENT · USERS</div><h2 style="margin:5px 0">Coin transaction history (${num(sortedDocs.length)})</h2><p style="margin:0;color:var(--muted)">${esc(u.username || u.name || "Leaf user")} · ${esc(userId)}</p></div><button class="btn btn-line btn-sm" data-admin="history-close">Close</button></div><div style="margin:14px 0" class="notice">Showing all ${num(sortedDocs.length)} recorded coin transactions · Chronological order · All timestamps in IST</div>${table(["Date & time (IST)", "Activity", "Coins", "Status"], rows || '<tr><td colspan="4">No coin transactions found for this user.</td></tr>')}</section></div>`;
    document.getElementById("user-history-overlay")?.remove();
    root.insertAdjacentHTML("beforeend", markup);
  } catch (e) {
    message("Could not load coin history: " + e.message);
  }
}

async function showAllUserHistory() {
  try {
    const fb = await getFb();
    allHistoryCache = [];
    for (const u of state.data.users) {
      const snap = await fb.getDocs(fb.query(fb.collection(fb.db, "users", u.user_id, "transactions"), fb.orderBy("created_at", "desc"))).catch(() => ({ docs: [] }));
      snap.docs.forEach(d => {
        const t = d.data();
        allHistoryCache.push({
          created_at_ist: dateIST(t.created_at),
          created_at: t.created_at || "",
          username: u.username || u.name || "Leaf User",
          email: u.email || "",
          user_id: u.user_id,
          type: t.title || "activity",
          amount: Number(t.amount || 0),
          status: t.status || "completed",
          txn_id: d.id
        });
      });
    }
    allHistoryCache.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const historyRows = allHistoryCache.map(t => `<tr><td>${esc(t.created_at_ist)}</td><td><b>${esc(t.username)}</b><small style="display:block;color:var(--muted)">${esc(t.email)}</small></td><td>${esc(t.type)}</td><td style="font-weight:800;color:${t.amount < 0 ? "#b42318" : "#16803d"}">${t.amount > 0 ? "+" : ""}${num(t.amount)}</td><td>${esc(t.status)}</td></tr>`).join("");
    const markup = `<div id="user-history-overlay" style="position:fixed;inset:0;z-index:10000;background:rgba(10,20,14,.62);display:flex;justify-content:flex-end"><section role="dialog" aria-modal="true" style="width:min(1000px,100%);height:100%;overflow:auto;background:#fff;padding:22px"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap"><div><div class="eyebrow">MANAGEMENT · USERS</div><h2 style="margin:5px 0">All users’ transaction history</h2></div><div style="display:flex;gap:8px"><button class="btn btn-sm" data-admin="export-all-history">Export CSV</button><button class="btn btn-line btn-sm" data-admin="history-close">Close</button></div></div>${table(["Date & time (IST)", "User", "Activity", "Coins", "Status"], historyRows || '<tr><td colspan="5">No history records found.</td></tr>')}</section></div>`;
    document.getElementById("user-history-overlay")?.remove();
    root.insertAdjacentHTML("beforeend", markup);
  } catch (e) {
    message("Could not load history: " + e.message);
  }
}

function exportAllUserHistory() {
  if (!allHistoryCache.length) { message("No history records to export."); return; }
  const headers = ["Date & time (IST)", "UTC timestamp", "User", "Email", "User ID", "Activity", "Coins", "Status", "Transaction ID"];
  const cell = v => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  const csv = [headers.map(cell).join(","), ...allHistoryCache.map(t => [t.created_at_ist, t.created_at, t.username, t.email, t.user_id, t.type, t.amount, t.status, t.txn_id].map(cell).join(","))].join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = "leaf-earn-all-user-history-IST.csv"; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  message("CSV exported · " + num(allHistoryCache.length) + " records.", true);
}

function table(headers, rows) {
  return `<div class="table-wrap"><table class="data-table"><thead><tr>${headers.map(x => `<th>${x}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function stats() {
  const s = state.data.stats || {}, pipeline = ["pending", "under_review", "approved", "processing", "completed", "rejected"];
  const total = pipeline.reduce((n, k) => n + Number(s.redemption_by_status?.[k] || 0), 0);
  return `<div class="stats-grid admin-kpi-grid">${[["Registered Users", s.total_users], ["Active 30d", s.active_users_30d], ["Coins Redeemed", s.coins_redeemed], ["Pending Redemptions", s.pending_redemptions], ["Active Tasks", s.active_tasks], ["Qualified Referrals", (Number(s.referral_qualified) || 0) + " / " + (Number(s.referral_total) || 0)]].map(x => `<div class="stat-card"><small>${x[0]}</small><strong>${x[0] === "Qualified Referrals" ? x[1] : num(x[1])}</strong></div>`).join("")}</div>
  <section class="redemption-summary admin-pipeline"><div class="eyebrow">REDEMPTION PIPELINE</div>
    <div class="pipeline-track">${pipeline.map(k => `<span class="pipeline-segment pipeline-${k}" style="flex:${Math.max(0, Number(s.redemption_by_status?.[k] || 0))};min-width:${Number(s.redemption_by_status?.[k] || 0) > 0 ? "4px" : "0"}"></span>`).join("")}</div>
    <div class="pipeline-legend">${pipeline.map(k => `<div><span>${k.replaceAll("_", " ")}</span><b>${num(s.redemption_by_status?.[k] || 0)}</b></div>`).join("")}</div>
    <small class="pipeline-total">${num(total)} total withdrawal requests</small>
  </section>`;
}

function dataIntegrity() {
  const d = state.data.data_integrity || {};
  const rows = [
    ["User accounts", num(d.user_rows), "Active registered users in Cloud Firestore."],
    ["Current wallet coins held", num(d.total_wallet_coins) + " coins", "Sum of live spendable coins across all user wallets."],
    ["Lifetime earned coins", num(d.recorded_positive_earnings) + " coins", "Cumulative coins earned across all accounts."],
    ["Referrals", num(d.referral_credited_rows) + " / " + num(d.referral_total), "Qualified referrals rewarded vs total referral signups."],
    ["Weekly contest standings", num(d.weekly_participants) + " qualified players (100+ coins)", "Top players ranked by lifetime earned coins."]
  ];
  return `<section class="panel data-integrity-panel"><div class="screen-title"><h2>Data Integrity Audit</h2><p>Live cross-checks from Cloud Firestore collections.</p></div>${table(["Source", "Stored value", "What it means"], rows.map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join(""))}</section>`;
}

function migrationPanel() {
  return `<section class="panel" style="margin:16px 0;border:1.5px solid #bbf7d0;background:#f8fdf9">
    <div class="screen-title"><h2>Hatchable Data Migration &amp; Backup</h2><p>Import all users + transaction history from Hatchable CSV, and sync full Admin Panel data (packages, promo codes, settings, redemptions) in one click.</p></div>
    <div class="stats-grid">
      <div class="field"><label>1. Import Hatchable Users &amp; History (CSV)</label><input id="hatchable-csv-file" type="file" accept=".csv,text/csv"><small>Supports Hatchable exported user/history CSV files.</small></div>
      <div class="field"><label>2. Import Admin &amp; App Data (JSON)</label><input id="admin-json-file" type="file" accept=".json,application/json"><small>Restores packages, promo codes, tasks, redemptions &amp; settings.</small></div>
    </div>
    <div id="live-import-box" style="margin:10px 0;padding:12px;border-radius:12px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12.5px;font-weight:800">
        <span id="live-import-status">Ready · Current Users: ${num(state.data?.users?.length || 0)}</span>
        <span id="live-import-pct">0%</span>
      </div>
      <div style="height:8px;background:#d1fae5;border-radius:999px;overflow:hidden;margin-top:8px">
        <div id="live-import-bar" style="width:0%;height:100%;background:#16a34a;transition:width .2s ease"></div>
      </div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
      <button type="button" class="btn btn-sm" data-admin="export-full-backup">Download Full Backup JSON</button>
    </div>
  </section>`;
}

function overview() {
  const c = state.data.contest || {};
  const rows = (c.standings || []).map(x => `<tr><td><b>#${x.rank}</b></td><td>${esc(x.username)}</td><td>${num(x.coins)}</td><td><span class="tag approved">🏆 +${num(x.prize)} coins</span></td></tr>`).join("");
  const contest = `<section class="panel contest-admin-panel"><div class="screen-title"><h2>Current Weekly Contest · Qualified Standings (100+ Coins)</h2><p>#1: 800 · #2: 600 · #3: 500 · #4–5: 300 · #6–7: 200 · #8–10: 100 coins (Only users with 100+ weekly eligible coins qualify)</p></div>${table(["Rank", "Participant", "Weekly Score", "Prize"], rows || '<tr><td colspan="4">No players have reached 100+ weekly eligible coins yet.</td></tr>')}</section>`;

  const lwCount = Number(c.last_week_qualified_count || 0);
  const lwDone = !!c.last_week_distributed;
  const lwRows = (c.last_week_standings || []).map(x => `<tr><td><b>#${x.rank}</b></td><td>${esc(x.username)}</td><td>${num(x.coins)}</td><td><span class="tag ${lwDone ? "neutral" : "approved"}">🏆 +${num(x.prize)} coins</span></td></tr>`).join("");
  const lastWeekSection = `<section class="panel" style="margin:14px 0;border:1.5px solid ${lwDone ? "#e5e7eb" : "#bbf7d0"}">
    <div class="screen-title" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
      <div>
        <h2>Distribute Last Weekly Leaderboard Prize</h2>
        <p style="margin:4px 0 0;font-weight:700;color:#15803d">${num(lwCount)} ${lwCount === 1 ? "participant" : "participants"} participated (qualified with 100+ coins · Week ${esc(c.last_week_key || "")})</p>
      </div>
      <button type="button" class="btn btn-sm ${lwDone || lwCount === 0 ? "btn-line" : ""}" data-admin="distribute-top10" ${lwDone || lwCount === 0 ? "disabled" : ""}>${lwDone ? "✓ Prizes Distributed (Locked)" : lwCount === 0 ? "No Eligible Participants" : `Distribute Prize (${Math.min(10, lwCount)} Winners)`}</button>
    </div>
    ${table(["Rank", "Qualified Participant", "Last Week Score", "Reward"], lwRows || '<tr><td colspan="4">0 participants qualified (100+ coins) in last week’s leaderboard.</td></tr>')}
  </section>`;

  return `<div class="screen-title"><h1>Overview</h1><p>Key account, activity and withdrawal metrics at a glance.</p></div>${stats()}${contest}${lastWeekSection}${dataIntegrity()}`;
}

function tasksV2() {
  const categories = ["YouTube / Video Watch", "Other Video Platform", "App Offers", "Website / Signup", "Survey Wall"];
  const allTasks = state.data.tasks || [], archivedCount = allTasks.filter(x => !!x.deleted_at).length;
  const t = allTasks.filter(x => state.showArchivedTasks ? !!x.deleted_at : !x.deleted_at).map(x => {
    const archived = !!x.deleted_at;
    const isVid = /video/i.test(String(x.category || ""));
    return `<tr><td>${x.thumbnail_url ? `<img src="${esc(x.thumbnail_url)}" alt="" style="width:${isVid ? "54px" : "40px"};height:${isVid ? "36px" : "40px"};object-fit:cover;border-radius:7px;vertical-align:middle;margin-right:7px">` : ""}<b>${esc(x.title)}</b><small style="display:block;color:var(--muted)">${esc(x.category)}${x.partner_name ? " · " + esc(x.partner_name) : ""}</small></td><td>${num(x.reward_coins)}</td><td>${isVid ? num(x.video_duration_seconds || 30) + " sec" : "2:2 Offer"}</td><td><span class="tag ${x.active !== false && !archived ? "" : "neutral"}">${archived ? "Archived" : x.active !== false ? "Active" : "Inactive"}</span></td><td><div style="display:flex;gap:5px;flex-wrap:wrap"><button class="btn btn-sm btn-line" data-admin="task-edit" data-id="${esc(x.id)}">Edit</button>${!archived ? `<button class="btn btn-sm btn-line" data-admin="task-toggle" data-id="${esc(x.id)}">${x.active !== false ? "Deactivate" : "Activate"}</button><button class="btn btn-sm btn-danger" data-admin="task-delete" data-id="${esc(x.id)}">Delete</button>` : ""}</div></td></tr>`;
  }).join("");

  const s = (state.data.submissions || []).map(x => `<tr><td>${esc(x.username || String(x.user_id || "").slice(0, 10))}</td><td>${esc(x.title)}</td><td>${num(x.reward_coins)}</td><td>${esc(x.proof_text || "—")}</td><td>${date(x.submitted_at)}</td><td>${x.status === "pending" ? `<button class="btn btn-sm" data-admin="task-review" data-id="${esc(x.id)}" data-uid="${esc(x.user_id || x.uid || "")}" data-status="approved">Approve</button> <button class="btn btn-sm btn-danger" data-admin="task-review" data-id="${esc(x.id)}" data-uid="${esc(x.user_id || x.uid || "")}" data-status="rejected">Reject</button>` : esc(x.status)}</td></tr>`).join("");

  return `<div class="screen-title"><h1>Task &amp; offer management</h1><p>Create and maintain the active task catalogue. Video tasks use 3:2 thumbnails; App/Website/Survey offers use 2:2 square icons.</p></div>
  <section class="panel" style="margin-bottom:14px"><h3 id="task-form-heading">Create a task</h3>
    <form id="task-form" novalidate><input type="hidden" name="id" value="">
      <div class="stats-grid">
        <div class="field"><label>Category</label><select name="category" id="task-category-select">${categories.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}</select></div>
        <div class="field"><label>Title</label><input name="title" required maxlength="100" placeholder="Enter task or offer title"></div>
        <div class="field"><label>Reward coins</label><input name="reward_coins" type="number" min="0" max="100000" value="25"></div>
        <div class="field" id="task-duration-wrap"><label>Required watch duration (seconds)</label><input name="video_duration_seconds" type="number" min="0" max="86400" value="30"></div>
      </div>
      <div class="field"><label id="task-partner-label">Channel / Creator Name</label><input name="partner_name" maxlength="100" placeholder="e.g. Leaf Earn Official"></div>
      <div class="field"><label>Upload task image</label><input name="task_image_file" id="task-image-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif"><small id="task-ratio-note" style="font-weight:700;color:#15803d">Recommended Image Ratio: 3:2 (Landscape Video Thumbnail · e.g. 600×400)</small><div id="task-image-preview" style="margin-top:9px"></div></div>
      <div class="field"><label>Thumbnail URL (optional fallback)</label><input name="thumbnail_url" type="text" placeholder="https://..."></div>
      <div class="field"><label id="task-url-label">Video URL (YouTube / Video Link)</label><input name="external_url" type="text" placeholder="https://youtu.be/..."></div>
      <div class="field"><label>Description / Instructions</label><textarea name="description" rows="2" required maxlength="500" placeholder="Clear instructions for the user"></textarea></div>
      <div class="field"><label id="task-req-label">Watch Notes / Instructions</label><input name="requirements" maxlength="500" placeholder="Optional verification notes"></div>
      <label style="font-size:12px"><input type="checkbox" name="active" checked> Active</label>
      <p class="notice" id="task-category-notice" style="margin:10px 0">YouTube does not permit incentivized views. YouTube / Video Watch entries are shown as non-rewarded information cards; elapsed watch time is not proof of a valid view.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" id="task-save-button" data-admin="task-save-direct" onclick="window.__leafSaveTask && window.__leafSaveTask()">Create task</button><button class="btn btn-line" type="button" data-admin="task-form-reset">Clear form</button></div><div id="task-inline-feedback" role="status" aria-live="polite" style="display:none;margin-top:12px;padding:11px 14px;border-radius:12px;font-size:13px;font-weight:800"></div>
    </form>
  </section>
  <div class="section-head task-catalogue-head"><h2>Task catalogue</h2><button type="button" class="btn btn-sm btn-line" data-admin="tasks-archived-toggle">${state.showArchivedTasks ? "Show Active Tasks" : `Show Archived (${num(archivedCount)})`}</button></div>
  ${table(["Task", "Reward", "Type / Duration", "Status", "Actions"], t || '<tr><td colspan="5">No tasks found.</td></tr>')}
  <div class="section-head"><h2>Submission review queue</h2></div>
  ${table(["User", "Task", "Reward", "Proof note", "Submitted", "Review"], s || '<tr><td colspan="6">No submissions waiting.</td></tr>')}`;
}

function redemptions() {
  const filters = ["pending", "under_review", "approved", "completed", "rejected"];
  const selected = state.redemptionFilter || "pending";
  const rows = state.data.redemptions.filter(r => r.status === selected).map(r => {
    const gift = r.payment_method !== "upi", id = esc(r.id), status = esc(r.status);
    let action = "";
    if (!["completed", "rejected"].includes(r.status)) {
      if (gift) action = `<form class="issue-code-form" data-request="${id}" data-uid="${esc(r.user_id)}" data-value="${r.gift_value_inr}"><div class="field"><label>Redeem Code</label><input name="gift_card_code" maxlength="100" autocomplete="off" placeholder="Enter authorized Google Play code" required></div><button class="btn btn-sm">Approve &amp; Send Code</button></form>`;
      else action = `<div class="field"><label>Transaction UTR / Reference Number</label><input id="utr-${id}" maxlength="100" placeholder="Enter actual bank UTR"></div><button class="btn btn-sm" data-admin="mark-paid" data-id="${id}" data-uid="${esc(r.user_id)}" data-value="${r.gift_value_inr}">Mark Paid</button>`;
      action += `<div class="redemption-admin-actions"><button class="btn btn-sm btn-line" data-admin="redemption-status" data-id="${id}" data-uid="${esc(r.user_id)}" data-status="under_review">Move to Under Review</button><button class="btn btn-sm btn-danger" data-admin="redemption-status" data-id="${id}" data-status="rejected" data-uid="${esc(r.user_id)}" data-coins="${r.coin_cost}">Reject with Reason</button></div>`;
    }
    const copy = r.upi_id ? `<button class="btn btn-sm btn-line" data-admin="copy-upi" data-upi="${esc(r.upi_id)}">Copy UPI ID</button>` : "";
    return `<article class="redemption-admin-card"><div class="redemption-admin-top"><div><b>${esc(r.username || "Leaf user")}</b><small>${esc(String(r.user_id).slice(0, 14))}… · ${date(r.created_at)}</small></div><span class="tag ${r.status === "rejected" ? "rejected" : r.status === "completed" ? "approved" : "pending"}">${status.replaceAll("_", " ")}</span></div><div class="redemption-admin-value"><div><small>${gift ? "Google Play Gift Card" : "UPI payout"}</small><strong>₹${num(r.gift_value_inr)}</strong></div><div><small>Coins held</small><strong>${num(r.coin_cost)}</strong></div></div><div class="redemption-admin-meta"><small>Request ID: ${id}</small>${r.upi_id ? `<small>UPI ID: <b>${esc(r.upi_id)}</b> ${copy}</small>` : ""}${r.fulfillment_reference ? `<small>Payment UTR / ref: ${esc(r.fulfillment_reference)}</small>` : ""}${r.admin_note ? `<small>Admin note: ${esc(r.admin_note)}</small>` : ""}${r.refunded_at ? `<small class="refund-label">Coins refunded · ${date(r.refunded_at)}</small>` : ""}</div>${r.gift_card_code ? `<div class="issued-code"><small>Code sent</small><b>${esc(r.gift_card_code)}</b></div>` : ""}${action ? `<div class="redemption-admin-actions">${action}</div>` : ""}</article>`;
  }).join("");
  return `<div class="screen-title"><h1>Withdrawal requests</h1><p>Review requests, send Google Play codes, record real UPI payment references, or reject with an auditable reason.</p></div><div class="tabs redemption-filter-tabs">${filters.map(f => `<button data-admin="redemption-filter" data-filter="${f}" class="${selected === f ? "active" : ""}">${f.replaceAll("_", " ")}</button>`).join("")}</div><div class="redemption-admin-list">${rows || `<div class="panel"><div class="empty">No ${selected.replaceAll("_", " ")} requests.</div></div>`}</div>`;
}

function users() {
  const f = state.filter.toLowerCase();
  const verifiedUsers = state.data.users.filter(u => u.is_verified_creator === true);
  const visibleUsers = state.data.users.filter(u => (!state.verifiedOnly || u.is_verified_creator === true) && `${u.username} ${u.name} ${u.email} ${u.user_id} ${u.referral_code}`.toLowerCase().includes(f));
  const rows = visibleUsers.map(u => `<tr><td><button type="button" class="btn btn-sm btn-line" data-copy-username="${esc("@" + String(u.username || "").replace(/^@+/, ""))}">${esc("@" + String(u.username || "").replace(/^@+/, ""))} ⧉</button> ${u.is_verified_creator ? '<span class="tag approved">✓ Verified Creator</span>' : ""}<small style="display:block;color:var(--muted)">${esc(u.email || "No email")}</small><small style="display:block;color:var(--muted)">Code: ${esc(u.referral_code || "—")}</small></td><td><b>${num(u.balance)}</b></td><td>${num(u.lifetime_earned)}</td><td><span class="tag ${u.account_status === "active" ? "" : "rejected"}">${esc(u.account_status)}</span></td><td>${num(u.recent_referrals_7d || 0)} referrals in 7 days</td><td>${date(u.created_at)}</td><td style="display:flex;gap:5px;flex-wrap:wrap"><button class="btn btn-sm btn-soft" data-admin="view-history" data-user="${esc(u.user_id)}">View History</button> <button class="btn btn-sm btn-line" data-admin="creator-toggle" data-user="${esc(u.user_id)}" data-enabled="${!u.is_verified_creator}">${u.is_verified_creator ? "Revoke Creator" : "Grant Creator"}</button> <button class="btn btn-sm btn-soft" data-admin="secret-award" data-user="${esc(u.user_id)}">Award Secret Badge</button> <button class="btn btn-sm btn-soft" data-admin="adjust" data-user="${esc(u.user_id)}">Adjust coins</button> <button class="btn btn-sm btn-line" data-admin="status" data-user="${esc(u.user_id)}" data-status="${esc(u.account_status)}">${u.account_status === "active" ? "Suspend" : "Reactivate"}</button> ${u.account_status === "banned" ? "" : `<button class="btn btn-sm btn-danger" data-admin="ban" data-user="${esc(u.user_id)}">Ban</button>`} <button class="btn btn-sm btn-line" data-admin="delete-user" data-user="${esc(u.user_id)}">Remove</button></td></tr>`).join("");

  return `<div class="screen-title"><h1>User management</h1><p>Manage wallet coins, Verified Creator badges, Secret Badges, and account statuses in Cloud Firestore.</p><button class="btn btn-soft" data-admin="all-user-history">View all users’ transaction history</button></div>
  <section class="panel" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h3 style="margin:0">Verified Creators · ${num(verifiedUsers.length)}</h3></div><button type="button" class="btn ${state.verifiedOnly ? "" : "btn-line"}" data-verified-filter="true">${state.verifiedOnly ? "Show all users" : "Show verified only"}</button></div><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">${verifiedUsers.map(v => `<span class="tag approved">✓ ${esc(v.username || v.email || "User")}</span>`).join("") || '<span style="color:var(--muted)">No active Verified Creator badges.</span>'}</div></section>
  <section class="panel" style="margin-bottom:14px"><h3>Exclusive Creator Badge</h3><p>Grant or revoke the Verified Creator badge using exact @username or email address.</p><form id="creator-badge-form" style="display:flex;gap:8px;flex-wrap:wrap"><input name="username" type="text" placeholder="@username or email address" required style="flex:1;min-width:160px"><select name="enabled"><option value="true">Grant badge</option><option value="false">Revoke badge</option></select><button class="btn" type="submit">Apply</button></form></section>
  <div class="field"><label>Search users</label><input id="user-search" placeholder="Search username, email, user ID or referral code" value="${esc(state.filter)}"></div>
  ${table(["User", "Available coins", "Lifetime earned", "Status", "Referral pattern", "Joined", "Actions"], rows || '<tr><td colspan="7">No users match your search.</td></tr>')}`;
}

function promoCodes() {
  const rows = (state.data.promo_codes || []).map(p => `<tr><td><b>${esc(p.code)}</b></td><td>${num(p.coin_reward)}</td><td>${num(p.current_uses)} / ${num(p.max_uses)}</td><td>${p.expires_at ? date(p.expires_at) : "No expiry"}</td><td><span class="tag ${p.is_active ? "" : "neutral"}">${p.is_active ? "Active" : "Inactive"}</span></td><td><button class="btn btn-sm btn-soft" data-admin="promo-toggle" data-id="${esc(p.id)}" data-active="${!p.is_active}">${p.is_active ? "Deactivate" : "Activate"}</button> <button class="btn btn-sm btn-line" data-admin="promo-edit" data-id="${esc(p.id)}">Edit</button> <button class="btn btn-sm btn-danger" data-admin="promo-delete" data-id="${esc(p.id)}">Delete</button></td></tr>`).join("");
  return `<div class="screen-title"><h1>Promo codes</h1><p>Create bonus codes and monitor their usage.</p></div>
  <div class="panel" style="margin-bottom:14px"><form id="promo-form"><div class="stats-grid">
    <div class="field"><label>Code</label><input name="code" required maxlength="32" placeholder="LEAF100" style="text-transform:uppercase"></div>
    <div class="field"><label>Coin reward</label><input name="coin_reward" type="number" min="1" required></div>
    <div class="field"><label>Maximum uses</label><input name="max_uses" type="number" min="1" value="100" required></div>
    <div class="field"><label>Expiry (optional)</label><input name="expires_at" type="datetime-local"></div>
  </div><button class="btn">Create promo code</button></form></div>
  ${table(["Code", "Reward", "Uses", "Expiry", "Status", "Action"], rows || '<tr><td colspan="6">No promo codes created.</td></tr>')}`;
}

function packages() {
  const section = method => {
    const rows = state.data.packages.filter(p => (p.payment_method || "google_play") === method).map(p => `<tr><td>${num(p.coins_required)}</td><td>₹${num(p.value_inr)}</td><td><span class="tag ${p.active !== false ? "" : "neutral"}">${p.active !== false ? "Enabled" : "Disabled"}</span></td><td>${p.inventory_count === null || p.inventory_count === undefined ? "Manual / on-demand" : num(p.inventory_count)}</td><td>${num(p.per_user_limit || 2)}</td><td>${num(p.daily_limit || 100)}</td><td><button class="btn btn-sm btn-soft" data-admin="package-edit" data-id="${esc(p.id)}">Edit</button></td></tr>`).join("");
    return `<section class="panel payout-package-section"><h2>${method === "upi" ? "UPI Payout Packages" : "Google Play Gift Card Packages"}</h2>${table(["Coins required", "₹ value", "Status", "Inventory", "Per-user limit", "Daily limit", "Edit"], rows || '<tr><td colspan="7">No packages.</td></tr>')}</section>`;
  };
  return `<div class="screen-title" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px"><div><h1>Payout Packages (Gift Cards &amp; UPI)</h1><p>Configure each payout method independently, including coin cost, INR value and request limits.</p></div><button type="button" class="btn btn-sm" data-admin="seed-standard-packages">Sync ₹30, ₹50 &amp; ₹100 Packages</button></div>
  ${section("google_play")}${section("upi")}
  <section class="panel"><h2>Add payout package</h2><form id="package-form"><div class="stats-grid">
    <div class="field"><label>Payment method</label><select name="payment_method"><option value="google_play">Google Play Gift Card</option><option value="upi">UPI Payout</option></select></div>
    <div class="field"><label>Coin cost</label><input name="coins_required" type="number" min="1" required></div>
    <div class="field"><label>₹ INR amount</label><input name="value_inr" type="number" min="1" required></div>
    <div class="field"><label>Per-user limit</label><input name="per_user_limit" type="number" min="1" value="2" required></div>
    <div class="field"><label>Daily limit</label><input name="daily_limit" type="number" min="1" value="100" required></div>
    <div class="field"><label>Inventory (blank = manual)</label><input name="inventory_count" type="number" min="0" placeholder="Blank = manual / on-demand"></div>
  </div><label><input type="checkbox" name="active" checked> Enabled</label><button class="btn" style="display:block;margin-top:12px">Add package</button></form></section>`;
}

function rewards() {
  const s = state.data.settingsMap || {};
  const daily = Array.isArray(s.checkin_rewards) ? s.checkin_rewards : [5, 10, 10, 15, 20, 20, 25];
  const spin = s.spin_rewards || [{ coins: 1, label: "1 Coin", weight: 35 }, { coins: 5, label: "5 Coins", weight: 30 }, { coins: 10, label: "10 Coins", weight: 20 }, { coins: 15, label: "15 Coins", weight: 10 }, { coins: 20, label: "20 Coins", weight: 4 }, { coins: 30, label: "30 Coins", weight: 1 }];
  const scratch = s.scratch_rewards || [{ coins: 4, weight: 35 }, { coins: 8, weight: 30 }, { coins: 15, weight: 20 }, { coins: 25, weight: 15 }];
  const ref = s.referral_reward ?? 200;
  const mystery = s.mystery_box_settings || { required_seeds: 11, daily_limit: 1, rewards: [{ coins: 15, weight: 35 }, { coins: 25, weight: 35 }, { coins: 50, weight: 20 }, { coins: 100, weight: 10 }] };
  const cfg = s.app_config || {};

  return `<div class="screen-title"><h1>Reward configuration</h1><p>All earning values are stored in Firestore and applied across the app.</p></div>
  <div class="panel"><form id="rewards-form">
    <div class="field"><label>7-day check-in coins (comma-separated)</label><input name="checkin_rewards" value="${esc(daily.join(","))}"></div>
    <div class="field"><label>Spin reward segments (JSON: label, coins, weight)</label><textarea name="spin_rewards" rows="5">${esc(JSON.stringify(spin, null, 2))}</textarea></div>
    <div class="field"><label>Scratch reward segments (JSON: coins, weight)</label><textarea name="scratch_rewards" rows="5">${esc(JSON.stringify(scratch, null, 2))}</textarea></div>
    <div class="field"><label>Referral reward coins</label><input name="referral_reward" type="number" min="0" value="${num(ref)}"></div>
    <div class="field"><label>Latest APK Download Link (for Refer &amp; Earn)</label><input name="apk_download_url" type="url" maxlength="400" placeholder="https://github.com/sycogreen/Leaf-Earn-App/releases/latest/download/Leaf-Earn.apk" value="${esc(s.apk_download_url || "https://github.com/sycogreen/Leaf-Earn-App/releases/latest/download/Leaf-Earn.apk")}"><small>Users' referral share link will attach ?ref=CODE to this URL.</small></div>
    <h3>Daily Mystery Box Settings</h3>
    <div class="stats-grid">
      <div class="field"><label>Required leaves</label><input name="mystery_required_seeds" type="number" min="1" max="11" value="${num(mystery.required_seeds || 11)}"></div>
      <div class="field"><label>Daily box limit</label><input name="mystery_daily_limit" type="number" min="1" max="10" value="${num(mystery.daily_limit || 1)}"></div>
    </div>
    <div class="field"><label>Mystery rewards JSON (coins, weight)</label><textarea name="mystery_rewards" rows="4">${esc(JSON.stringify(mystery.rewards || [], null, 2))}</textarea></div>
    <div class="field"><label>Official Telegram channel URL</label><input name="telegram_channel_url" type="url" maxlength="300" value="${esc(s.telegram_channel_url || "https://t.me/LeafEarnOfficial")}"></div>
    <div class="field"><label>Support email</label><input name="support_email" type="email" maxlength="200" value="${esc(cfg.support_email || "sycogreen1@gmail.com")}"></div>
    <div class="stats-grid">
      <div class="field"><label>Free spin attempts / day</label><input name="spin_daily_limit" type="number" min="1" max="5" value="${num(cfg.spin_daily_limit || 5)}"></div>
      <div class="field"><label>Free scratch attempts / day</label><input name="scratch_daily_limit" type="number" min="1" max="5" value="${num(cfg.scratch_daily_limit || 5)}"></div>
    </div>
    <label><input name="maintenance_mode" type="checkbox" ${cfg.maintenance_mode ? "checked" : ""}> Maintenance mode</label>
    <button class="btn" style="display:block;margin-top:15px">Save reward settings</button>
  </form></div>`;
}

function referralTracking() {
  const rawAll = state.data.referrals || [];
  const userMap = new Map((state.data.users || []).map(u => [u.user_id, u]));
  const isCredited = r => r.status === "rewarded" || r.rewarded === true || !!r.rewarded_at;
  const getPriority = r => {
    if (isCredited(r)) return 5;
    const d = Math.min(3, Math.max(0, Number(r.checkin_days || 0)));
    if (d >= 3) return 1;
    if (d === 2) return 2;
    if (d === 1) return 3;
    return 4;
  };
  const all = [...rawAll].sort((a, b) => {
    const pa = getPriority(a), pb = getPriority(b);
    if (pa !== pb) return pa - pb;
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
    return tb - ta;
  });
  const ready = all.filter(r => Number(r.checkin_days || 0) >= 3 && !isCredited(r)).length;
  const flagged = all.filter(r => isCredited(r)).length;
  const cards = all.map(r => {
    const refd = userMap.get(r.referred_uid) || {};
    const refr = userMap.get(r.referrer_uid) || {};
    const days = Math.min(3, Number(r.checkin_days || 0)), credited = isCredited(r), isReady = days >= 3 && !credited;
    return `<article class="panel" style="margin:0 0 12px;display:grid;gap:12px">
      <div><small style="font-size:10px;font-weight:800;letter-spacing:1px;color:var(--muted)">REFERRED USER</small><div style="font-weight:800;font-size:15px">${esc(refd.name || r.referred_username || "User")}</div><small style="display:block;color:var(--muted)">${esc(r.referred_uid || "—")}</small><small style="display:block;color:var(--muted)">${esc(refd.email || r.referred_email || "")}</small></div>
      <div><small style="font-size:10px;font-weight:800;letter-spacing:1px;color:var(--muted)">REFERRER</small><div style="font-weight:800;font-size:15px">${esc(refr.name || refr.username || r.referrer_uid || "—")}</div><small style="display:block;color:var(--muted)">${esc(r.referrer_uid || "—")}</small><small style="display:block;color:var(--muted)">${esc(refr.email || r.referrer_email || "")}</small></div>
      <div><small style="font-size:10px;font-weight:800;letter-spacing:1px;color:var(--muted)">SIGNUP DATE (IST)</small><div style="font-weight:700">${dateIST(r.created_at)}</div></div>
      <div><small style="font-size:10px;font-weight:800;letter-spacing:1px;color:var(--muted)">DAILY CHECK-INS</small><div style="font-weight:800">${days}/3</div></div>
      <div><small style="font-size:10px;font-weight:800;letter-spacing:1px;color:var(--muted)">REWARD STATUS</small><div style="margin-top:4px">${credited ? '<span class="tag approved">Transaction verified</span>' : isReady ? '<span class="tag pending">Ready · 200 coins</span>' : '<span class="tag neutral">In progress</span>'}</div></div>
      <div><small style="font-size:10px;font-weight:800;letter-spacing:1px;color:var(--muted)">ADMIN ACTION</small><div style="margin-top:4px">${isReady ? `<button class="btn btn-sm" data-admin="referral-credit" data-id="${esc(r.id)}" data-referrer="${esc(r.referrer_uid)}">Credit 200 Coins</button>` : credited ? '<b style="color:#16803d">Transaction recorded</b>' : '<span style="color:var(--muted)">Waiting for 3/3</span>'}</div></div>
    </article>`;
  }).join("");
  return `<div class="screen-title" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px"><div><h1>Referral Tracking</h1><p>Live progress from distinct daily check-ins. Referrer reward: 200 coins after 3/3.</p></div><button type="button" class="btn btn-sm" data-admin="sync-all-referrals">Sync All Check-ins</button></div>
  <div class="stats-grid">
    <div class="stat-card"><small>Total referrals</small><strong>${num(all.length)}</strong></div>
    <div class="stat-card"><small>Ready for manual credit</small><strong>${num(ready)}</strong></div>
    <div class="stat-card"><small>Flagged credited</small><strong>${num(flagged)}</strong></div>
    <div class="stat-card"><small>Ledger matched</small><strong>${num(flagged)}</strong></div>
    <div class="stat-card"><small>Transactions verified</small><strong>${num(flagged)}</strong></div>
  </div>
  <div>${cards || '<div class="panel"><div class="empty">No referral signups found.</div></div>'}</div>`;
}

function announcements() {
  return `<div class="screen-title"><h1>Announcements</h1><p>Send an in-app &amp; push notification to all active users with page redirect.</p></div><div class="panel"><form id="announce-form">
    <div class="field"><label>Title</label><input name="title" required maxlength="100" placeholder="CPX Research Surveys Are Live!"></div>
    <div class="field"><label>Notification Icon</label><select name="icon">
      <option value="announcement">📣 Megaphone / Announcement</option>
      <option value="coin">🪙 Gold Leaf Coin</option>
      <option value="gift">🎁 Gift Box / Bonus</option>
      <option value="trophy">🏆 Trophy / Contest</option>
      <option value="bell">🔔 Bell / Alert</option>
    </select></div>
    <div class="field"><label>Redirect Page (on notification tap)</label><select name="screen">
      <option value="home">Home Screen</option>
      <option value="surveys">Surveys (CPX Research)</option>
      <option value="tasks">Tasks Marketplace</option>
      <option value="leaderboard">Weekly Leaderboard</option>
      <option value="checkin">Daily Check-in</option>
      <option value="spin">Spin &amp; Win</option>
      <option value="scratch">Scratch &amp; Win</option>
      <option value="quiz">Easy Math Quiz</option>
      <option value="wallet">Wallet &amp; Payouts</option>
      <option value="refer">Refer &amp; Earn</option>
      <option value="profile">Profile</option>
    </select></div>
    <div class="field"><label>Message</label><textarea name="body" rows="4" required maxlength="500"></textarea></div>
    <button class="btn">Publish announcement</button>
  </form></div>`;
}

function cpxSurveyPanel() {
  const enabled = state.data.cpx_surveys_enabled === true;
  const savedLogo = String(state.data.settingsMap?.cpx_research_logo_url || "");
  const endpoint = "https://leaf-earn-1.web.app/api/postback/cpx?status={status}&trans_id={trans_id}&user_id={user_id}&amount_local={amount_local}&amount_usd={amount_usd}&hash={secure_hash}";
  return `<section class="panel" style="margin:16px 0;border:1px solid #d8e5d7"><div class="screen-title"><h2>CPX Research · Surveys</h2><p>App ID 38109 · Survey wall &amp; logo configuration.</p></div>
    <label style="display:flex;align-items:center;gap:12px;padding:12px 0;font-weight:800"><input type="checkbox" data-admin-config="cpx_surveys_enabled" ${enabled ? "checked" : ""} style="width:20px;height:20px;accent-color:#16A34A">Enable CPX Research Surveys Wall</label>
    <form id="cpx-logo-form" style="margin-top:12px;padding-top:14px;border-top:1px solid var(--border)"><h3 style="margin:0 0 10px">Image / Logo Upload</h3>
      <div class="field"><label>Upload image file</label><input id="cpx-logo-file" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG, WebP · max 4 MB</small></div>
      <div class="field"><label>Or image URL (optional)</label><input id="cpx-logo-url" name="image_url" type="text" value="${esc(savedLogo)}"></div>
      <div id="cpx-logo-preview" style="width:112px;height:112px;border:1px solid var(--border);border-radius:14px;background:#f4f6f9;display:flex;align-items:center;justify-content:center;overflow:hidden;margin:8px 0 12px">${savedLogo ? `<img src="${esc(savedLogo)}" style="width:100%;height:100%;object-fit:contain">` : '<span style="font-size:34px">📊</span>'}</div>
      <button class="btn" type="submit">Save CPX Research Logo</button>
    </form>
    <div class="field" style="margin-top:14px"><label>Live CPX Postback URL</label><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input id="cpx-postback-url" readonly value="${esc(endpoint)}" style="min-width:0;flex:1"><button type="button" class="btn btn-sm" data-admin="copy-cpx-postback">Copy</button></div></div>
  </section>`;
}

function drexiOfferwallPanel() {
  const enabled = state.data.drexi_offerwall_enabled === true;
  const savedAppId = String(state.data.settingsMap?.drexi_app_id || "drx_leaf_earn");
  const savedLogo = String(state.data.settingsMap?.drexi_logo_url || "");
  const endpoint = "https://leaf-earn-app.vercel.app/api/drexi?user_id={user_id}&reward_amount={reward_amount}&payout_inr={payout_inr}&transaction_id={transaction_id}&offer_id={offer_id}&security_hash={security_hash}";
  return `<section class="panel" style="margin:16px 0;border:1px solid #d8e5d7"><div class="screen-title"><h2>Drexi 10 · Offerwall</h2><p>App ID ${esc(savedAppId)} · Tasks &amp; Apps offerwall configuration.</p></div>
    <label style="display:flex;align-items:center;gap:12px;padding:12px 0;font-weight:800"><input type="checkbox" data-admin-config="drexi_offerwall_enabled" ${enabled ? "checked" : ""} style="width:20px;height:20px;accent-color:#16A34A">Enable Drexi 10 Offerwall</label>
    <form id="drexi-settings-form" style="margin-top:12px;padding-top:14px;border-top:1px solid var(--border)">
      <div class="field"><label>Drexi 10 App ID</label><input id="drexi-app-id" name="drexi_app_id" type="text" value="${esc(savedAppId)}" placeholder="drx_leaf_earn" required></div>
      <h3 style="margin:12px 0 10px">Offerwall Logo Upload</h3>
      <div class="field"><label>Upload image file</label><input id="drexi-logo-file" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG, WebP · max 4 MB</small></div>
      <div class="field"><label>Or image URL (optional fallback)</label><input id="drexi-logo-url" name="drexi_logo_url" type="text" value="${esc(savedLogo)}" placeholder="https://..."></div>
      <div id="drexi-logo-preview" style="width:112px;height:112px;border:1px solid var(--border);border-radius:14px;background:#f4f6f9;display:flex;align-items:center;justify-content:center;overflow:hidden;margin:8px 0 12px">${savedLogo ? `<img src="${esc(savedLogo)}" style="width:100%;height:100%;object-fit:contain">` : '<span style="font-size:34px">🎯</span>'}</div>
      <button class="btn" type="submit">Save Drexi 10 Settings</button>
    </form>
    <div class="field" style="margin-top:14px"><label>Live Drexi 10 Postback URL</label><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input id="drexi-postback-url" readonly value="${esc(endpoint)}" style="min-width:0;flex:1"><button type="button" class="btn btn-sm" data-admin="copy-drexi-postback">Copy</button></div></div>
  </section>`;
}

function unityAdsSettings() {
  const s = state.data.settingsMap || {};
  return `<section class="panel" style="margin:14px 0"><div class="screen-title"><h2>Unity Ads Configuration</h2><p>Android rewarded-video SDK settings. The native APK wrapper initializes Unity Ads using these values.</p></div>
    <form id="unity-ads-form">
      <div class="field"><label>Unity Game ID (Android)</label><input name="game_id" value="${esc(s.unity_game_id || "800437007")}" required></div>
      <div class="field"><label>Rewarded Placement ID</label><input name="placement_id" value="${esc(s.unity_placement_id || "BP_Rewarded_Android")}" required></div>
      <div class="field"><label>Organization Core ID</label><input name="organization_core_id" value="${esc(s.organization_core_id || "13470001439646")}" required></div>
      <label style="display:flex;align-items:center;gap:9px;margin:12px 0"><span class="tag">Production</span> Production Reward Mode</label>
      <button class="btn" style="margin-top:6px">Save Unity Ads Settings</button>
    </form>
  </section>`;
}

function appUpdateSettingsPanel() {
  const s = state.data.settingsMap || {};
  const upd = s.app_update || {};
  const defaultApk = s.apk_download_url || "https://github.com/sycogreen/Leaf-Earn-App/releases/latest/download/Leaf-Earn.apk";
  return `<section class="panel" style="margin:14px 0;border:1px solid #bbf7d0"><div class="screen-title"><h2>App Version &amp; In-App Update Control</h2><p>Push new APK releases to all users. When Latest Version Code is higher than the installed app (v1), users see an instant Update Now popup.</p></div>
    <form id="app-update-form">
      <div class="stats-grid">
        <div class="field"><label>Latest Version Code (integer)</label><input name="latest_version_code" type="number" min="1" value="${num(upd.latest_version_code || 1)}" required><small>Current base APK is 1. Set to 2, 3, etc. to trigger update prompt.</small></div>
        <div class="field"><label>Latest Version Name</label><input name="latest_version_name" type="text" value="${esc(upd.latest_version_name || "1.0.0")}" placeholder="1.0.1" required></div>
      </div>
      <div class="field"><label>Latest APK Download URL</label><input name="download_url" type="url" value="${esc(upd.download_url || defaultApk)}" required><small>Used by both the in-app Update popup and download.html page.</small></div>
      <div class="field"><label>What's New / Release Notes</label><textarea name="release_notes" rows="2" maxlength="300">${esc(upd.release_notes || "Bug fixes, faster rewards, and improved stability.")}</textarea></div>
      <label style="display:flex;align-items:center;gap:10px;margin:10px 0;font-weight:700"><input type="checkbox" name="force_update" ${upd.force_update ? "checked" : ""}> Force Update (users must update to continue)</label>
      <button type="submit" class="btn" style="margin-top:6px">Save &amp; Publish App Update</button>
    </form>
  </section>`;
}

function featureSettings() {
  return `<div class="screen-title"><h1>Settings</h1><p>Control launch features globally in Cloud Firestore.</p></div>${appUpdateSettingsPanel()}${cpxSurveyPanel()}${drexiOfferwallPanel()}${unityAdsSettings()}
  <section class="panel"><h2>Wallet &amp; payouts</h2><label style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0;border-top:1px solid var(--border)"><span><b>UPI Payouts</b><small style="display:block;color:var(--muted)">When off, the UPI tab and payout packages are hidden.</small></span><input type="checkbox" data-admin-config="upi_payouts_enabled" ${state.data.upi_payouts_enabled === true ? "checked" : ""}></label></section>
  <section class="panel"><h2>Home screen</h2><label style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0;border-top:1px solid var(--border)"><span><b>App Tasks</b><small style="display:block;color:var(--muted)">When off, Top Tasks cards are hidden from Home.</small></span><input type="checkbox" data-admin-config="app_tasks_enabled" ${state.data.app_tasks_enabled === true ? "checked" : ""}></label></section>`;
}

function bugReports() {
  const rows = (state.data.bug_reports || []).map(r => `<article class="panel" style="margin:0 0 12px"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px"><div><span class="tag ${r.status === "resolved" ? "approved" : "pending"}">${esc(r.status || "open")}</span><h3 style="margin:9px 0 4px">${esc(r.subject)}</h3><small style="color:var(--muted)">${esc(r.email)} · ${date(r.created_at)}</small></div>${r.status !== "resolved" ? `<button class="btn btn-sm" data-admin="bug-report-resolve" data-id="${esc(r.id)}" data-uid="${esc(r.uid || "")}">Mark Resolved</button>` : ""}</div><p style="margin-top:12px">${esc(r.description)}</p></article>`).join("");
  return `<div class="screen-title"><h1>Bug Reports</h1><p>User-submitted problem reports. Review each issue and mark it resolved when handled.</p></div>${rows || '<div class="panel"><div class="empty">No problem reports have been submitted.</div></div>'}`;
}

function messageReports() {
  const rows = (state.data.message_reports || []).map(r => `<article class="panel" style="margin:0 0 12px"><div style="display:flex;justify-content:space-between;gap:12px"><div><h3>${esc(r.reason || "Report")}</h3><p>${esc(r.details || "")}</p></div>${r.status !== "resolved" ? `<button class="btn btn-sm" data-admin="msg-report-resolve" data-id="${esc(r.id)}" data-uid="${esc(r.uid || "")}">Mark Resolved</button>` : ""}</div></article>`).join("");
  return `<div class="screen-title"><h1>Chat Safety Reports</h1><p>Review user-submitted reports of spam, harassment, scams and other direct-message concerns.</p></div>${rows || '<div class="panel"><div class="empty">No chat safety reports yet.</div></div>'}`;
}

function suggestions() {
  const rows = (state.data.suggestions || []).map(s => `<article class="panel" style="margin:0 0 12px"><div style="display:flex;justify-content:space-between;gap:12px"><div><span class="tag ${s.status === "implemented" ? "approved" : "pending"}">${esc(s.status || "submitted")}</span><h3 style="margin:8px 0 4px">${esc(s.title)}</h3><small style="color:var(--muted)">${esc(s.email)} · ${date(s.created_at)}</small></div>${s.status !== "implemented" ? `<button class="btn btn-sm" data-admin="suggestion-update" data-id="${esc(s.id)}" data-uid="${esc(s.uid || "")}">Update Status</button>` : ""}</div><p style="margin-top:10px">${esc(s.description)}</p></article>`).join("");
  return `<div class="screen-title"><h1>Suggestions</h1><p>Ideas and improvements submitted by Leaf Earn users.</p></div>${rows || '<div class="panel"><div class="empty">No suggestions submitted yet.</div></div>'}`;
}

function deletionRequests() {
  const rows = (state.data.deletion_requests || []).map(r => `<article class="panel" style="margin:0 0 12px"><div style="display:flex;justify-content:space-between;gap:12px"><div><span class="tag ${r.status === "completed" ? "approved" : "pending"}">${esc(r.status || "pending")}</span><h3 style="margin:8px 0 4px">${esc(r.email || "User")}</h3></div>${r.status !== "completed" ? `<button class="btn btn-sm" data-admin="deletion-complete" data-id="${esc(r.id)}">Mark Completed</button>` : ""}</div><p><b>Reason:</b> ${esc(r.reason || "")}</p>${r.explanation ? `<p>${esc(r.explanation)}</p>` : ""}</article>`).join("");
  return `<div class="screen-title"><h1>Deletion Requests</h1><p>Review account deletion requests submitted by users.</p></div>${rows || '<div class="panel"><div class="empty">No account deletion requests.</div></div>'}`;
}

function cpxAlertsPanel() {
  const alerts = Array.isArray(state.data.cpx_alerts) ? state.data.cpx_alerts : [];
  const rows = alerts.map(a => `<tr><td><span class="tag pending">${esc(a.severity || "info")}</span></td><td><b>${esc(a.title || "")}</b><small style="display:block;color:var(--muted)">${esc(a.message || "")}</small></td><td>${esc(a.user_id || "—")}</td><td>${esc(a.transaction_id || "—")}</td><td>${dateIST(a.created_at)}</td><td><button class="btn btn-sm btn-line" data-admin="cpx-alert-resolve" data-id="${esc(a.id)}">Mark reviewed</button></td></tr>`).join("");
  return `<section class="panel" style="margin:16px 0"><div class="screen-title"><h2>Admin Alerts · CPX &amp; Fraud Monitoring</h2><p>Signed callbacks awaiting eligibility, unmatched accounts, and transaction-ID conflicts.</p></div>${table(["Severity", "Alert", "User ID", "Transaction ID", "Created (IST)", "Action"], rows || '<tr><td colspan="6">No open CPX alerts.</td></tr>')}</section>`;
}

function audit() {
  const rows = state.data.audit.map(x => `<tr><td>${date(x.created_at)}</td><td>${esc(x.action)}</td><td>${esc(x.target_type)} / ${esc(x.target_id)}</td><td>${esc(x.admin_id)}</td><td><code>${esc(JSON.stringify(x.details || {}).slice(0, 120))}</code></td></tr>`).join("");
  return `<div class="screen-title"><h1>Audit log &amp; Admin Alerts</h1><p>Administrator actions and CPX/fraud monitoring alerts.</p></div>${cpxAlertsPanel()}${table(["Date", "Action", "Target", "Admin", "Details"], rows || '<tr><td colspan="5">No admin actions recorded yet.</td></tr>')}`;
}

function body() {
  switch (state.tab) {
    case "overview": return overview();
    case "settings": return featureSettings();
    case "referrals": return referralTracking();
    case "users": return users();
    case "redemptions": return redemptions();
    case "bug-reports": return bugReports();
    case "message-reports": return messageReports();
    case "suggestions": return suggestions();
    case "deletion-requests": return deletionRequests();
    case "tasks": return tasksV2();
    case "packages": return packages();
    case "rewards": return rewards();
    case "announcements": return announcements();
    case "promo": return promoCodes();
    case "audit": return audit();
    default: return overview();
  }
}

function render() {
  const groups = [
    ["Operations", [["overview", "Overview"], ["tasks", "Tasks"], ["redemptions", "Redemptions"], ["users", "Users"]]],
    ["Monetization & Growth", [["promo", "Promo Codes"], ["packages", "Payout Packages"], ["rewards", "Rewards"], ["referrals", "Referral Tracking"], ["announcements", "Announcements"], ["settings", "Settings"]]],
    ["Moderation & Logs", [["bug-reports", "Bug Reports"], ["suggestions", "Suggestions"], ["deletion-requests", "Deletion Requests"], ["audit", "Audit Log"]]]
  ];
  const flat = groups.flatMap(g => g[1]);
  const counts = {
    "redemptions": Number(state.data.stats?.pending_redemptions || 0),
    "tasks": Number(state.data.stats?.pending_task_reviews || 0),
    "bug-reports": (state.data.bug_reports || []).filter(x => x.status !== "resolved").length,
    "deletion-requests": (state.data.deletion_requests || []).filter(x => x.status === "pending").length
  };
  const navButton = ([id, label]) => `<button type="button" data-tab="${id}" class="${state.tab === id ? "active" : ""}"><span>${label}</span>${counts[id] > 0 ? `<b class="admin-nav-count admin-nav-alert"><i></i>${num(counts[id])}</b>` : ""}</button>`;

  root.innerHTML = `<div class="admin-shell">
    <header class="topbar admin-topbar">
      <button class="admin-menu-toggle" id="admin-menu" aria-label="Open admin navigation" aria-expanded="false">☰</button>
      <div class="brand"><div class="brand-mark brand-mark-full"><img class="brand-full-logo" src="/assets/leaf-earn-brand.webp" alt="Leaf Earn logo" width="64" height="64"></div><div>Leaf Earn · Admin<small>CONTROL CENTRE</small></div></div>
      <div class="top-actions"><a href="/index.html" class="btn btn-soft btn-sm">Open User App ↗</a><button class="btn btn-line btn-sm" id="refresh">Refresh</button><button class="btn btn-danger btn-sm" id="admin-signout">Sign Out</button></div>
    </header>
    <nav class="admin-mobile-tabs" aria-label="Admin sections" style="display:flex;overflow-x:auto;gap:6px;padding:10px 14px;background:#fff;border-bottom:1px solid #e5e7eb">${flat.map(navButton).join("")}</nav>
    <div class="admin-layout">
      <aside class="admin-side"><div class="admin-side-brand">LEAF EARN <small>ADMIN WORKSPACE</small></div>${groups.map(g => `<section class="admin-nav-group"><div class="admin-nav-heading">${g[0]}</div>${g[1].map(navButton).join("")}</section>`).join("")}</aside>
      <main class="admin-main">${body()}</main>
    </div>
  </div>`;
  const menu = document.getElementById("admin-menu");
  if (menu) menu.setAttribute("aria-expanded", String(!!document.querySelector(".admin-side.drawer-open")));
}

root.addEventListener("change", async e => {
  if (e.target?.id === "hatchable-csv-file") { const f = e.target.files?.[0]; e.target.value = ""; await importHatchableCsv(f); return; }
  if (e.target?.id === "admin-json-file") { const f = e.target.files?.[0]; e.target.value = ""; await importAdminSnapshotJson(f); return; }
  if (e.target?.id === "cpx-logo-file") { await uploadCpxLogo(e.target.files?.[0]); return; }
  if (e.target?.id === "drexi-logo-file") {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 512);
      const input = document.getElementById("drexi-logo-url");
      if (input) input.value = dataUrl;
      const preview = document.getElementById("drexi-logo-preview");
      if (preview) preview.innerHTML = `<img src="${dataUrl}" alt="Drexi 10 Logo" style="width:100%;height:100%;object-fit:contain">`;
      message("Logo compressed and ready. Click Save Drexi 10 Settings.", true);
    } catch (err) {
      message(err.message || "Image compression failed.");
    }
    return;
  }
  if (e.target?.id === "task-image-file") { await uploadTaskImage(e.target.files?.[0]); return; }
  if (e.target?.id === "task-category-select") { updateTaskCategoryUI(e.target.value); return; }
  if (e.target.matches("[data-admin-config]")) {
    const fb = await getFb();
    const key = e.target.dataset.adminConfig;
    await fb.setDoc(fb.doc(fb.db, "settings", key), { value: e.target.checked }, { merge: true });
    message("Setting updated.", true);
  }
});

root.addEventListener("click", async e => {
  if (e.target.closest("#admin-menu")) {
    const side = document.querySelector(".admin-side"), menu = document.getElementById("admin-menu");
    side?.classList.toggle("drawer-open");
    if (menu) menu.setAttribute("aria-expanded", String(!!side?.classList.contains("drawer-open")));
    return;
  }
  if (e.target.id === "refresh") { await load(); message("Refreshed", true); return; }
  if (e.target.id === "admin-signout") { const fb = await getFb(); await fb.signOutHybrid(); showGate(); return; }

  const copyUser = e.target.closest("[data-copy-username]");
  if (copyUser) { try { await navigator.clipboard.writeText(copyUser.dataset.copyUsername || ""); message("Copied " + copyUser.dataset.copyUsername, true); } catch {} return; }

  const verifiedFilter = e.target.closest("[data-verified-filter]");
  if (verifiedFilter) { state.verifiedOnly = !state.verifiedOnly; render(); return; }

  const tab = e.target.closest("[data-tab]");
  if (tab) { state.tab = tab.dataset.tab; document.querySelector(".admin-side")?.classList.remove("drawer-open"); render(); return; }

  const b = e.target.closest("[data-admin]");
  if (!b) return;
  const a = b.dataset.admin;
  const fb = await getFb();

  try {
    if (a === "export-full-backup") { exportFullBackupJson(); }
    else if (a === "task-save-direct") { await handleSaveTaskForm(fb); }
    else if (a === "distribute-top10") {
      const c = state.data.contest || {};
      const weekKey = c.last_week_key;
      if (!weekKey || c.last_week_distributed) { message("Last weekly leaderboard prizes are already distributed."); return; }
      const winners = (c.last_week_standings || []).filter(w => Number(w.prize || 0) > 0 && w.user_id);
      if (!winners.length) { message("No qualified participants (100+ coins) in last week's leaderboard."); return; }
      if (!confirm(`Distribute last weekly leaderboard prizes to ${winners.length} qualified winner(s) for week ${weekKey}? This action locks the button permanently for this week.`)) return;
      b.disabled = true;
      b.textContent = "Distributing…";
      const freshSet = await fb.getDoc(fb.doc(fb.db, "settings", "distributed_contest_weeks")).catch(() => null);
      const existingMap = (freshSet && freshSet.exists() && freshSet.data()?.value) ? freshSet.data().value : {};
      if (existingMap[weekKey]) {
        message("Already distributed for this week!", true);
        await load();
        return;
      }
      for (const w of winners) {
        await fb.updateDoc(fb.doc(fb.db, "users", w.user_id), {
          coins: fb.increment(w.prize),
          lifetime_earned: fb.increment(w.prize),
          xp: fb.increment(w.prize),
          contest_wins: fb.increment(1)
        });
        await fb.addDoc(fb.collection(fb.db, "users", w.user_id, "transactions"), {
          title: `Weekly Contest Prize (Rank #${w.rank})`,
          activity_type: "contest_prize",
          amount: w.prize,
          status: "completed",
          reference: `contest_${weekKey}_rank_${w.rank}`,
          created_at: new Date().toISOString()
        });
        await notifyUser(fb, w.user_id, `🏆 Weekly Contest Prize Won! (+${w.prize} Coins)`, `You finished #${w.rank} in last week's leaderboard and earned ${w.prize} Gold Leaf Coins!`, "leaderboard");
      }
      await fb.setDoc(fb.doc(fb.db, "settings", "distributed_contest_weeks"), {
        value: {
          ...existingMap,
          [weekKey]: { distributed_at: new Date().toISOString(), winners_count: winners.length, participants_count: Number(c.last_week_qualified_count || winners.length) }
        }
      }, { merge: true });
      await logAudit(fb, "distribute_last_weekly_prize", "contest", weekKey, { winners: winners.length, qualified: c.last_week_qualified_count });
      message(`Distributed prizes to ${winners.length} winner(s) & locked button!`, true);
      await load();
    }
    else if (a === "delete-user") {
      if (!confirm("Delete this user account from Firestore?")) return;
      await fb.deleteDoc(fb.doc(fb.db, "users", b.dataset.user));
      await logAudit(fb, "delete_user", "user", b.dataset.user, {});
      message("User account removed.", true);
      await load();
    }
    else if (a === "redemption-filter") { state.redemptionFilter = b.dataset.filter; render(); }
    else if (a === "copy-upi") { await navigator.clipboard.writeText(b.dataset.upi || ""); message("UPI ID copied.", true); }
    else if (a === "copy-cpx-postback") { await navigator.clipboard.writeText(document.getElementById("cpx-postback-url")?.value || ""); message("CPX Postback URL copied.", true); }
    else if (a === "copy-drexi-postback") { await navigator.clipboard.writeText(document.getElementById("drexi-postback-url")?.value || ""); message("Drexi 10 Postback URL copied.", true); }
    else if (a === "redemption-status") {
      const status = b.dataset.status, uid = b.dataset.uid;
      if (status === "rejected") {
        const reason = prompt("Reason for rejection:");
        if (!reason) return;
        const refund = Number(b.dataset.coins || 0);
        await fb.updateDoc(fb.doc(fb.db, "redemptions", b.dataset.id), { status: "rejected", admin_note: reason, refunded_at: new Date().toISOString() });
        if (refund > 0 && uid) {
          await fb.updateDoc(fb.doc(fb.db, "users", uid), { coins: fb.increment(refund) });
          await fb.addDoc(fb.collection(fb.db, "users", uid, "transactions"), { title: `Withdrawal Refunded (${reason})`, amount: refund, status: "completed", created_at: new Date().toISOString() });
        }
        await notifyUser(fb, uid, "Your withdrawal request was rejected.", `Reason: ${reason}. Your coins have been refunded to your Leaf Earn wallet.`, "wallet-withdrawals");
        await logAudit(fb, "redemption_rejected", "redemption", b.dataset.id, { reason, refund });
        message("Rejected & coins refunded!", true); await load();
      } else {
        await fb.updateDoc(fb.doc(fb.db, "redemptions", b.dataset.id), { status });
        await notifyUser(fb, uid, "Your withdrawal is processing", "Your redemption request is now under review.", "wallet-withdrawals");
        await logAudit(fb, "redemption_status", "redemption", b.dataset.id, { status });
        message("Status updated.", true); await load();
      }
    }
    else if (a === "mark-paid") {
      const utr = document.getElementById(`utr-${b.dataset.id}`)?.value?.trim() || "";
      if (utr.length < 4) { message("Enter the actual UTR / reference number."); return; }
      const uid = b.dataset.uid, val = b.dataset.value || "";
      await fb.updateDoc(fb.doc(fb.db, "redemptions", b.dataset.id), { status: "completed", fulfillment_reference: utr, completed_at: new Date().toISOString() });
      await notifyUser(fb, uid, "Your UPI payout is complete", `Your ₹${val} UPI payout was marked paid. Reference: ${utr}`, "wallet-withdrawals");
      await logAudit(fb, "redemption_mark_paid", "redemption", b.dataset.id, { utr });
      message("Marked Paid!", true); await load();
    }
    else if (a === "adjust") {
      const amt = Number(prompt("Enter coins to add (or negative like -50):"));
      if (!amt || Number.isNaN(amt)) return;
      const uid = b.dataset.user;
      await fb.updateDoc(fb.doc(fb.db, "users", uid), { coins: fb.increment(amt), ...(amt > 0 ? { lifetime_earned: fb.increment(amt) } : {}) });
      await fb.addDoc(fb.collection(fb.db, "users", uid, "transactions"), { title: amt > 0 ? "Admin Bonus Adjustment" : "Admin Balance Adjustment", amount: amt, status: "completed", created_at: new Date().toISOString() });
      if (amt > 0) await notifyUser(fb, uid, "🎉 Bonus Coins Credited!", `+${amt} Gold Leaf Coins have been added to your wallet!`, "wallet-coins");
      await logAudit(fb, "coin_adjust", "user", uid, { amount: amt });
      message("Balance updated!", true); await load();
    }
    else if (a === "creator-toggle") {
      const enabled = b.dataset.enabled === "true";
      await fb.updateDoc(fb.doc(fb.db, "users", b.dataset.user), { is_verified_creator: enabled });
      await logAudit(fb, "creator_badge", "user", b.dataset.user, { enabled });
      message(enabled ? "Verified Creator granted!" : "Creator badge revoked.", true); await load();
    }
    else if (a === "secret-award") {
      const choice = prompt("Type 'bug' for Bug Hunter or 'idea' for Idea Innovator:");
      if (!choice) return;
      const isBug = choice.toLowerCase().startsWith("b");
      const field = isBug ? "secret_bug_hunter" : "secret_idea_innovator";
      const label = isBug ? "Bug Hunter" : "Idea Innovator";
      await fb.updateDoc(fb.doc(fb.db, "users", b.dataset.user), { [field]: true });
      await notifyUser(fb, b.dataset.user, `Secret achievement unlocked: ${label}`, "An administrator awarded you this secret achievement.", "profile");
      await logAudit(fb, "secret_achievement", "user", b.dataset.user, { badge: label });
      message(`${label} unlocked & user notified!`, true); await load();
    }
    else if (a === "status" || a === "ban") {
      const next = a === "ban" ? "banned" : (b.dataset.status === "active" ? "suspended" : "active");
      await fb.updateDoc(fb.doc(fb.db, "users", b.dataset.user), { account_status: next });
      await logAudit(fb, "user_status", "user", b.dataset.user, { status: next });
      message(`Account marked ${next}.`, true); await load();
    }
    else if (a === "view-history") { await showUserHistory(b.dataset.user); }
    else if (a === "all-user-history") { await showAllUserHistory(); }
    else if (a === "export-all-history") { exportAllUserHistory(); }
    else if (a === "history-close") { document.getElementById("user-history-overlay")?.remove(); }
    else if (a === "promo-toggle") { await fb.updateDoc(fb.doc(fb.db, "promo_codes", b.dataset.id), { active: b.dataset.active === "true" }); message("Promo updated.", true); await load(); }
    else if (a === "promo-edit") {
      const p = state.data.promo_codes.find(x => x.id === b.dataset.id);
      if (!p) return;
      const reward = prompt("Coin reward:", p.coin_reward); if (reward === null) return;
      const max = prompt("Maximum uses:", p.max_uses); if (max === null) return;
      await fb.updateDoc(fb.doc(fb.db, "promo_codes", p.id), { reward: Number(reward), max_uses: Number(max) });
      message("Promo updated!", true); await load();
    }
    else if (a === "promo-delete") { await fb.updateDoc(fb.doc(fb.db, "promo_codes", b.dataset.id), { active: false }); message("Promo deactivated.", true); await load(); }
    else if (a === "sync-all-referrals") {
      b.disabled = true;
      b.textContent = "Syncing…";
      const allRefs = state.data.referrals || [];
      const allUsers = state.data.users || [];
      let updatedCount = 0;
      for (const r of allRefs) {
        const refUidRaw = String(r.referred_uid || r.referred_user_id || r.uid || "").trim();
        const refEmailRaw = String(r.referred_email || r.email || "").toLowerCase().trim();
        const refHandleRaw = String(r.referred_username || r.username || "").toLowerCase().trim().replace(/^@+/, "");
        const matchedUser = allUsers.find(u =>
          (refUidRaw && u.user_id === refUidRaw) ||
          (refEmailRaw && String(u.email || "").toLowerCase().trim() === refEmailRaw) ||
          (refHandleRaw && String(u.username || "").toLowerCase().trim().replace(/^@+/, "") === refHandleRaw)
        );
        const targetUid = matchedUser ? matchedUser.user_id : refUidRaw;
        if (!targetUid) continue;
        const [txSnap, chkSnap] = await Promise.all([
          fb.getDocs(fb.collection(fb.db, "users", targetUid, "transactions")).catch(() => ({ docs: [] })),
          fb.getDocs(fb.collection(fb.db, "users", targetUid, "checkins")).catch(() => ({ docs: [] }))
        ]);
        const dateSet = new Set(Array.isArray(r.checkin_dates) ? r.checkin_dates : []);
        chkSnap.docs.forEach(cd => {
          const dt = String(cd.data()?.checkin_date || "").trim();
          if (dt) dateSet.add(dt);
        });
        txSnap.docs.forEach(td => {
          const tdata = td.data() || {};
          const title = String(tdata.title || tdata.activity_type || "").toLowerCase();
          if (title.includes("check-in") || title.includes("checkin")) {
            const iso = String(tdata.created_at || "").trim();
            if (iso) {
              try {
                const istDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
                if (istDay) dateSet.add(istDay);
              } catch (err) {}
            }
          }
        });
        const mergedDates = [...dateSet];
        const nextDays = Math.min(3, Math.max(mergedDates.length, Number(r.checkin_days || 0)));
        if (nextDays > Number(r.checkin_days || 0) || (targetUid && String(r.referred_uid || "") !== targetUid)) {
          await fb.updateDoc(fb.doc(fb.db, "referrals", r.id), {
            referred_uid: targetUid,
            checkin_dates: mergedDates,
            checkin_days: nextDays
          });
          updatedCount++;
        }
      }
      await logAudit(fb, "sync_all_referrals", "referrals", "all", { updated: updatedCount });
      message(`Synced ${updatedCount} referral record(s) from user check-ins!`, true);
      await load();
    }
    else if (a === "referral-credit") {
      await fb.updateDoc(fb.doc(fb.db, "referrals", b.dataset.id), { status: "rewarded" });
      await fb.updateDoc(fb.doc(fb.db, "users", b.dataset.referrer), { coins: fb.increment(200), lifetime_earned: fb.increment(200) });
      await fb.addDoc(fb.collection(fb.db, "users", b.dataset.referrer, "transactions"), { title: "Referral Milestone Reward", amount: 200, status: "completed", created_at: new Date().toISOString() });
      await notifyUser(fb, b.dataset.referrer, "Referral Bonus Credited! +200 Coins", "Your referred member completed 3 daily check-ins on separate IST dates. 200 Gold Leaf Coins have been added to your wallet.", "refer");
      message("200 coins credited to referrer!", true); await load();
    }
    else if (a === "task-toggle") {
      const t = state.data.tasks.find(x => x.id === b.dataset.id);
      if (t) { await fb.updateDoc(fb.doc(fb.db, "tasks", t.id), { active: t.active === false }); message("Task updated.", true); await load(); }
    }
    else if (a === "task-delete") { await fb.updateDoc(fb.doc(fb.db, "tasks", b.dataset.id), { deleted_at: new Date().toISOString(), active: false }); message("Task archived.", true); await load(); }
    else if (a === "tasks-archived-toggle") { state.showArchivedTasks = !state.showArchivedTasks; render(); }
    else if (a === "task-edit") {
      const t = state.data.tasks.find(x => x.id === b.dataset.id);
      const f = document.getElementById("task-form");
      if (t && f) {
        f.elements.id.value = t.id; f.elements.title.value = t.title || ""; f.elements.category.value = t.category || "App Offers";
        if (f.elements.partner_name) f.elements.partner_name.value = t.partner_name || "";
        f.elements.reward_coins.value = t.reward_coins || 25; f.elements.video_duration_seconds.value = t.video_duration_seconds || 30;
        f.elements.thumbnail_url.value = t.thumbnail_url || "";
        f.elements.external_url.value = t.external_url || ""; f.elements.description.value = t.description || "";
        f.elements.requirements.value = t.requirements || ""; f.elements.active.checked = t.active !== false;
        updateTaskCategoryUI(t.category || "App Offers");
        document.getElementById("task-form-heading").textContent = "Edit Task";
        document.getElementById("task-save-button").textContent = "Update Task";
      }
    }
    else if (a === "task-form-reset") {
      const f = document.getElementById("task-form");
      f?.reset(); if (f) f.elements.id.value = "";
      document.getElementById("task-image-preview").innerHTML = "";
      document.getElementById("task-form-heading").textContent = "Create a task";
      document.getElementById("task-save-button").textContent = "Create task";
    }
    else if (a === "task-review") {
      const st = b.dataset.status, uid = b.dataset.uid;
      await fb.updateDoc(fb.doc(fb.db, "task_submissions", b.dataset.id), { status: st });
      if (st === "rejected") await notifyUser(fb, uid, "Task review update", "Your task submission was reviewed and not approved.", "tasks");
      message("Submission updated.", true); await load();
    }
    else if (a === "seed-standard-packages") {
      const std = [
        { id: "1", payment_method: "google_play", value_inr: 15, coins_required: 1500, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
        { id: "2", payment_method: "google_play", value_inr: 30, coins_required: 3000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
        { id: "3", payment_method: "google_play", value_inr: 50, coins_required: 5000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
        { id: "4", payment_method: "google_play", value_inr: 100, coins_required: 10000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
        { id: "5", payment_method: "upi", value_inr: 30, coins_required: 3000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
        { id: "6", payment_method: "upi", value_inr: 50, coins_required: 5000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
        { id: "7", payment_method: "upi", value_inr: 100, coins_required: 10000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 }
      ];
      for (const p of std) {
        await fb.setDoc(fb.doc(fb.db, "packages", p.id), p, { merge: true });
      }
      message("₹30 (3,000), ₹50 (5,000) & ₹100 (10,000) packages synced!", true);
      await load();
    }
    else if (a === "package-edit") {
      const p = state.data.packages.find(x => String(x.id) === String(b.dataset.id));
      if (!p) return;
      const coins = prompt("Required coins:", p.coins_required); if (coins === null) return;
      const value = prompt("INR amount:", p.value_inr); if (value === null) return;
      const daily = prompt("Daily request limit:", p.daily_limit || 100); if (daily === null) return;
      await fb.setDoc(fb.doc(fb.db, "packages", String(p.id)), { ...p, coins_required: Number(coins), value_inr: Number(value), daily_limit: Number(daily) }, { merge: true });
      message("Package updated!", true); await load();
    }
    else if (a === "bug-report-resolve") {
      await fb.updateDoc(fb.doc(fb.db, "bug_reports", b.dataset.id), { status: "resolved", resolved_at: new Date().toISOString() });
      await notifyUser(fb, b.dataset.uid, "Support update", `Your support report #${b.dataset.id.slice(0, 6)} has been marked resolved.`, "settings");
      message("Marked resolved.", true); await load();
    }
    else if (a === "msg-report-resolve") {
      await fb.updateDoc(fb.doc(fb.db, "message_reports", b.dataset.id), { status: "resolved" });
      await notifyUser(fb, b.dataset.uid, "Message report update", "Your message report status is now resolved.", "settings");
      message("Marked resolved.", true); await load();
    }
    else if (a === "suggestion-update") {
      const st = prompt("Enter new status (e.g., under review, implemented):", "implemented");
      if (!st) return;
      await fb.updateDoc(fb.doc(fb.db, "suggestions", b.dataset.id), { status: st });
      await notifyUser(fb, b.dataset.uid, "Suggestion update", `Your suggestion is now ${st}.`, "settings");
      message("Suggestion updated.", true); await load();
    }
    else if (a === "deletion-complete") { await fb.updateDoc(fb.doc(fb.db, "deletion_requests", b.dataset.id), { status: "completed", completed_at: new Date().toISOString() }); message("Deletion request marked completed.", true); await load(); }
    else if (a === "cpx-alert-resolve") { await fb.updateDoc(fb.doc(fb.db, "cpx_alerts", b.dataset.id), { resolved: true }); message("Alert marked reviewed.", true); await load(); }
  } catch (err) {
    message(err.message || "Action failed.");
  }
});

function showTaskFeedback(text, ok = false) {
  message(text, ok);
  const box = document.getElementById("task-inline-feedback");
  if (box) {
    box.textContent = (ok ? "✓ " : "✕ ") + text;
    box.style.display = "block";
    box.style.background = ok ? "#ecfdf5" : "#fef2f2";
    box.style.color = ok ? "#15803d" : "#b91c1c";
    box.style.border = ok ? "1px solid #86efac" : "1px solid #fecaca";
  }
}

async function handleSaveTaskForm(fbArg) {
  const f = document.getElementById("task-form");
  if (!f) { showTaskFeedback("Task not created: form not found."); return; }
  const btn = document.getElementById("task-save-button");
  if (btn) { btn.disabled = true; btn.textContent = "Saving…"; }
  showTaskFeedback("Saving task to Firestore…", true);
  try {
    const fb = fbArg || await getFb();
    const d = new FormData(f), id = String(d.get("id") || "").trim();
    const thumb = String(d.get("thumbnail_url") || "").trim();
    if (thumb.length > 900000) {
      showTaskFeedback("Task not created: image size is too large (max ~850 KB).");
      return;
    }
    const cat = String(d.get("category") || "YouTube / Video Watch").trim();
    const isVid = /video/i.test(cat);
    const titleVal = String(d.get("title") || "").trim();
    const descVal = String(d.get("description") || "").trim();
    const urlVal = String(d.get("external_url") || "").trim();
    if (!titleVal) {
      showTaskFeedback("Task not created: please enter a task title.");
      return;
    }
    if (urlVal && !/^https?:\/\/.+/i.test(urlVal)) {
      showTaskFeedback(isVid ? "Task not created: invalid video link (must start with https://)." : "Task not created: invalid partner URL (must start with https://).");
      return;
    }
    if (!descVal) {
      showTaskFeedback("Task not created: please enter description / instructions.");
      return;
    }
    const taskDocId = id || ("task_" + Date.now());
    const payload = {
      id: taskDocId,
      title: titleVal,
      category: cat,
      partner_name: String(d.get("partner_name") || "").trim(),
      image_ratio: isVid ? "3:2" : "2:2",
      reward_coins: Number(d.get("reward_coins") || 0),
      video_duration_seconds: isVid ? Number(d.get("video_duration_seconds") || 0) : 0,
      thumbnail_url: thumb,
      external_url: urlVal,
      description: descVal,
      requirements: String(d.get("requirements") || "").trim(),
      active: d.has("active"),
      deleted_at: null
    };
    if (id) {
      await fb.setDoc(fb.doc(fb.db, "tasks", taskDocId), payload, { merge: true });
      showTaskFeedback("Task updated & saved!", true);
    } else {
      await fb.setDoc(fb.doc(fb.db, "tasks", taskDocId), { ...payload, created_at: new Date().toISOString() });
      showTaskFeedback("Task created & saved!", true);
    }
    f.reset();
    if (f.elements.id) f.elements.id.value = "";
    const prevBox = document.getElementById("task-image-preview");
    if (prevBox) prevBox.innerHTML = "";
    await load();
  } catch (taskErr) {
    showTaskFeedback("Task not created: " + (taskErr?.message || "Firestore permission or network error."));
  } finally {
    if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = "Create task"; }
  }
}

root.addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, fb = await getFb();
  try {
    if (f.id === "creator-badge-form") {
      const d = new FormData(f), query = String(d.get("username") || "").trim().toLowerCase(), enabled = d.get("enabled") === "true";
      const target = state.data.users.find(u => u.email.toLowerCase() === query || u.username.toLowerCase() === query || ("@" + u.username.toLowerCase().replace(/^@+/, "")) === query);
      if (!target) { message("User not found."); return; }
      await fb.updateDoc(fb.doc(fb.db, "users", target.user_id), { is_verified_creator: enabled });
      await logAudit(fb, "creator_badge", "user", target.user_id, { enabled });
      message(enabled ? "Verified Creator badge granted!" : "Creator badge revoked.", true); f.reset(); await load();
    }
    else if (f.matches(".issue-code-form")) {
      const code = String(new FormData(f).get("gift_card_code") || "").trim();
      if (!code) return;
      const uid = f.dataset.uid, val = f.dataset.value || "";
      await fb.updateDoc(fb.doc(fb.db, "redemptions", f.dataset.request), { status: "completed", gift_card_code: code, completed_at: new Date().toISOString() });
      await notifyUser(fb, uid, "🎁 Gift Card Approved! Tap to Copy Code", `Your ₹${val} Google Play redeem code is: ${code} (Tap to copy)`, "wallet-withdrawals", code);
      await logAudit(fb, "redemption_issue_code", "redemption", f.dataset.request, { code });
      message("Gift card code sent to user!", true); await load();
    }
    else if (f.id === "package-form") {
      const d = new FormData(f);
      const id = String(Date.now());
      await fb.setDoc(fb.doc(fb.db, "packages", id), {
        id,
        payment_method: d.get("payment_method"),
        coins_required: Number(d.get("coins_required")),
        value_inr: Number(d.get("value_inr")),
        per_user_limit: Number(d.get("per_user_limit") || 2),
        daily_limit: Number(d.get("daily_limit") || 100),
        inventory_count: d.get("inventory_count") === "" ? null : Number(d.get("inventory_count")),
        active: d.has("active")
      });
      message("Payout package added!", true); await load();
    }
    else if (f.id === "promo-form") {
      const d = new FormData(f), code = String(d.get("code") || "").trim().toUpperCase();
      await fb.setDoc(fb.doc(fb.db, "promo_codes", code), { reward: Number(d.get("coin_reward") || 50), max_uses: Number(d.get("max_uses") || 100), current_uses: 0, expires_at: d.get("expires_at") || null, active: true, created_at: new Date().toISOString() });
      message(`Promo code ${code} created!`, true); await load();
    }
    else if (f.id === "announce-form") {
      const d = new FormData(f);
      const title = String(d.get("title") || "").trim();
      const body = String(d.get("body") || "").trim();
      const screen = String(d.get("screen") || "home").trim();
      const icon = String(d.get("icon") || "announcement").trim();
      const nowIso = new Date().toISOString();
      await fb.addDoc(fb.collection(fb.db, "announcements"), { title, body, screen, icon, type: "announcement", created_at: nowIso });
      f.reset(); message("Announcement published & push alert triggered for all users!", true);
    }
    else if (f.id === "cpx-logo-form") {
      const url = String(new FormData(f).get("image_url") || "").trim();
      await fb.setDoc(fb.doc(fb.db, "settings", "cpx_research_logo_url"), { value: url });
      message("CPX Research logo saved!", true); await load();
    }
    else if (f.id === "drexi-settings-form") {
      const fd = new FormData(f);
      const appId = String(fd.get("drexi_app_id") || "drx_leaf_earn").trim() || "drx_leaf_earn";
      const logoUrl = String(fd.get("drexi_logo_url") || "").trim();
      await fb.setDoc(fb.doc(fb.db, "settings", "drexi_app_id"), { value: appId }, { merge: true });
      await fb.setDoc(fb.doc(fb.db, "settings", "drexi_logo_url"), { value: logoUrl }, { merge: true });
      message("Drexi 10 settings saved!", true); await load();
    }
    else if (f.id === "task-form") {
      await handleSaveTaskForm(fb);
    }
    else if (f.id === "rewards-form") {
      const d = new FormData(f);
      const daily = String(d.get("checkin_rewards") || "").split(",").map(x => Number(x.trim())).filter(n => !Number.isNaN(n));
      const spin = JSON.parse(d.get("spin_rewards"));
      const scratch = JSON.parse(d.get("scratch_rewards"));
      const mysteryRewards = JSON.parse(d.get("mystery_rewards"));
      await fb.setDoc(fb.doc(fb.db, "settings", "checkin_rewards"), { value: daily });
      await fb.setDoc(fb.doc(fb.db, "settings", "spin_rewards"), { value: spin });
      await fb.setDoc(fb.doc(fb.db, "settings", "scratch_rewards"), { value: scratch });
      await fb.setDoc(fb.doc(fb.db, "settings", "referral_reward"), { value: Number(d.get("referral_reward") || 200) });
      await fb.setDoc(fb.doc(fb.db, "settings", "apk_download_url"), { value: String(d.get("apk_download_url") || "").trim() });
      await fb.setDoc(fb.doc(fb.db, "settings", "telegram_channel_url"), { value: String(d.get("telegram_channel_url") || "") });
      await fb.setDoc(fb.doc(fb.db, "settings", "mystery_box_settings"), { value: { required_seeds: Number(d.get("mystery_required_seeds") || 11), daily_limit: Number(d.get("mystery_daily_limit") || 1), rewards: mysteryRewards } });
      await fb.setDoc(fb.doc(fb.db, "settings", "app_config"), { value: { support_email: String(d.get("support_email") || ""), spin_daily_limit: Number(d.get("spin_daily_limit") || 5), scratch_daily_limit: Number(d.get("scratch_daily_limit") || 5), maintenance_mode: d.has("maintenance_mode") } });
      message("Reward settings saved!", true); await load();
    }
    else if (f.id === "unity-ads-form") {
      const d = new FormData(f);
      await fb.setDoc(fb.doc(fb.db, "settings", "unity_game_id"), { value: String(d.get("game_id") || "") });
      await fb.setDoc(fb.doc(fb.db, "settings", "unity_placement_id"), { value: String(d.get("placement_id") || "") });
      await fb.setDoc(fb.doc(fb.db, "settings", "organization_core_id"), { value: String(d.get("organization_core_id") || "") });
      message("Unity Ads settings saved!", true); await load();
    }
    else if (f.id === "app-update-form") {
      const d = new FormData(f);
      const dlUrl = String(d.get("download_url") || "").trim();
      const updPayload = {
        latest_version_code: Math.max(1, Number(d.get("latest_version_code") || 1)),
        latest_version_name: String(d.get("latest_version_name") || "1.0.0").trim(),
        download_url: dlUrl,
        release_notes: String(d.get("release_notes") || "").trim(),
        force_update: d.has("force_update"),
        updated_at: new Date().toISOString()
      };
      await fb.setDoc(fb.doc(fb.db, "settings", "app_update"), { value: updPayload }, { merge: true });
      if (dlUrl) await fb.setDoc(fb.doc(fb.db, "settings", "apk_download_url"), { value: dlUrl }, { merge: true });
      await logAudit(fb, "publish_app_update", "settings", "app_update", updPayload);
      message("App update settings saved & live!", true); await load();
    }
  } catch (err) {
    message(err.message || "Submit failed.");
  }
});

root.addEventListener("input", e => {
  if (e.target.id === "user-search") {
    state.filter = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const again = document.getElementById("user-search");
    again?.focus(); again?.setSelectionRange(pos, pos);
  }
});

async function init() {
  try {
    const fb = await getFb();
    fb.onAuthStateChanged(fb.auth, async user => {
      const email = String(user?.email || "").toLowerCase();
      if (user && ALLOWED_ADMINS.includes(email)) {
        state.user = user;
        await load();
      } else {
        showGate();
      }
    });
  } catch (e) {
    showGate(e.message);
  }
}

window.__leafSaveTask = () => handleSaveTaskForm(null);
init();
})();
