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

function message(t, success = false) {
  const el = document.querySelector(".toast");
  if (el) el.remove();
  const n = document.createElement("div");
  n.className = "toast" + (success ? " toast-success" : "");
  n.textContent = t;
  document.body.append(n);
  setTimeout(() => n.remove(), 3200);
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
      referralsRaw,
      packagesRaw,
      settingsRaw,
      bugReports,
      messageReports,
      suggestions,
      deletionRequests,
      auditLogs
    ] = await Promise.all([
      safeGetDocs(fb, "users"),
      safeGetDocs(fb, "redemptions"),
      safeGetDocs(fb, "promo_codes"),
      safeGetDocs(fb, "tasks"),
      safeGetDocs(fb, "referrals"),
      safeGetDocs(fb, "packages"),
      safeGetDocs(fb, "settings"),
      safeGetDocs(fb, "bug_reports"),
      safeGetDocs(fb, "message_reports"),
      safeGetDocs(fb, "suggestions"),
      safeGetDocs(fb, "deletion_requests"),
      safeGetDocs(fb, "audit_logs")
    ]);

    const users = usersRaw.map(u => ({
      user_id: u.id,
      username: u.username || u.name || "leaf_user",
      name: u.name || "Leaf User",
      email: u.email || "",
      referral_code: u.referral_code || "",
      balance: Number(u.coins || 0),
      coins: Number(u.coins || 0),
      lifetime_earned: Number(u.lifetime_earned || 0),
      account_status: u.account_status || "active",
      is_verified_creator: u.is_verified_creator === true,
      created_at: u.created_at || ""
    }));

    const redemptions = redemptionsRaw
      .map(r => ({
        ...r,
        user_id: r.uid || r.user_id || "",
        username: r.username || r.email || "Leaf user",
        status: r.status || "pending"
      }))
      .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));

    const promo_codes = promoCodesRaw.map(p => ({
      ...p,
      code: p.code || p.id,
      coin_reward: Number(p.reward ?? p.coin_reward ?? 0),
      max_uses: Number(p.max_uses ?? 100),
      current_uses: Number(p.current_uses ?? 0),
      is_active: p.active !== false && p.is_active !== false
    }));

    const defaultPackages = [
      { id: "1", payment_method: "google_play", value_inr: 15, coins_required: 1500, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
      { id: "2", payment_method: "google_play", value_inr: 30, coins_required: 3000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
      { id: "3", payment_method: "google_play", value_inr: 50, coins_required: 5000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
      { id: "4", payment_method: "google_play", value_inr: 100, coins_required: 10000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
      { id: "5", payment_method: "upi", value_inr: 10, coins_required: 1000, active: true, inventory_count: null, per_user_limit: 2, daily_limit: 100 },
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

    const standings = [...users]
      .sort((a, b) => Number(b.lifetime_earned || 0) - Number(a.lifetime_earned || 0))
      .slice(0, 20)
      .map((u, idx) => ({
        rank: idx + 1,
        username: u.username || u.name || u.email || u.user_id,
        user_id: u.user_id,
        coins: Number(u.lifetime_earned || 0)
      }));

    const totalCoinsHeld = users.reduce((s, u) => s + Number(u.coins || 0), 0);
    const totalLifetime = users.reduce((s, u) => s + Number(u.lifetime_earned || 0), 0);

    state.data = {
      users,
      redemptions,
      promo_codes,
      tasks: tasksRaw,
      submissions: [],
      referrals: referralsRaw,
      packages,
      settingsMap,
      bug_reports: bugReports,
      message_reports: messageReports,
      suggestions,
      deletion_requests: deletionRequests,
      audit: auditLogs.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))),
      contest: { week_start: "Current Active Cycle", standings },
      cpx_surveys_enabled: settingsMap.cpx_surveys_enabled !== false,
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
        pending_task_reviews: 0,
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

async function uploadCpxLogo(file) {
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { message("Choose a JPG, PNG or WebP image."); return; }
  if (file.size > 4 * 1024 * 1024) { message("Image must be 4 MB or smaller."); return; }
  let objectUrl = "";
  try {
    objectUrl = URL.createObjectURL(file);
    const image = new Image();
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error("Could not read image.")); image.src = objectUrl; });
    const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/webp", 0.8);
    const input = document.getElementById("cpx-logo-url");
    if (input) input.value = dataUrl;
    const preview = document.getElementById("cpx-logo-preview");
    if (preview) preview.innerHTML = `<img src="${dataUrl}" alt="CPX Logo" style="width:100%;height:100%;object-fit:contain">`;
    message("Logo compressed and ready. Click Save CPX Research Logo.", true);
  } catch (err) {
    message(err.message || "Image compression failed.");
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

async function showUserHistory(userId) {
  try {
    const fb = await getFb();
    const u = state.data.users.find(x => x.user_id === userId) || {};
    const snap = await fb.getDocs(fb.query(fb.collection(fb.db, "users", userId, "transactions"), fb.orderBy("created_at", "desc"), fb.limit(50)));
    const rows = snap.docs.map(d => {
      const t = d.data();
      const amount = Number(t.amount || 0);
      return `<tr><td>${dateIST(t.created_at)}</td><td><b>${esc(t.title || "Coin activity")}</b></td><td style="font-weight:800;color:${amount < 0 ? "#b42318" : "#16803d"};white-space:nowrap">${amount > 0 ? "+" : ""}${num(amount)}</td><td>${esc(t.status || "completed")}</td></tr>`;
    }).join("");
    const markup = `<div id="user-history-overlay" style="position:fixed;inset:0;z-index:10000;background:rgba(10,20,14,.62);display:flex;justify-content:flex-end"><section role="dialog" aria-modal="true" style="width:min(760px,100%);height:100%;overflow:auto;background:#fff;padding:22px;box-shadow:-12px 0 40px rgba(0,0,0,.2)"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px"><div><div class="eyebrow">MANAGEMENT · USERS</div><h2 style="margin:5px 0">Coin transaction history</h2><p style="margin:0;color:var(--muted)">${esc(u.username || u.name || "Leaf user")} · ${esc(userId)}</p></div><button class="btn btn-line btn-sm" data-admin="history-close">Close</button></div><div style="margin:16px 0" class="notice">Recorded coin activity · Chronological order · All timestamps in IST</div>${table(["Date & time (IST)", "Activity", "Coins", "Status"], rows || '<tr><td colspan="4">No coin transactions found for this user.</td></tr>')}</section></div>`;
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
      const snap = await fb.getDocs(fb.query(fb.collection(fb.db, "users", u.user_id, "transactions"), fb.orderBy("created_at", "desc"), fb.limit(25))).catch(() => ({ docs: [] }));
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
    ["Weekly contest standings", num(d.weekly_participants) + " participants", "Top players ranked by lifetime earned coins."]
  ];
  return `<section class="panel data-integrity-panel"><div class="screen-title"><h2>Data Integrity Audit</h2><p>Live cross-checks from Cloud Firestore collections.</p></div>${table(["Source", "Stored value", "What it means"], rows.map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join(""))}</section>`;
}

function overview() {
  const c = state.data.contest || {}, rows = (c.standings || []).map(x => `<tr><td>#${x.rank}</td><td>${esc(x.username)}</td><td>${num(x.coins)}</td></tr>`).join("");
  const contest = `<section class="panel contest-admin-panel"><div class="screen-title"><h2>Weekly Contest · Live Standings</h2><p>Top players ranked by Gold Leaf Coins earned</p></div>${table(["Rank", "Participant", "Coins earned"], rows || '<tr><td colspan="3">No participants yet.</td></tr>')}</section>`;
  return `<div class="screen-title"><h1>Overview</h1><p>Key account, activity and withdrawal metrics at a glance.</p></div>${stats()}${contest}${dataIntegrity()}`;
}

function tasksV2() {
  const categories = ["YouTube / Video Watch", "Other Video Platform", "App Offers", "Website / Signup", "Survey Wall"];
  const allTasks = state.data.tasks || [], archivedCount = allTasks.filter(x => !!x.deleted_at).length;
  const t = allTasks.filter(x => state.showArchivedTasks ? !!x.deleted_at : !x.deleted_at).map(x => {
    const archived = !!x.deleted_at;
    return `<tr><td><b>${esc(x.title)}</b><small style="display:block;color:var(--muted)">${esc(x.category)}</small></td><td>${num(x.reward_coins)}</td><td>${num(x.video_duration_seconds || 30)} sec</td><td><span class="tag ${x.active !== false && !archived ? "" : "neutral"}">${archived ? "Archived" : x.active !== false ? "Active" : "Inactive"}</span></td><td><div style="display:flex;gap:5px;flex-wrap:wrap"><button class="btn btn-sm btn-line" data-admin="task-edit" data-id="${esc(x.id)}">Edit</button>${!archived ? `<button class="btn btn-sm btn-line" data-admin="task-toggle" data-id="${esc(x.id)}">${x.active !== false ? "Deactivate" : "Activate"}</button><button class="btn btn-sm btn-danger" data-admin="task-delete" data-id="${esc(x.id)}">Delete</button>` : ""}</div></td></tr>`;
  }).join("");
  return `<div class="screen-title"><h1>Task &amp; offer management</h1><p>Create and maintain the active task catalogue in Firestore.</p></div>
  <section class="panel" style="margin-bottom:14px"><h3 id="task-form-heading">Create a task</h3>
    <form id="task-form"><input type="hidden" name="id" value="">
      <div class="stats-grid">
        <div class="field"><label>Title</label><input name="title" required maxlength="100"></div>
        <div class="field"><label>Category</label><select name="category">${categories.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}</select></div>
        <div class="field"><label>Reward coins</label><input name="reward_coins" type="number" min="0" value="25"></div>
        <div class="field"><label>Duration (seconds)</label><input name="video_duration_seconds" type="number" min="0" value="30"></div>
      </div>
      <div class="field"><label>Partner / Video URL</label><input name="external_url" type="url" placeholder="https://..."></div>
      <div class="field"><label>Description / Instructions</label><textarea name="description" rows="2" required maxlength="500"></textarea></div>
      <div class="field"><label>Requirements</label><input name="requirements" maxlength="500"></div>
      <label style="font-size:12px"><input type="checkbox" name="active" checked> Active</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" id="task-save-button">Create task</button><button class="btn btn-line" type="button" data-admin="task-form-reset">Clear form</button></div>
    </form>
  </section>
  <div class="section-head task-catalogue-head"><h2>Task catalogue</h2><button type="button" class="btn btn-sm btn-line" data-admin="tasks-archived-toggle">${state.showArchivedTasks ? "Show Active Tasks" : `Show Archived (${num(archivedCount)})`}</button></div>
  ${table(["Task", "Reward", "Duration", "Status", "Actions"], t || '<tr><td colspan="5">No tasks found.</td></tr>')}`;
}

function redemptions() {
  const filters = ["pending", "under_review", "approved", "completed", "rejected"];
  const selected = state.redemptionFilter || "pending";
  const rows = state.data.redemptions.filter(r => r.status === selected).map(r => {
    const gift = r.payment_method !== "upi", id = esc(r.id), status = esc(r.status);
    let action = "";
    if (!["completed", "rejected"].includes(r.status)) {
      if (gift) action = `<form class="issue-code-form" data-request="${id}"><div class="field"><label>Redeem Code</label><input name="gift_card_code" maxlength="100" autocomplete="off" placeholder="Enter authorized Google Play code" required></div><button class="btn btn-sm">Approve &amp; Send Code</button></form>`;
      else action = `<div class="field"><label>Transaction UTR / Reference Number</label><input id="utr-${id}" maxlength="100" placeholder="Enter actual bank UTR"></div><button class="btn btn-sm" data-admin="mark-paid" data-id="${id}">Mark Paid</button>`;
      action += `<div class="redemption-admin-actions"><button class="btn btn-sm btn-line" data-admin="redemption-status" data-id="${id}" data-status="under_review">Move to Under Review</button><button class="btn btn-sm btn-danger" data-admin="redemption-status" data-id="${id}" data-status="rejected" data-uid="${esc(r.user_id)}" data-coins="${r.coin_cost}">Reject with Reason</button></div>`;
    }
    const copy = r.upi_id ? `<button class="btn btn-sm btn-line" data-admin="copy-upi" data-upi="${esc(r.upi_id)}">Copy UPI ID</button>` : "";
    return `<article class="redemption-admin-card"><div class="redemption-admin-top"><div><b>${esc(r.username || "Leaf user")}</b><small>${esc(String(r.user_id).slice(0, 14))}… · ${date(r.created_at)}</small></div><span class="tag ${r.status === "rejected" ? "rejected" : r.status === "completed" ? "approved" : "pending"}">${status.replaceAll("_", " ")}</span></div><div class="redemption-admin-value"><div><small>${gift ? "Google Play Gift Card" : "UPI payout"}</small><strong>₹${num(r.gift_value_inr)}</strong></div><div><small>Coins held</small><strong>${num(r.coin_cost)}</strong></div></div><div class="redemption-admin-meta"><small>Request ID: ${id}</small>${r.upi_id ? `<small>UPI ID: <b>${esc(r.upi_id)}</b> ${copy}</small>` : ""}${r.fulfillment_reference ? `<small>Payment UTR / ref: ${esc(r.fulfillment_reference)}</small>` : ""}${r.admin_note ? `<small>Admin note: ${esc(r.admin_note)}</small>` : ""}${r.refunded_at ? `<small class="refund-label">Coins refunded · ${date(r.refunded_at)}</small>` : ""}</div>${r.gift_card_code ? `<div class="issued-code"><small>Code sent</small><b>${esc(r.gift_card_code)}</b></div>` : ""}${action ? `<div class="redemption-admin-actions">${action}</div>` : ""}</article>`;
  }).join("");
  return `<div class="screen-title"><h1>Withdrawal requests</h1><p>Review requests, send Google Play codes, record UPI UTRs, or reject and refund coins.</p></div><div class="tabs redemption-filter-tabs">${filters.map(f => `<button data-admin="redemption-filter" data-filter="${f}" class="${selected === f ? "active" : ""}">${f.replaceAll("_", " ")}</button>`).join("")}</div><div class="redemption-admin-list">${rows || `<div class="panel"><div class="empty">No ${selected.replaceAll("_", " ")} requests.</div></div>`}</div>`;
}

function users() {
  const f = state.filter.toLowerCase();
  const verifiedUsers = state.data.users.filter(u => u.is_verified_creator === true);
  const visibleUsers = state.data.users.filter(u => (!state.verifiedOnly || u.is_verified_creator === true) && `${u.username} ${u.name} ${u.email} ${u.user_id} ${u.referral_code}`.toLowerCase().includes(f));
  const rows = visibleUsers.map(u => `<tr><td><button type="button" class="btn btn-sm btn-line" data-copy-username="${esc("@" + String(u.username || "").replace(/^@+/, ""))}">${esc("@" + String(u.username || "").replace(/^@+/, ""))} ⧉</button> ${u.is_verified_creator ? '<span class="tag approved">✓ Verified Creator</span>' : ""}<small style="display:block;color:var(--muted)">${esc(u.email || "No email")}</small><small style="display:block;color:var(--muted)">Code: ${esc(u.referral_code || "—")}</small></td><td><b>${num(u.balance)}</b></td><td>${num(u.lifetime_earned)}</td><td><span class="tag ${u.account_status === "active" ? "" : "rejected"}">${esc(u.account_status)}</span></td><td>${date(u.created_at)}</td><td style="display:flex;gap:5px;flex-wrap:wrap"><button class="btn btn-sm btn-soft" data-admin="view-history" data-user="${esc(u.user_id)}">View History</button> <button class="btn btn-sm btn-line" data-admin="creator-toggle" data-user="${esc(u.user_id)}" data-enabled="${!u.is_verified_creator}">${u.is_verified_creator ? "Revoke Creator" : "Grant Creator"}</button> <button class="btn btn-sm btn-soft" data-admin="adjust" data-user="${esc(u.user_id)}">Adjust coins</button> <button class="btn btn-sm btn-line" data-admin="status" data-user="${esc(u.user_id)}" data-status="${esc(u.account_status)}">${u.account_status === "active" ? "Suspend" : "Reactivate"}</button> ${u.account_status === "banned" ? "" : `<button class="btn btn-sm btn-danger" data-admin="ban" data-user="${esc(u.user_id)}">Ban</button>`}</td></tr>`).join("");

  return `<div class="screen-title"><h1>User management</h1><p>Manage wallet coins, Verified Creator badges, and account statuses in Firestore.</p><button class="btn btn-soft" data-admin="all-user-history">View all users’ transaction history</button></div>
  <section class="panel" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h3 style="margin:0">Verified Creators · ${num(verifiedUsers.length)}</h3></div><button type="button" class="btn ${state.verifiedOnly ? "" : "btn-line"}" data-verified-filter="true">${state.verifiedOnly ? "Show all users" : "Show verified only"}</button></div><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">${verifiedUsers.map(v => `<span class="tag approved">✓ ${esc(v.username || v.email || "User")}</span>`).join("") || '<span style="color:var(--muted)">No active Verified Creator badges.</span>'}</div></section>
  <section class="panel" style="margin-bottom:14px"><h3>Exclusive Creator Badge</h3><p>Grant or revoke the Verified Creator badge using exact @username or email address.</p><form id="creator-badge-form" style="display:flex;gap:8px;flex-wrap:wrap"><input name="username" type="text" placeholder="@username or email address" required style="flex:1;min-width:160px"><select name="enabled"><option value="true">Grant badge</option><option value="false">Revoke badge</option></select><button class="btn" type="submit">Apply</button></form></section>
  <div class="field"><label>Search users</label><input id="user-search" placeholder="Search username, email, user ID or referral code" value="${esc(state.filter)}"></div>
  ${table(["User", "Available coins", "Lifetime earned", "Status", "Joined", "Actions"], rows || '<tr><td colspan="6">No users match your search.</td></tr>')}`;
}

function promoCodes() {
  const rows = (state.data.promo_codes || []).map(p => `<tr><td><b>${esc(p.code)}</b></td><td>${num(p.coin_reward)}</td><td>${num(p.current_uses)} / ${num(p.max_uses)}</td><td><span class="tag ${p.is_active ? "" : "neutral"}">${p.is_active ? "Active" : "Inactive"}</span></td><td><button class="btn btn-sm btn-soft" data-admin="promo-toggle" data-id="${esc(p.id)}" data-active="${!p.is_active}">${p.is_active ? "Deactivate" : "Activate"}</button> <button class="btn btn-sm btn-danger" data-admin="promo-delete" data-id="${esc(p.id)}">Delete</button></td></tr>`).join("");
  return `<div class="screen-title"><h1>Promo codes</h1><p>Create bonus codes and monitor their usage.</p></div><div class="panel" style="margin-bottom:14px"><form id="promo-form"><div class="stats-grid"><div class="field"><label>Code</label><input name="code" required maxlength="32" placeholder="LEAF100" style="text-transform:uppercase"></div><div class="field"><label>Coin reward</label><input name="coin_reward" type="number" min="1" required></div><div class="field"><label>Maximum uses</label><input name="max_uses" type="number" min="1" value="100" required></div></div><button class="btn">Create promo code</button></form></div>${table(["Code", "Reward", "Uses", "Status", "Action"], rows || '<tr><td colspan="5">No promo codes created.</td></tr>')}`;
}

function packages() {
  const section = method => {
    const rows = state.data.packages.filter(p => (p.payment_method || "google_play") === method).map(p => `<tr><td>${num(p.coins_required)}</td><td>₹${num(p.value_inr)}</td><td><span class="tag ${p.active !== false ? "" : "neutral"}">${p.active !== false ? "Enabled" : "Disabled"}</span></td><td>${p.inventory_count === null || p.inventory_count === undefined ? "Manual / on-demand" : num(p.inventory_count)}</td><td>${num(p.per_user_limit || 2)}</td><td><button class="btn btn-sm btn-soft" data-admin="package-edit" data-id="${esc(p.id)}">Edit</button></td></tr>`).join("");
    return `<section class="panel payout-package-section"><h2>${method === "upi" ? "UPI Payout Packages" : "Google Play Gift Card Packages"}</h2>${table(["Coins required", "₹ value", "Status", "Inventory", "Per-user limit", "Edit"], rows || '<tr><td colspan="6">No packages.</td></tr>')}</section>`;
  };
  return `<div class="screen-title"><h1>Payout Packages (Gift Cards &amp; UPI)</h1><p>Configure coin costs and INR values.</p></div>${section("google_play")}${section("upi")}`;
}

function rewards() {
  const s = state.data.settingsMap || {};
  const daily = Array.isArray(s.checkin_rewards) ? s.checkin_rewards : [10, 15, 20, 25, 30, 40, 100];
  const ref = s.referral_reward ?? 200;
  return `<div class="screen-title"><h1>Reward configuration</h1><p>Configure check-in rewards, referral bonus, and Telegram URL.</p></div>
  <div class="panel"><form id="rewards-form">
    <div class="field"><label>7-day check-in coins (comma-separated)</label><input name="checkin_rewards" value="${esc(daily.join(","))}"></div>
    <div class="field"><label>Referral reward coins</label><input name="referral_reward" type="number" min="0" value="${num(ref)}"></div>
    <div class="field"><label>Official Telegram channel URL</label><input name="telegram_channel_url" type="url" value="${esc(s.telegram_channel_url || "https://t.me/LeafEarnOfficial")}"></div>
    <button class="btn" style="margin-top:15px">Save reward settings</button>
  </form></div>`;
}

function referralTracking() {
  const all = state.data.referrals || [];
  const ready = all.filter(r => Number(r.checkin_days || 0) >= 3 && r.status !== "rewarded").length;
  const rows = all.map(r => {
    const days = Math.min(3, Number(r.checkin_days || 0)), credited = r.status === "rewarded", isReady = days >= 3 && !credited;
    return `<tr><td><b>${esc(r.referred_username || r.referred_uid || "User")}</b></td><td><b>${esc(r.referrer_uid || "—")}</b></td><td>${dateIST(r.created_at)}</td><td><b>${days}/3</b></td><td>${credited ? '<span class="tag approved">Rewarded</span>' : isReady ? '<span class="tag pending">Ready · 200 coins</span>' : '<span class="tag neutral">In progress</span>'}</td><td>${isReady ? `<button class="btn btn-sm" data-admin="referral-credit" data-id="${esc(r.id)}" data-referrer="${esc(r.referrer_uid)}">Credit 200 Coins</button>` : credited ? "Credited ✓" : "Waiting for 3/3"}</td></tr>`;
  }).join("");
  return `<div class="screen-title"><h1>Referral Tracking</h1><p>Referrer reward: 200 coins after 3 distinct check-ins.</p></div><div class="stats-grid"><div class="stat-card"><small>Total referrals</small><strong>${num(all.length)}</strong></div><div class="stat-card"><small>Ready for credit</small><strong>${num(ready)}</strong></div></div>${table(["Referred user", "Referrer", "Signup date", "Daily check-ins", "Status", "Action"], rows || '<tr><td colspan="6">No referral signups found.</td></tr>')}`;
}

function announcements() {
  return `<div class="screen-title"><h1>Announcements</h1><p>Send an in-app message to all active users.</p></div><div class="panel"><form id="announce-form"><div class="field"><label>Title</label><input name="title" required maxlength="100"></div><div class="field"><label>Message</label><textarea name="body" rows="4" required maxlength="500"></textarea></div><button class="btn">Publish announcement</button></form></div>`;
}

function cpxSurveyPanel() {
  const enabled = state.data.cpx_surveys_enabled === true;
  const savedLogo = String(state.data.settingsMap?.cpx_research_logo_url || "");
  return `<section class="panel" style="margin:16px 0;border:1px solid #d8e5d7"><div class="screen-title"><h2>CPX Research · Surveys</h2><p>App ID 38109 · Survey wall &amp; logo configuration.</p></div>
    <label style="display:flex;align-items:center;gap:12px;padding:12px 0;font-weight:800"><input type="checkbox" data-admin-config="cpx_surveys_enabled" ${enabled ? "checked" : ""} style="width:20px;height:20px;accent-color:#16A34A">Enable CPX Research Surveys Wall</label>
    <form id="cpx-logo-form" style="margin-top:12px;padding-top:14px;border-top:1px solid var(--border)"><h3 style="margin:0 0 10px">CPX Logo Upload</h3>
      <div class="field"><label>Upload image file</label><input id="cpx-logo-file" type="file" accept="image/jpeg,image/png,image/webp"></div>
      <div class="field"><label>Or image URL / Data URL</label><input id="cpx-logo-url" name="image_url" type="text" value="${esc(savedLogo)}"></div>
      <div id="cpx-logo-preview" style="width:96px;height:96px;border:1px solid var(--border);border-radius:14px;background:#f4f6f9;display:flex;align-items:center;justify-content:center;overflow:hidden;margin:8px 0 12px">${savedLogo ? `<img src="${esc(savedLogo)}" style="width:100%;height:100%;object-fit:contain">` : '<span style="font-size:32px">📊</span>'}</div>
      <button class="btn" type="submit">Save CPX Research Logo</button>
    </form>
  </section>`;
}

function unityAdsSettings() {
  const s = state.data.settingsMap || {};
  return `<section class="panel" style="margin:14px 0"><div class="screen-title"><h2>Unity Ads Configuration</h2><p>Android rewarded-video SDK settings.</p></div>
    <form id="unity-ads-form">
      <div class="field"><label>Unity Game ID (Android)</label><input name="game_id" value="${esc(s.unity_game_id || "800437007")}" required></div>
      <div class="field"><label>Rewarded Placement ID</label><input name="placement_id" value="${esc(s.unity_placement_id || "BP_Rewarded_Android")}" required></div>
      <button class="btn" style="margin-top:10px">Save Unity Ads Settings</button>
    </form>
  </section>`;
}

function featureSettings() {
  return `<div class="screen-title"><h1>Settings</h1><p>Control launch features globally in Firestore.</p></div>${cpxSurveyPanel()}${unityAdsSettings()}
  <section class="panel"><h2>Wallet &amp; payouts</h2><label style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0"><span><b>UPI Payouts</b></span><input type="checkbox" data-admin-config="upi_payouts_enabled" ${state.data.upi_payouts_enabled === true ? "checked" : ""}></label></section>`;
}

function bugReports() {
  const rows = (state.data.bug_reports || []).map(r => `<article class="panel" style="margin:0 0 12px"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px"><div><span class="tag ${r.status === "resolved" ? "approved" : "pending"}">${esc(r.status || "open")}</span><h3 style="margin:9px 0 4px">${esc(r.subject)}</h3><small style="color:var(--muted)">${esc(r.email)} · ${date(r.created_at)}</small></div>${r.status !== "resolved" ? `<button class="btn btn-sm" data-admin="bug-report-resolve" data-id="${esc(r.id)}">Mark Resolved</button>` : ""}</div><p style="margin-top:12px">${esc(r.description)}</p></article>`).join("");
  return `<div class="screen-title"><h1>Bug Reports</h1></div>${rows || '<div class="panel"><div class="empty">No bug reports submitted.</div></div>'}`;
}

function messageReports() {
  const rows = (state.data.message_reports || []).map(r => `<article class="panel" style="margin:0 0 12px"><h3>${esc(r.reason || "Report")}</h3><p>${esc(r.details || "")}</p></article>`).join("");
  return `<div class="screen-title"><h1>Chat Safety Reports</h1></div>${rows || '<div class="panel"><div class="empty">No chat safety reports yet.</div></div>'}`;
}

function suggestions() {
  const rows = (state.data.suggestions || []).map(s => `<article class="panel" style="margin:0 0 12px"><span class="tag pending">${esc(s.status || "submitted")}</span><h3 style="margin:8px 0 4px">${esc(s.title)}</h3><small style="color:var(--muted)">${esc(s.email)} · ${date(s.created_at)}</small><p style="margin-top:10px">${esc(s.description)}</p></article>`).join("");
  return `<div class="screen-title"><h1>Suggestions</h1></div>${rows || '<div class="panel"><div class="empty">No suggestions submitted yet.</div></div>'}`;
}

function deletionRequests() {
  const rows = (state.data.deletion_requests || []).map(r => `<article class="panel" style="margin:0 0 12px"><span class="tag pending">${esc(r.status || "pending")}</span><h3 style="margin:8px 0 4px">${esc(r.email || "User")}</h3><p><b>Reason:</b> ${esc(r.reason || "")}</p>${r.explanation ? `<p>${esc(r.explanation)}</p>` : ""}</article>`).join("");
  return `<div class="screen-title"><h1>Deletion Requests</h1></div>${rows || '<div class="panel"><div class="empty">No account deletion requests.</div></div>'}`;
}

function audit() {
  const rows = state.data.audit.map(x => `<tr><td>${date(x.created_at)}</td><td>${esc(x.action)}</td><td>${esc(x.target_type)} / ${esc(x.target_id)}</td><td>${esc(x.admin_id)}</td><td><code>${esc(JSON.stringify(x.details || {}).slice(0, 120))}</code></td></tr>`).join("");
  return `<div class="screen-title"><h1>Audit Log</h1><p>Administrator actions recorded in Firestore.</p></div>${table(["Date", "Action", "Target", "Admin", "Details"], rows || '<tr><td colspan="5">No admin actions recorded yet.</td></tr>')}`;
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
    ["Moderation & Logs", [["bug-reports", "Bug Reports"], ["message-reports", "Chat Safety"], ["suggestions", "Suggestions"], ["deletion-requests", "Deletion Requests"], ["audit", "Audit Log"]]]
  ];
  const flat = groups.flatMap(g => g[1]);
  const counts = {
    "redemptions": Number(state.data.stats?.pending_redemptions || 0),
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
  if (e.target?.id === "cpx-logo-file") { await uploadCpxLogo(e.target.files?.[0]); return; }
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
    if (a === "redemption-filter") { state.redemptionFilter = b.dataset.filter; render(); }
    else if (a === "copy-upi") { await navigator.clipboard.writeText(b.dataset.upi || ""); message("UPI ID copied.", true); }
    else if (a === "redemption-status") {
      const status = b.dataset.status;
      if (status === "rejected") {
        const reason = prompt("Reason for rejection:");
        if (!reason) return;
        const refund = Number(b.dataset.coins || 0), uid = b.dataset.uid;
        await fb.updateDoc(fb.doc(fb.db, "redemptions", b.dataset.id), { status: "rejected", admin_note: reason, refunded_at: new Date().toISOString() });
        if (refund > 0 && uid) {
          await fb.updateDoc(fb.doc(fb.db, "users", uid), { coins: fb.increment(refund) });
          await fb.addDoc(fb.collection(fb.db, "users", uid, "transactions"), { title: `Withdrawal Refunded (${reason})`, amount: refund, status: "completed", created_at: new Date().toISOString() });
        }
        await logAudit(fb, "redemption_rejected", "redemption", b.dataset.id, { reason, refund });
        message("Rejected & coins refunded!", true); await load();
      } else {
        await fb.updateDoc(fb.doc(fb.db, "redemptions", b.dataset.id), { status });
        await logAudit(fb, "redemption_status", "redemption", b.dataset.id, { status });
        message("Status updated.", true); await load();
      }
    }
    else if (a === "mark-paid") {
      const utr = document.getElementById(`utr-${b.dataset.id}`)?.value?.trim() || "";
      if (utr.length < 4) { message("Enter the actual UTR / reference number."); return; }
      await fb.updateDoc(fb.doc(fb.db, "redemptions", b.dataset.id), { status: "completed", fulfillment_reference: utr, completed_at: new Date().toISOString() });
      await logAudit(fb, "redemption_mark_paid", "redemption", b.dataset.id, { utr });
      message("Marked Paid!", true); await load();
    }
    else if (a === "adjust") {
      const amt = Number(prompt("Enter coins to add (or negative like -50):"));
      if (!amt || Number.isNaN(amt)) return;
      const uid = b.dataset.user;
      await fb.updateDoc(fb.doc(fb.db, "users", uid), { coins: fb.increment(amt), ...(amt > 0 ? { lifetime_earned: fb.increment(amt) } : {}) });
      await fb.addDoc(fb.collection(fb.db, "users", uid, "transactions"), { title: amt > 0 ? "Admin Bonus Adjustment" : "Admin Balance Adjustment", amount: amt, status: "completed", created_at: new Date().toISOString() });
      await logAudit(fb, "coin_adjust", "user", uid, { amount: amt });
      message("Balance updated!", true); await load();
    }
    else if (a === "creator-toggle") {
      const enabled = b.dataset.enabled === "true";
      await fb.updateDoc(fb.doc(fb.db, "users", b.dataset.user), { is_verified_creator: enabled });
      await logAudit(fb, "creator_badge", "user", b.dataset.user, { enabled });
      message(enabled ? "Verified Creator granted!" : "Creator badge revoked.", true); await load();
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
    else if (a === "promo-delete") { await fb.updateDoc(fb.doc(fb.db, "promo_codes", b.dataset.id), { active: false }); message("Promo deactivated.", true); await load(); }
    else if (a === "referral-credit") {
      await fb.updateDoc(fb.doc(fb.db, "referrals", b.dataset.id), { status: "rewarded" });
      await fb.updateDoc(fb.doc(fb.db, "users", b.dataset.referrer), { coins: fb.increment(200), lifetime_earned: fb.increment(200) });
      await fb.addDoc(fb.collection(fb.db, "users", b.dataset.referrer, "transactions"), { title: "Referral Milestone Reward", amount: 200, status: "completed", created_at: new Date().toISOString() });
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
        f.elements.reward_coins.value = t.reward_coins || 25; f.elements.video_duration_seconds.value = t.video_duration_seconds || 30;
        f.elements.external_url.value = t.external_url || ""; f.elements.description.value = t.description || "";
        f.elements.requirements.value = t.requirements || ""; f.elements.active.checked = t.active !== false;
        document.getElementById("task-form-heading").textContent = "Edit Task";
        document.getElementById("task-save-button").textContent = "Update Task";
      }
    }
    else if (a === "task-form-reset") {
      const f = document.getElementById("task-form");
      f?.reset(); if (f) f.elements.id.value = "";
      document.getElementById("task-form-heading").textContent = "Create a task";
      document.getElementById("task-save-button").textContent = "Create task";
    }
    else if (a === "package-edit") {
      const p = state.data.packages.find(x => String(x.id) === String(b.dataset.id));
      if (!p) return;
      const coins = prompt("Required coins:", p.coins_required); if (coins === null) return;
      const value = prompt("INR amount:", p.value_inr); if (value === null) return;
      await fb.setDoc(fb.doc(fb.db, "packages", String(p.id)), { ...p, coins_required: Number(coins), value_inr: Number(value) }, { merge: true });
      message("Package updated!", true); await load();
    }
    else if (a === "bug-report-resolve") { await fb.updateDoc(fb.doc(fb.db, "bug_reports", b.dataset.id), { status: "resolved", resolved_at: new Date().toISOString() }); message("Marked resolved.", true); await load(); }
  } catch (err) {
    message(err.message || "Action failed.");
  }
});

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
      await fb.updateDoc(fb.doc(fb.db, "redemptions", f.dataset.request), { status: "completed", gift_card_code: code, completed_at: new Date().toISOString() });
      await logAudit(fb, "redemption_issue_code", "redemption", f.dataset.request, { code });
      message("Gift card code sent to user!", true); await load();
    }
    else if (f.id === "promo-form") {
      const d = new FormData(f), code = String(d.get("code") || "").trim().toUpperCase();
      await fb.setDoc(fb.doc(fb.db, "promo_codes", code), { reward: Number(d.get("coin_reward") || 50), max_uses: Number(d.get("max_uses") || 100), current_uses: 0, active: true, created_at: new Date().toISOString() });
      message(`Promo code ${code} created!`, true); await load();
    }
    else if (f.id === "announce-form") {
      const d = new FormData(f);
      await fb.addDoc(fb.collection(fb.db, "announcements"), { title: d.get("title"), body: d.get("body"), created_at: new Date().toISOString() });
      f.reset(); message("Announcement published!", true);
    }
    else if (f.id === "cpx-logo-form") {
      const url = String(new FormData(f).get("image_url") || "").trim();
      await fb.setDoc(fb.doc(fb.db, "settings", "cpx_research_logo_url"), { value: url });
      message("CPX Research logo saved!", true); await load();
    }
    else if (f.id === "task-form") {
      const d = new FormData(f), id = String(d.get("id") || "").trim();
      const payload = {
        title: d.get("title"), category: d.get("category"), reward_coins: Number(d.get("reward_coins") || 0),
        video_duration_seconds: Number(d.get("video_duration_seconds") || 0), external_url: d.get("external_url") || "",
        description: d.get("description") || "", requirements: d.get("requirements") || "", active: d.has("active")
      };
      if (id) await fb.updateDoc(fb.doc(fb.db, "tasks", id), payload);
      else await fb.addDoc(fb.collection(fb.db, "tasks"), { ...payload, created_at: new Date().toISOString() });
      message("Task saved!", true); await load();
    }
    else if (f.id === "rewards-form") {
      const d = new FormData(f);
      const daily = String(d.get("checkin_rewards") || "").split(",").map(x => Number(x.trim())).filter(n => !Number.isNaN(n));
      await fb.setDoc(fb.doc(fb.db, "settings", "checkin_rewards"), { value: daily });
      await fb.setDoc(fb.doc(fb.db, "settings", "referral_reward"), { value: Number(d.get("referral_reward") || 200) });
      await fb.setDoc(fb.doc(fb.db, "settings", "telegram_channel_url"), { value: String(d.get("telegram_channel_url") || "") });
      message("Reward settings saved!", true); await load();
    }
    else if (f.id === "unity-ads-form") {
      const d = new FormData(f);
      await fb.setDoc(fb.doc(fb.db, "settings", "unity_game_id"), { value: String(d.get("game_id") || "") });
      await fb.setDoc(fb.doc(fb.db, "settings", "unity_placement_id"), { value: String(d.get("placement_id") || "") });
      message("Unity Ads settings saved!", true); await load();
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

init();
})();
