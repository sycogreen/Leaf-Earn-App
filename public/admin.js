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
  redemptionFilter: "pending",
  showArchivedTasks: false
};

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = v => Number(v || 0).toLocaleString("en-IN");
const date = v => v ? new Date(v).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
const dateIST = v => v ? new Date(v).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }) : "—";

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
      else if (++tries > 40) { clearInterval(t); reject(new Error("Firebase SDK failed to load.")); }
    }, 100);
  });
}

function showGate(note = "Sign in with your authorized Leaf Earn administrator Google account.") {
  root.innerHTML = `<main style="min-height:100vh;display:grid;place-items:center;padding:22px;background:#F4F6F9">
    <section style="width:min(430px,100%);background:#fff;border:1px solid #E5E7EB;border-radius:24px;padding:30px;box-shadow:0 18px 55px #244b3512;text-align:center">
      <div style="display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:20px">
        <img src="/assets/leaf-earn-brand.webp" alt="" width="48" height="48">
        <div style="font-weight:800;color:#111827;text-align:left">Leaf Earn<small style="display:block;font-size:10px;letter-spacing:1.5px;color:#4B5563">SECURE ADMIN ACCESS</small></div>
      </div>
      <h1 style="font-size:24px;color:#111827;margin:0 0 8px">Admin Verification</h1>
      <p style="color:#4B5563;line-height:1.55;margin:0 0 20px;font-size:13px">${esc(note)}</p>
      <button id="admin-google-btn" type="button" style="width:100%;border:0;border-radius:12px;background:#16A34A;color:white;padding:14px;font:inherit;font-weight:800;cursor:pointer">Continue with Admin Google Account</button>
      <a href="/index.html" style="display:block;margin-top:16px;color:#16A34A;font-size:13px;font-weight:700">Open User App ↗</a>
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
      promoCodes,
      tasks,
      referrals,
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

    const users = usersRaw.map(u => ({ user_id: u.id, ...u }));
    const redemptions = redemptionsRaw.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));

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
      .slice(0, 15)
      .map((u, idx) => ({
        rank: idx + 1,
        username: u.username || u.name || u.email || u.user_id,
        user_id: u.user_id,
        coins: Number(u.lifetime_earned || 0)
      }));

    state.data = {
      users,
      redemptions,
      promo_codes: promoCodes,
      tasks,
      referrals,
      packages,
      settingsMap,
      bug_reports: bugReports,
      message_reports: messageReports,
      suggestions,
      deletion_requests: deletionRequests,
      audit: auditLogs.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))),
      contest: { standings },
      cpx_surveys_enabled: settingsMap.cpx_surveys_enabled !== false,
      upi_payouts_enabled: settingsMap.upi_payouts_enabled !== false,
      app_tasks_enabled: settingsMap.app_tasks_enabled !== false,
      stats: {
        total_users: users.length,
        active_users_30d: users.filter(u => (u.account_status || "active") === "active").length,
        coins_redeemed: coinsRedeemed,
        pending_redemptions: byStatus.pending,
        active_tasks: tasks.filter(t => t.active !== false && !t.deleted_at).length,
        referral_qualified: referrals.filter(r => r.status === "rewarded" || Number(r.checkin_days || 0) >= 3).length,
        referral_total: referrals.length,
        redemption_by_status: byStatus
      }
    };
    render();
  } catch (e) {
    root.innerHTML = `<div class="admin-shell"><div class="panel"><h1>Admin Load Error</h1><p>${esc(e.message)}</p></div></div>`;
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

function table(headers, rows) {
  return `<div class="table-wrap"><table class="data-table"><thead><tr>${headers.map(x => `<th>${x}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function statsHtml() {
  const s = state.data.stats || {};
  const pipeline = ["pending", "under_review", "approved", "processing", "completed", "rejected"];
  const total = pipeline.reduce((n, k) => n + Number(s.redemption_by_status?.[k] || 0), 0);
  const kpis = [
    ["Registered Users", s.total_users],
    ["Active 30d", s.active_users_30d],
    ["Coins Redeemed", s.coins_redeemed],
    ["Pending Redemptions", s.pending_redemptions],
    ["Active Tasks", s.active_tasks],
    ["Qualified Referrals", `${Number(s.referral_qualified) || 0} / ${Number(s.referral_total) || 0}`]
  ];
  return `<div class="stats-grid admin-kpi-grid">${kpis.map(x => `<div class="stat-card"><small>${x[0]}</small><strong>${x[0] === "Qualified Referrals" ? x[1] : num(x[1])}</strong></div>`).join("")}</div>
  <section class="redemption-summary admin-pipeline"><div class="eyebrow">REDEMPTION PIPELINE</div>
    <div class="pipeline-track">${pipeline.map(k => `<span class="pipeline-segment pipeline-${k}" style="flex:${Math.max(0, Number(s.redemption_by_status?.[k] || 0))};min-width:${Number(s.redemption_by_status?.[k] || 0) > 0 ? "4px" : "0"}"></span>`).join("")}</div>
    <div class="pipeline-legend">${pipeline.map(k => `<div><span>${k.replaceAll("_", " ")}</span><b>${num(s.redemption_by_status?.[k] || 0)}</b></div>`).join("")}</div>
    <small class="pipeline-total">${num(total)} total withdrawal requests</small>
  </section>`;
}

function overview() {
  const c = state.data.contest || {};
  const rows = (c.standings || []).map(x => `<tr><td>#${x.rank}</td><td>${esc(x.username)}</td><td>${num(x.coins)}</td></tr>`).join("");
  return `<div class="screen-title"><h1>Overview</h1><p>Key account, activity and withdrawal metrics at a glance.</p></div>
  ${statsHtml()}
  <section class="panel contest-admin-panel"><div class="screen-title"><h2>Weekly Contest · Live Standings</h2><p>Top players ranked by earned Gold Leaf Coins.</p></div>
    ${table(["Rank", "Participant", "Coins earned"], rows || '<tr><td colspan="3">No participants yet.</td></tr>')}
  </section>`;
}

function tasksView() {
  const categories = ["YouTube / Video Watch", "Other Video Platform", "App Offers", "Website / Signup", "Survey Wall"];
  const allTasks = state.data.tasks || [];
  const archivedCount = allTasks.filter(x => !!x.deleted_at).length;
  const rows = allTasks.filter(x => state.showArchivedTasks ? !!x.deleted_at : !x.deleted_at).map(x => {
    const archived = !!x.deleted_at;
    return `<tr>
      <td><b>${esc(x.title)}</b><small style="display:block;color:var(--muted)">${esc(x.category)}</small></td>
      <td>${num(x.reward_coins)}</td>
      <td>${num(x.video_duration_seconds || 60)} sec</td>
      <td><span class="tag ${x.active !== false && !archived ? "" : "neutral"}">${archived ? "Archived" : x.active !== false ? "Active" : "Inactive"}</span></td>
      <td><div style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="btn btn-sm btn-line" data-admin="task-edit" data-id="${esc(x.id)}">Edit</button>
        ${!archived ? `<button class="btn btn-sm btn-line" data-admin="task-toggle" data-id="${esc(x.id)}">${x.active !== false ? "Deactivate" : "Activate"}</button>
        <button class="btn btn-sm btn-danger" data-admin="task-delete" data-id="${esc(x.id)}">Delete</button>` : ""}
      </div></td>
    </tr>`;
  }).join("");

  return `<div class="screen-title"><h1>Task &amp; Offer Management</h1><p>Create and manage tasks stored in Firestore.</p></div>
  <section class="panel" style="margin-bottom:14px"><h3 id="task-form-heading">Create a task</h3>
    <form id="task-form"><input type="hidden" name="id" value="">
      <div class="stats-grid">
        <div class="field"><label>Title</label><input name="title" required maxlength="100"></div>
        <div class="field"><label>Category</label><select name="category">${categories.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}</select></div>
        <div class="field"><label>Reward coins</label><input name="reward_coins" type="number" min="0" value="25"></div>
        <div class="field"><label>Duration (seconds)</label><input name="video_duration_seconds" type="number" min="0" value="30"></div>
      </div>
      <div class="field"><label>Partner / Video URL</label><input name="external_url" type="url" placeholder="https://..."></div>
      <div class="field"><label>Description</label><textarea name="description" rows="2" required></textarea></div>
      <div class="field"><label>Requirements</label><input name="requirements"></div>
      <label style="font-size:12px"><input type="checkbox" name="active" checked> Active</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
        <button class="btn" id="task-save-button">Create task</button>
        <button class="btn btn-line" type="button" data-admin="task-form-reset">Clear form</button>
      </div>
    </form>
  </section>
  <div class="section-head task-catalogue-head"><h2>Task catalogue</h2><button type="button" class="btn btn-sm btn-line" data-admin="tasks-archived-toggle">${state.showArchivedTasks ? "Show Active Tasks" : `Show Archived (${num(archivedCount)})`}</button></div>
  ${table(["Task", "Reward", "Duration", "Status", "Actions"], rows || '<tr><td colspan="5">No tasks found.</td></tr>')}`;
}

function redemptionsView() {
  const filters = ["pending", "under_review", "approved", "completed", "rejected"];
  const selected = state.redemptionFilter || "pending";
  const rows = state.data.redemptions.filter(r => (r.status || "pending") === selected).map(r => {
    const gift = r.payment_method !== "upi", id = esc(r.id), status = esc(r.status || "pending");
    let action = "";
    if (!["completed", "rejected"].includes(r.status)) {
      if (gift) {
        action = `<form class="issue-code-form" data-request="${id}" data-uid="${esc(r.uid)}" data-inr="${r.gift_value_inr}">
          <div class="field"><label>Google Play Redeem Code</label><input name="gift_card_code" maxlength="100" placeholder="Enter authorized Google Play code" required></div>
          <button class="btn btn-sm">Approve &amp; Send Code</button>
        </form>`;
      } else {
        action = `<div class="field"><label>Transaction UTR / Reference Number</label><input id="utr-${id}" maxlength="100" placeholder="Enter actual bank UTR"></div>
          <button class="btn btn-sm" data-admin="mark-paid" data-id="${id}" data-uid="${esc(r.uid)}" data-inr="${r.gift_value_inr}">Mark Paid</button>`;
      }
      action += `<div class="redemption-admin-actions" style="margin-top:8px">
        <button class="btn btn-sm btn-line" data-admin="redemption-status" data-id="${id}" data-status="under_review">Move to Under Review</button>
        <button class="btn btn-sm btn-danger" data-admin="reject-redemption" data-id="${id}" data-uid="${esc(r.uid)}" data-coins="${r.coin_cost}">Reject &amp; Refund</button>
      </div>`;
    }
    const copy = r.upi_id ? `<button class="btn btn-sm btn-line" data-admin="copy-upi" data-upi="${esc(r.upi_id)}">Copy UPI ID</button>` : "";
    return `<article class="redemption-admin-card">
      <div class="redemption-admin-top"><div><b>${esc(r.email || r.username || "Leaf user")}</b><small>${esc(String(r.uid || "").slice(0, 14))}… · ${date(r.created_at)}</small></div><span class="tag ${r.status === "rejected" ? "rejected" : r.status === "completed" ? "approved" : "pending"}">${status.replaceAll("_", " ")}</span></div>
      <div class="redemption-admin-value"><div><small>${gift ? "Google Play Gift Card" : "UPI payout"}</small><strong>₹${num(r.gift_value_inr)}</strong></div><div><small>Coins held</small><strong>${num(r.coin_cost)}</strong></div></div>
      <div class="redemption-admin-meta"><small>Request ID: ${id}</small>${r.upi_id ? `<small>UPI ID: <b>${esc(r.upi_id)}</b> ${copy}</small>` : ""}${r.fulfillment_reference ? `<small>UTR / Ref: <b>${esc(r.fulfillment_reference)}</b></small>` : ""}${r.admin_note ? `<small>Admin note: ${esc(r.admin_note)}</small>` : ""}${r.refunded_at ? `<small class="refund-label">Coins refunded · ${date(r.refunded_at)}</small>` : ""}</div>
      ${r.gift_card_code ? `<div class="issued-code"><small>Code sent</small><b>${esc(r.gift_card_code)}</b></div>` : ""}
      ${action}
    </article>`;
  }).join("");

  return `<div class="screen-title"><h1>Withdrawal requests</h1><p>Review requests, send Google Play codes, record real UPI UTRs, or reject and refund coins.</p></div>
  <div class="tabs redemption-filter-tabs">${filters.map(f => `<button data-admin="redemption-filter" data-filter="${f}" class="${selected === f ? "active" : ""}">${f.replaceAll("_", " ")}</button>`).join("")}</div>
  <div class="redemption-admin-list">${rows || `<div class="panel"><div class="empty">No ${selected.replaceAll("_", " ")} requests.</div></div>`}</div>`;
}

function usersView() {
  const f = state.filter.toLowerCase();
  const verifiedUsers = state.data.users.filter(u => u.is_verified_creator === true);
  const visibleUsers = state.data.users.filter(u => (!state.verifiedOnly || u.is_verified_creator === true) && `${u.name || ""} ${u.username || ""} ${u.email || ""} ${u.user_id || ""} ${u.referral_code || ""}`.toLowerCase().includes(f));
  const rows = visibleUsers.map(u => {
    const status = u.account_status || "active";
    const handle = "@" + String(u.username || "leaf_user").replace(/^@+/, "");
    return `<tr>
      <td><button type="button" class="btn btn-sm btn-line" data-copy-username="${esc(handle)}">${esc(handle)} ⧉</button> ${u.is_verified_creator ? '<span class="tag approved">✓ Verified Creator</span>' : ""}
        <small style="display:block;color:var(--muted)">${esc(u.name || "")} · ${esc(u.email || "")}</small>
        <small style="display:block;color:var(--muted)">Code: ${esc(u.referral_code || "—")}</small>
      </td>
      <td><b>${num(u.coins || 0)}</b></td>
      <td>${num(u.lifetime_earned || 0)}</td>
      <td><span class="tag ${status === "active" ? "" : "rejected"}">${esc(status)}</span></td>
      <td>${date(u.created_at)}</td>
      <td style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn btn-sm btn-soft" data-admin="view-history" data-user="${esc(u.user_id)}">History</button>
        <button class="btn btn-sm btn-line" data-admin="creator-toggle" data-user="${esc(u.user_id)}" data-enabled="${!u.is_verified_creator}">${u.is_verified_creator ? "Revoke Creator" : "Grant Creator"}</button>
        <button class="btn btn-sm btn-soft" data-admin="adjust" data-user="${esc(u.user_id)}">Adjust coins</button>
        <button class="btn btn-sm btn-line" data-admin="status" data-user="${esc(u.user_id)}" data-status="${esc(status)}">${status === "active" ? "Suspend" : "Reactivate"}</button>
        ${status === "banned" ? "" : `<button class="btn btn-sm btn-danger" data-admin="ban" data-user="${esc(u.user_id)}">Ban</button>`}
      </td>
    </tr>`;
  }).join("");

  return `<div class="screen-title"><h1>User management</h1><p>Manage balances, Verified Creator badges, and account statuses in Firestore.</p></div>
  <section class="panel" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h3 style="margin:0">Verified Creators · ${num(verifiedUsers.length)}</h3></div><button type="button" class="btn ${state.verifiedOnly ? "" : "btn-line"}" data-verified-filter="true">${state.verifiedOnly ? "Show all users" : "Show verified only"}</button></div></section>
  <div class="field"><label>Search users</label><input id="user-search" placeholder="Search name, @username, email or referral code" value="${esc(state.filter)}"></div>
  ${table(["User", "Available coins", "Lifetime earned", "Status", "Joined", "Actions"], rows || '<tr><td colspan="6">No users match your search.</td></tr>')}`;
}

function promoCodesView() {
  const rows = (state.data.promo_codes || []).map(p => `<tr>
    <td><b>${esc(p.id)}</b></td>
    <td>${num(p.reward)} coins</td>
    <td>${num(p.current_uses || 0)} / ${num(p.max_uses || 100)}</td>
    <td><span class="tag ${p.active ? "" : "neutral"}">${p.active ? "Active" : "Inactive"}</span></td>
    <td>
      <button class="btn btn-sm btn-soft" data-admin="promo-toggle" data-id="${esc(p.id)}" data-active="${!p.active}">${p.active ? "Deactivate" : "Activate"}</button>
      <button class="btn btn-sm btn-danger" data-admin="promo-delete" data-id="${esc(p.id)}">Delete</button>
    </td>
  </tr>`).join("");
  return `<div class="screen-title"><h1>Promo codes</h1><p>Create bonus codes and monitor their usage.</p></div>
  <div class="panel" style="margin-bottom:14px"><form id="promo-form"><div class="stats-grid">
    <div class="field"><label>Code</label><input name="code" required maxlength="32" placeholder="LEAF100" style="text-transform:uppercase"></div>
    <div class="field"><label>Coin reward</label><input name="coin_reward" type="number" min="1" value="50" required></div>
    <div class="field"><label>Maximum uses</label><input name="max_uses" type="number" min="1" value="100" required></div>
  </div><button class="btn">Create promo code</button></form></div>
  ${table(["Code", "Reward", "Uses", "Status", "Action"], rows || '<tr><td colspan="5">No promo codes created.</td></tr>')}`;
}

function packagesView() {
  const section = method => {
    const rows = state.data.packages.filter(p => (p.payment_method || "google_play") === method).map(p => `<tr>
      <td>${num(p.coins_required)}</td>
      <td>₹${num(p.value_inr)}</td>
      <td><span class="tag ${p.active !== false ? "" : "neutral"}">${p.active !== false ? "Enabled" : "Disabled"}</span></td>
      <td>${p.inventory_count === null || p.inventory_count === undefined ? "Manual / on-demand" : num(p.inventory_count)}</td>
      <td>${num(p.per_user_limit || 2)}</td>
      <td><button class="btn btn-sm btn-soft" data-admin="package-edit" data-id="${esc(p.id)}">Edit</button></td>
    </tr>`).join("");
    return `<section class="panel payout-package-section"><h2>${method === "upi" ? "UPI Payout Packages" : "Google Play Gift Card Packages"}</h2>${table(["Coins required", "₹ value", "Status", "Inventory", "Per-user limit", "Edit"], rows || '<tr><td colspan="6">No packages.</td></tr>')}</section>`;
  };
  return `<div class="screen-title"><h1>Payout Packages (Gift Cards &amp; UPI)</h1><p>Configure coin costs and INR values.</p></div>${section("google_play")}${section("upi")}`;
}

function rewardsView() {
  const s = state.data.settingsMap || {};
  const daily = Array.isArray(s.checkin_rewards) ? s.checkin_rewards : [10, 15, 20, 25, 30, 40, 100];
  const refReward = s.referral_reward ?? 200;
  return `<div class="screen-title"><h1>Reward configuration</h1><p>Configure check-in, referral, and telegram settings.</p></div>
  <div class="panel"><form id="rewards-form">
    <div class="field"><label>7-day check-in coins (comma-separated)</label><input name="checkin_rewards" value="${esc(daily.join(","))}"></div>
    <div class="field"><label>Referral reward coins</label><input name="referral_reward" type="number" min="0" value="${num(refReward)}"></div>
    <div class="field"><label>Official Telegram channel URL</label><input name="telegram_channel_url" type="url" value="${esc(s.telegram_channel_url || "https://t.me/LeafEarnOfficial")}"></div>
    <button class="btn" style="margin-top:12px">Save reward settings</button>
  </form></div>`;
}

function referralTrackingView() {
  const all = state.data.referrals || [];
  const rows = all.map(r => {
    const days = Math.min(3, Number(r.checkin_days || 0));
    const credited = r.status === "rewarded";
    const isReady = days >= 3 && !credited;
    return `<tr>
      <td><b>${esc(r.referred_username || r.referred_uid || "User")}</b></td>
      <td><b>${esc(r.referrer_uid || "—")}</b></td>
      <td>${dateIST(r.created_at)}</td>
      <td><b>${days}/3</b></td>
      <td>${credited ? '<span class="tag approved">Rewarded</span>' : isReady ? '<span class="tag pending">Ready · 200 coins</span>' : '<span class="tag neutral">In progress</span>'}</td>
      <td>${isReady ? `<button class="btn btn-sm" data-admin="referral-credit" data-id="${esc(r.id)}" data-referrer="${esc(r.referrer_uid)}">Credit 200 Coins</button>` : credited ? "Credited ✓" : "Waiting for 3/3"}</td>
    </tr>`;
  }).join("");
  return `<div class="screen-title"><h1>Referral Tracking</h1><p>Monitor referral signups and credit 200 coins after 3 check-ins.</p></div>
  ${table(["Referred user", "Referrer UID", "Signup date", "Check-ins", "Status", "Action"], rows || '<tr><td colspan="6">No referral signups found.</td></tr>')}`;
}

function announcementsView() {
  return `<div class="screen-title"><h1>Announcements</h1><p>Send an in-app notification to all active users.</p></div>
  <div class="panel"><form id="announce-form">
    <div class="field"><label>Title</label><input name="title" required maxlength="100"></div>
    <div class="field"><label>Message</label><textarea name="body" rows="4" required maxlength="500"></textarea></div>
    <button class="btn">Publish announcement</button>
  </form></div>`;
}

function featureSettingsView() {
  const s = state.data.settingsMap || {};
  return `<div class="screen-title"><h1>Settings</h1><p>Control global app features and Unity Ads configuration.</p></div>
  <section class="panel" style="margin-bottom:14px"><h2>Feature Flags</h2>
    <label style="display:flex;align-items:center;justify-content:space-between;padding:12px 0"><span><b>CPX Research Surveys</b></span><input type="checkbox" data-admin-config="cpx_surveys_enabled" ${state.data.cpx_surveys_enabled ? "checked" : ""}></label>
    <label style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-top:1px solid var(--border)"><span><b>UPI Payouts</b></span><input type="checkbox" data-admin-config="upi_payouts_enabled" ${state.data.upi_payouts_enabled ? "checked" : ""}></label>
  </section>
  <section class="panel"><h2>Unity Ads Configuration</h2><form id="unity-ads-form">
    <div class="field"><label>Unity Game ID (Android)</label><input name="game_id" value="${esc(s.unity_game_id || "800437007")}" required></div>
    <div class="field"><label>Rewarded Placement ID</label><input name="placement_id" value="${esc(s.unity_placement_id || "BP_Rewarded_Android")}" required></div>
    <button class="btn">Save Unity Ads Settings</button>
  </form></section>`;
}

function bugReportsView() {
  const rows = (state.data.bug_reports || []).map(r => `<article class="panel" style="margin-bottom:12px">
    <div style="display:flex;justify-content:space-between;gap:12px"><div><span class="tag ${r.status === "resolved" ? "approved" : "pending"}">${esc(r.status || "open")}</span><h3>${esc(r.subject)}</h3><small>${esc(r.email)} · ${date(r.created_at)}</small></div>
    ${r.status !== "resolved" ? `<button class="btn btn-sm" data-admin="bug-report-resolve" data-id="${esc(r.id)}">Mark Resolved</button>` : ""}</div>
    <p style="margin-top:10px">${esc(r.description)}</p>
  </article>`).join("");
  return `<div class="screen-title"><h1>Bug Reports</h1></div>${rows || '<div class="panel"><div class="empty">No bug reports submitted.</div></div>'}`;
}

function messageReportsView() {
  const rows = (state.data.message_reports || []).map(r => `<article class="panel" style="margin-bottom:12px"><h3>${esc(r.reason || "Report")}</h3><p>${esc(r.details || "")}</p></article>`).join("");
  return `<div class="screen-title"><h1>Chat Safety Reports</h1></div>${rows || '<div class="panel"><div class="empty">No chat safety reports yet.</div></div>'}`;
}

function suggestionsView() {
  const rows = (state.data.suggestions || []).map(s => `<article class="panel" style="margin-bottom:12px"><h3>${esc(s.title)}</h3><small>${esc(s.email)} · ${date(s.created_at)}</small><p>${esc(s.description)}</p></article>`).join("");
  return `<div class="screen-title"><h1>Suggestions</h1></div>${rows || '<div class="panel"><div class="empty">No suggestions submitted yet.</div></div>'}`;
}

function deletionRequestsView() {
  const rows = (state.data.deletion_requests || []).map(r => `<article class="panel" style="margin-bottom:12px"><h3>${esc(r.email || "User")}</h3><p><b>Reason:</b> ${esc(r.reason || "")}</p></article>`).join("");
  return `<div class="screen-title"><h1>Deletion Requests</h1></div>${rows || '<div class="panel"><div class="empty">No account deletion requests.</div></div>'}`;
}

function auditView() {
  const rows = (state.data.audit || []).map(x => `<tr><td>${date(x.created_at)}</td><td>${esc(x.action)}</td><td>${esc(x.target_type)} / ${esc(x.target_id)}</td><td>${esc(x.admin_id)}</td></tr>`).join("");
  return `<div class="screen-title"><h1>Audit Log</h1><p>Administrator actions recorded in Firestore.</p></div>${table(["Date", "Action", "Target", "Admin"], rows || '<tr><td colspan="4">No admin actions recorded yet.</td></tr>')}`;
}

function body() {
  switch (state.tab) {
    case "overview": return overview();
    case "tasks": return tasksView();
    case "redemptions": return redemptionsView();
    case "users": return usersView();
    case "promo": return promoCodesView();
    case "packages": return packagesView();
    case "rewards": return rewardsView();
    case "referrals": return referralTrackingView();
    case "announcements": return announcementsView();
    case "settings": return featureSettingsView();
    case "bug-reports": return bugReportsView();
    case "message-reports": return messageReportsView();
    case "suggestions": return suggestionsView();
    case "deletion-requests": return deletionRequestsView();
    case "audit": return auditView();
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
}

root.addEventListener("click", async e => {
  if (e.target.closest("#admin-menu")) {
    const side = document.querySelector(".admin-side");
    const menu = document.getElementById("admin-menu");
    side?.classList.toggle("drawer-open");
    if (menu) menu.setAttribute("aria-expanded", String(!!side?.classList.contains("drawer-open")));
    return;
  }
  if (e.target.id === "refresh") { await load(); message("Refreshed", true); return; }
  if (e.target.id === "admin-signout") { const fb = await getFb(); await fb.signOutHybrid(); showGate(); return; }

  const copyUser = e.target.closest("[data-copy-username]");
  if (copyUser) {
    try { await navigator.clipboard.writeText(copyUser.dataset.copyUsername || ""); message("Copied " + copyUser.dataset.copyUsername, true); } catch {}
    return;
  }
  const verifiedFilter = e.target.closest("[data-verified-filter]");
  if (verifiedFilter) { state.verifiedOnly = !state.verifiedOnly; render(); return; }

  const tab = e.target.closest("[data-tab]");
  if (tab) {
    state.tab = tab.dataset.tab;
    document.querySelector(".admin-side")?.classList.remove("drawer-open");
    render();
    return;
  }

  const b = e.target.closest("[data-admin]");
  if (!b) return;
  const a = b.dataset.admin;
  const fb = await getFb();

  try {
    if (a === "redemption-filter") { state.redemptionFilter = b.dataset.filter; render(); }
    else if (a === "copy-upi") { await navigator.clipboard.writeText(b.dataset.upi || ""); message("UPI ID copied.", true); }
    else if (a === "redemption-status") {
      await fb.updateDoc(fb.doc(fb.db, "redemptions", b.dataset.id), { status: b.dataset.status });
      await logAudit(fb, "redemption_status", "redemption", b.dataset.id, { status: b.dataset.status });
      message("Status updated.", true); await load();
    }
    else if (a === "mark-paid") {
      const utr = document.getElementById(`utr-${b.dataset.id}`)?.value?.trim() || "";
      if (utr.length < 4) { message("Enter the actual UTR / reference number."); return; }
      await fb.updateDoc(fb.doc(fb.db, "redemptions", b.dataset.id), { status: "completed", fulfillment_reference: utr, completed_at: new Date().toISOString() });
      await logAudit(fb, "redemption_mark_paid", "redemption", b.dataset.id, { utr });
      message("Marked Paid!", true); await load();
    }
    else if (a === "reject-redemption") {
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
    else if (a === "view-history") {
      const uid = b.dataset.user;
      const snap = await fb.getDocs(fb.query(fb.collection(fb.db, "users", uid, "transactions"), fb.orderBy("created_at", "desc"), fb.limit(30)));
      const rows = snap.docs.map(d => {
        const t = d.data();
        return `<tr><td>${dateIST(t.created_at)}</td><td><b>${esc(t.title || "Activity")}</b></td><td style="color:${Number(t.amount) < 0 ? "#b42318" : "#16803d"};font-weight:800">${Number(t.amount) > 0 ? "+" : ""}${num(t.amount)}</td></tr>`;
      }).join("");
      root.insertAdjacentHTML("beforeend", `<div id="user-history-overlay" style="position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.6);display:flex;justify-content:flex-end"><section style="width:min(650px,100%);height:100%;overflow:auto;background:#fff;padding:22px"><div style="display:flex;justify-content:space-between;align-items:center"><h2>User Coin History</h2><button class="btn btn-line btn-sm" data-admin="history-close">Close</button></div>${table(["Time (IST)", "Activity", "Coins"], rows || '<tr><td colspan="3">No transactions found.</td></tr>')}</section></div>`);
    }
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

root.addEventListener("change", async e => {
  if (e.target.matches("[data-admin-config]")) {
    const fb = await getFb();
    const key = e.target.dataset.adminConfig;
    await fb.setDoc(fb.doc(fb.db, "settings", key), { value: e.target.checked }, { merge: true });
    message("Setting updated.", true);
  }
});

root.addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target;
  const fb = await getFb();
  try {
    if (f.matches(".issue-code-form")) {
      const code = String(new FormData(f).get("gift_card_code") || "").trim();
      if (!code) return;
      await fb.updateDoc(fb.doc(fb.db, "redemptions", f.dataset.request), { status: "completed", gift_card_code: code, completed_at: new Date().toISOString() });
      await logAudit(fb, "redemption_issue_code", "redemption", f.dataset.request, { code });
      message("Gift card code sent to user!", true); await load();
    }
    else if (f.id === "promo-form") {
      const d = new FormData(f);
      const code = String(d.get("code") || "").trim().toUpperCase();
      await fb.setDoc(fb.doc(fb.db, "promo_codes", code), { reward: Number(d.get("coin_reward") || 50), max_uses: Number(d.get("max_uses") || 100), current_uses: 0, active: true, created_at: new Date().toISOString() });
      message(`Promo code ${code} created!`, true); await load();
    }
    else if (f.id === "announce-form") {
      const d = new FormData(f);
      await fb.addDoc(fb.collection(fb.db, "announcements"), { title: d.get("title"), body: d.get("body"), created_at: new Date().toISOString() });
      f.reset(); message("Announcement published!", true);
    }
    else if (f.id === "task-form") {
      const d = new FormData(f);
      const id = String(d.get("id") || "").trim();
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
