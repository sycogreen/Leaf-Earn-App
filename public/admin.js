(() => {
"use strict";
const root = document.getElementById("admin");
const ALLOWED_ADMINS = ["sycogreen1@gmail.com", "deepakdhamu1@gmail.com"];

const state = {
  user: null, data: null, tab: "overview", filter: "", verifiedOnly: false,
  busy: false, redemptionFilter: "pending"
};

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = v => Number(v || 0).toLocaleString("en-IN");
const date = v => v ? new Date(v).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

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
        <div style="font-weight:800;color:#111827;text-align:left">Leaf Earn<small style="display:block;font-size:10px;letter-spacing:1.5px;color:#4B5563">FIREBASE ADMIN CONSOLE</small></div>
      </div>
      <h1 style="font-size:24px;color:#111827;margin:0 0 8px">Admin Verification</h1>
      <p style="color:#4B5563;line-height:1.55;margin:0 0 20px;font-size:13px">${esc(note)}</p>
      <button id="admin-google-btn" type="button" style="width:100%;border:0;border-radius:12px;background:#16A34A;color:white;padding:14px;font:inherit;font-weight:800;cursor:pointer">Continue with Admin Google Account</button>
      <a href="/index.html" style="display:block;margin-top:16px;color:#16A34A;font-size:13px;font-weight:700">Open User App ↗</a>
    </section>
  </main>`;

  document.getElementById("admin-google-btn")?.addEventListener("click", async () => {
    const btn = document.getElementById("admin-google-btn");
    btn.disabled = true; btn.textContent = "Verifying Google Account…";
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

async function load() {
  try {
    const fb = await getFb();
    const [usersSnap, redSnap, promoSnap, taskSnap, refSnap] = await Promise.all([
      fb.getDocs(fb.collection(fb.db, "users")),
      fb.getDocs(fb.collection(fb.db, "redemptions")),
      fb.getDocs(fb.collection(fb.db, "promo_codes")),
      fb.getDocs(fb.collection(fb.db, "tasks")),
      fb.getDocs(fb.collection(fb.db, "referrals"))
    ]);

    const users = usersSnap.docs.map(d => ({ user_id: d.id, ...d.data() }));
    const redemptions = redSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
    const promo_codes = promoSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    const tasks = taskSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    const referrals = refSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    const byStatus = { pending: 0, under_review: 0, approved: 0, processing: 0, completed: 0, rejected: 0 };
    let coinsRedeemed = 0;
    redemptions.forEach(r => {
      const st = r.status || "pending";
      if (byStatus[st] !== undefined) byStatus[st]++;
      if (st === "completed") coinsRedeemed += Number(r.coin_cost || 0);
    });

    state.data = {
      users, redemptions, promo_codes, tasks, referrals,
      stats: {
        total_users: users.length,
        active_users_30d: users.filter(u => (u.account_status || "active") === "active").length,
        coins_redeemed: coinsRedeemed,
        pending_redemptions: byStatus.pending,
        active_tasks: tasks.filter(t => t.active !== false).length,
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

function table(headers, rows) {
  return `<div class="table-wrap"><table class="data-table"><thead><tr>${headers.map(x => `<th>${x}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function overview() {
  const s = state.data.stats;
  const pipeline = ["pending", "under_review", "approved", "processing", "completed", "rejected"];
  return `<div class="screen-title"><h1>Overview</h1><p>Real-time metrics from Leaf Earn Cloud Firestore.</p></div>
  <div class="stats-grid admin-kpi-grid">
    <div class="stat-card"><small>Registered Users</small><strong>${num(s.total_users)}</strong></div>
    <div class="stat-card"><small>Active Accounts</small><strong>${num(s.active_users_30d)}</strong></div>
    <div class="stat-card"><small>Coins Redeemed</small><strong>${num(s.coins_redeemed)}</strong></div>
    <div class="stat-card"><small>Pending Redemptions</small><strong>${num(s.pending_redemptions)}</strong></div>
    <div class="stat-card"><small>Active Tasks</small><strong>${num(s.active_tasks)}</strong></div>
    <div class="stat-card"><small>Qualified Referrals</small><strong>${s.referral_qualified} / ${s.referral_total}</strong></div>
  </div>
  <section class="redemption-summary admin-pipeline"><div class="eyebrow">REDEMPTION PIPELINE</div>
    <div class="pipeline-legend">${pipeline.map(k => `<div><span>${k.replaceAll("_", " ")}</span><b>${num(s.redemption_by_status[k] || 0)}</b></div>`).join("")}</div>
  </section>`;
}

function usersView() {
  const f = state.filter.toLowerCase();
  const list = state.data.users.filter(u =>
    (!state.verifiedOnly || u.is_verified_creator === true) &&
    `${u.name || ""} ${u.username || ""} ${u.email || ""} ${u.referral_code || ""}`.toLowerCase().includes(f)
  );
  const rows = list.map(u => {
    const status = u.account_status || "active";
    return `<tr>
      <td><b>${esc(u.name || "Leaf User")}</b> <small style="display:block;color:var(--muted)">${esc(u.username || "")} · ${esc(u.email || "")}</small>
      ${u.is_verified_creator ? '<span class="tag approved">✓ Verified Creator</span>' : ""}</td>
      <td><b>${num(u.coins || 0)}</b></td>
      <td>${num(u.lifetime_earned || 0)}</td>
      <td><span class="tag ${status === "active" ? "" : "rejected"}">${esc(status)}</span></td>
      <td>${date(u.created_at)}</td>
      <td style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn btn-sm btn-soft" data-admin="adjust" data-user="${esc(u.user_id)}">Adjust Coins</button>
        <button class="btn btn-sm btn-line" data-admin="creator-toggle" data-user="${esc(u.user_id)}" data-enabled="${!u.is_verified_creator}">${u.is_verified_creator ? "Revoke Creator" : "Grant Creator"}</button>
        <button class="btn btn-sm btn-danger" data-admin="status" data-user="${esc(u.user_id)}" data-status="${esc(status)}">${status === "active" ? "Suspend" : "Activate"}</button>
      </td>
    </tr>`;
  }).join("");

  return `<div class="screen-title"><h1>User Management</h1><p>Manage balances, Verified Creator badges, and account status.</p></div>
  <div class="field"><label>Search users</label><input id="user-search" placeholder="Search name, @username, email or referral code" value="${esc(state.filter)}"></div>
  ${table(["User", "Coins", "Lifetime", "Status", "Joined", "Actions"], rows || '<tr><td colspan="6">No users found.</td></tr>')}`;
}

function redemptionsView() {
  const filters = ["pending", "under_review", "approved", "completed", "rejected"];
  const selected = state.redemptionFilter || "pending";
  const rows = state.data.redemptions.filter(r => (r.status || "pending") === selected).map(r => {
    const gift = r.payment_method !== "upi", id = esc(r.id);
    let action = "";
    if (!["completed", "rejected"].includes(r.status)) {
      if (gift) {
        action = `<form class="issue-code-form" data-request="${id}" data-uid="${esc(r.uid)}" data-inr="${r.gift_value_inr}">
          <div class="field"><label>Google Play Redeem Code</label><input name="gift_card_code" placeholder="Enter gift card code" required></div>
          <button class="btn btn-sm">Approve &amp; Send Code</button>
        </form>`;
      } else {
        action = `<div class="field"><label>Bank UTR / Reference</label><input id="utr-${id}" placeholder="Enter UTR number"></div>
          <button class="btn btn-sm" data-admin="mark-paid" data-id="${id}" data-uid="${esc(r.uid)}" data-inr="${r.gift_value_inr}">Mark Paid</button>`;
      }
      action += `<div class="redemption-admin-actions" style="margin-top:8px">
        <button class="btn btn-sm btn-danger" data-admin="reject-redemption" data-id="${id}" data-uid="${esc(r.uid)}" data-coins="${r.coin_cost}">Reject &amp; Refund ${num(r.coin_cost)} Coins</button>
      </div>`;
    }
    return `<article class="redemption-admin-card">
      <div class="redemption-admin-top"><div><b>${esc(r.email || "User")}</b><small>${date(r.created_at)}</small></div><span class="tag">${esc(r.status)}</span></div>
      <div class="redemption-admin-value"><div><small>${gift ? "Google Play Gift Card" : "UPI Payout"}</small><strong>₹${num(r.gift_value_inr)}</strong></div><div><small>Coins Held</small><strong>${num(r.coin_cost)}</strong></div></div>
      ${r.upi_id ? `<div class="redemption-admin-meta"><small>UPI ID: <b>${esc(r.upi_id)}</b></small></div>` : ""}
      ${r.gift_card_code ? `<div class="issued-code"><small>Sent Code</small><b>${esc(r.gift_card_code)}</b></div>` : ""}
      ${r.fulfillment_reference ? `<div class="redemption-admin-meta"><small>UTR: <b>${esc(r.fulfillment_reference)}</b></small></div>` : ""}
      ${action}
    </article>`;
  }).join("");

  return `<div class="screen-title"><h1>Withdrawal Requests</h1><p>Approve payouts or reject and automatically refund coins.</p></div>
  <div class="tabs redemption-filter-tabs">${filters.map(f => `<button data-admin="redemption-filter" data-filter="${f}" class="${selected === f ? "active" : ""}">${f.replaceAll("_", " ")}</button>`).join("")}</div>
  <div class="redemption-admin-list">${rows || `<div class="panel"><div class="empty">No ${selected.replaceAll("_", " ")} requests.</div></div>`}</div>`;
}

function promoView() {
  const rows = state.data.promo_codes.map(p => `<tr>
    <td><b>${esc(p.id)}</b></td>
    <td>+${num(p.reward)} coins</td>
    <td><span class="tag ${p.active ? "" : "neutral"}">${p.active ? "Active" : "Inactive"}</span></td>
    <td>
      <button class="btn btn-sm btn-line" data-admin="promo-toggle" data-id="${esc(p.id)}" data-active="${!p.active}">${p.active ? "Deactivate" : "Activate"}</button>
      <button class="btn btn-sm btn-danger" data-admin="promo-delete" data-id="${esc(p.id)}">Delete</button>
    </td>
  </tr>`).join("");

  return `<div class="screen-title"><h1>Promo Codes</h1><p>Create instant bonus codes for users.</p></div>
  <div class="panel" style="margin-bottom:14px"><form id="promo-form">
    <div class="stats-grid">
      <div class="field"><label>Promo Code</label><input name="code" placeholder="LEAF100" required style="text-transform:uppercase"></div>
      <div class="field"><label>Coin Reward</label><input name="reward" type="number" min="1" value="50" required></div>
    </div>
    <button class="btn">Create Promo Code</button>
  </form></div>
  ${table(["Code", "Reward", "Status", "Action"], rows || '<tr><td colspan="4">No promo codes yet.</td></tr>')}`;
}

function announcementsView() {
  return `<div class="screen-title"><h1>Announcements</h1><p>Publish a global banner notice stored in Firestore.</p></div>
  <div class="panel"><form id="announce-form">
    <div class="field"><label>Title</label><input name="title" required maxlength="100"></div>
    <div class="field"><label>Message</label><textarea name="body" rows="3" required maxlength="500"></textarea></div>
    <button class="btn">Publish Notice</button>
  </form></div>`;
}

function body() {
  switch (state.tab) {
    case "overview": return overview();
    case "users": return usersView();
    case "redemptions": return redemptionsView();
    case "promo": return promoView();
    case "announcements": return announcementsView();
    default: return overview();
  }
}

function render() {
  const tabs = [["overview", "Overview"], ["redemptions", "Redemptions"], ["users", "Users"], ["promo", "Promo Codes"], ["announcements", "Announcements"]];
  const pendingCount = state.data.stats?.pending_redemptions || 0;
  root.innerHTML = `<div class="admin-shell">
    <header class="topbar admin-topbar">
      <div class="brand"><div class="brand-mark brand-mark-full"><img class="brand-full-logo" src="/assets/leaf-earn-brand.webp" alt="Leaf Earn" width="44" height="44"></div><div>Leaf Earn · Admin<small>FIREBASE CONTROL CENTRE</small></div></div>
      <div class="top-actions"><a href="/index.html" class="btn btn-soft btn-sm">User App ↗</a><button class="btn btn-line btn-sm" id="refresh">Refresh</button><button class="btn btn-danger btn-sm" id="admin-signout">Sign Out</button></div>
    </header>
    <nav class="admin-mobile-tabs">${tabs.map(([id, label]) => `<button type="button" data-tab="${id}" class="${state.tab === id ? "active" : ""}"><span>${label}</span>${id === "redemptions" && pendingCount > 0 ? `<b class="admin-nav-count admin-nav-alert"><i></i>${pendingCount}</b>` : ""}</button>`).join("")}</nav>
    <main class="admin-main" style="padding:16px">${body()}</main>
  </div>`;
}

root.addEventListener("click", async e => {
  if (e.target.id === "refresh") { await load(); message("Refreshed", true); return; }
  if (e.target.id === "admin-signout") { const fb = await getFb(); await fb.signOutHybrid(); showGate(); return; }
  const tab = e.target.closest("[data-tab]");
  if (tab) { state.tab = tab.dataset.tab; render(); return; }
  const b = e.target.closest("[data-admin]");
  if (!b) return;
  const a = b.dataset.admin;
  const fb = await getFb();

  try {
    if (a === "redemption-filter") { state.redemptionFilter = b.dataset.filter; render(); }
    else if (a === "adjust") {
      const amt = Number(prompt("Enter coins to add (or negative like -50 to deduct):"));
      if (!amt || Number.isNaN(amt)) return;
      const uid = b.dataset.user;
      await fb.updateDoc(fb.doc(fb.db, "users", uid), {
        coins: fb.increment(amt),
        ...(amt > 0 ? { lifetime_earned: fb.increment(amt) } : {})
      });
      await fb.addDoc(fb.collection(fb.db, "users", uid, "transactions"), {
        title: amt > 0 ? "Admin Bonus Adjustment" : "Admin Balance Adjustment",
        amount: amt, status: "completed", created_at: new Date().toISOString()
      });
      message("Balance updated!", true); await load();
    }
    else if (a === "creator-toggle") {
      const enabled = b.dataset.enabled === "true";
      await fb.updateDoc(fb.doc(fb.db, "users", b.dataset.user), { is_verified_creator: enabled });
      message(enabled ? "Verified Creator granted!" : "Creator badge revoked.", true); await load();
    }
    else if (a === "status") {
      const next = b.dataset.status === "active" ? "suspended" : "active";
      await fb.updateDoc(fb.doc(fb.db, "users", b.dataset.user), { account_status: next });
      message(`Account marked ${next}.`, true); await load();
    }
    else if (a === "mark-paid") {
      const utr = document.getElementById(`utr-${b.dataset.id}`)?.value?.trim() || "";
      if (utr.length < 4) { message("Enter a valid UTR reference."); return; }
      await fb.updateDoc(fb.doc(fb.db, "redemptions", b.dataset.id), {
        status: "completed", fulfillment_reference: utr, completed_at: new Date().toISOString()
      });
      message("Marked Paid!", true); await load();
    }
    else if (a === "reject-redemption") {
      const reason = prompt("Reason for rejection:");
      if (!reason) return;
      const refund = Number(b.dataset.coins || 0);
      const uid = b.dataset.uid;
      await fb.updateDoc(fb.doc(fb.db, "redemptions", b.dataset.id), {
        status: "rejected", admin_note: reason, refunded_at: new Date().toISOString()
      });
      if (refund > 0 && uid) {
        await fb.updateDoc(fb.doc(fb.db, "users", uid), { coins: fb.increment(refund) });
        await fb.addDoc(fb.collection(fb.db, "users", uid, "transactions"), {
          title: `Withdrawal Refunded (${reason})`, amount: refund, status: "completed", created_at: new Date().toISOString()
        });
      }
      message("Rejected & coins refunded!", true); await load();
    }
    else if (a === "promo-toggle") {
      await fb.updateDoc(fb.doc(fb.db, "promo_codes", b.dataset.id), { active: b.dataset.active === "true" });
      message("Promo updated.", true); await load();
    }
    else if (a === "promo-delete") {
      await fb.updateDoc(fb.doc(fb.db, "promo_codes", b.dataset.id), { active: false });
      message("Promo deactivated.", true); await load();
    }
  } catch (err) {
    message(err.message || "Action failed.");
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
      await fb.updateDoc(fb.doc(fb.db, "redemptions", f.dataset.request), {
        status: "completed", gift_card_code: code, completed_at: new Date().toISOString()
      });
      message("Gift card code sent to user!", true); await load();
    }
    else if (f.id === "promo-form") {
      const d = new FormData(f);
      const code = String(d.get("code") || "").trim().toUpperCase();
      const reward = Number(d.get("reward") || 25);
      await fb.setDoc(fb.doc(fb.db, "promo_codes", code), { reward, active: true, created_at: new Date().toISOString() });
      message(`Promo code ${code} created!`, true); await load();
    }
    else if (f.id === "announce-form") {
      const d = new FormData(f);
      await fb.addDoc(fb.collection(fb.db, "announcements"), {
        title: d.get("title"), body: d.get("body"), created_at: new Date().toISOString()
      });
      f.reset(); message("Announcement published!", true);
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
