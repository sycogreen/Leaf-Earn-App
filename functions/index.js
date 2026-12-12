const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const crypto = require("crypto");

admin.initializeApp();
const db = admin.firestore();

const CPX_APP_SECRET = "PASTE_YOUR_CPX_SECURITY_HASH_HERE";

exports.cpxPostback = onRequest({ region: "us-central1" }, async (req, res) => {
  try {
    const status = String(req.query.status || "");
    const transId = String(req.query.trans_id || "").trim();
    const userId = String(req.query.user_id || "").trim();
    const amountLocal = Math.round(Number(req.query.amount_local || 0));
    const hash = String(req.query.hash || "").trim();

    if (!transId || !userId) {
      return res.status(200).send("OK");
    }

    if (CPX_APP_SECRET && CPX_APP_SECRET !== "PASTE_YOUR_CPX_SECURITY_HASH_HERE") {
      const expectedHash = crypto
        .createHash("md5")
        .update(`${transId}-${CPX_APP_SECRET}`)
        .digest("hex");
      if (hash !== expectedHash) {
        return res.status(403).send("INVALID_HASH");
      }
    }

    if (status === "1" && amountLocal > 0) {
      const txRef = db.collection("users").doc(userId).collection("transactions").doc(`cpx_${transId}`);
      const existing = await txRef.get();
      if (existing.exists) {
        return res.status(200).send("OK");
      }

      const userRef = db.collection("users").doc(userId);
      const userSnap = await userRef.get();
      if (!userSnap.exists) {
        await db.collection("cpx_alerts").add({
          severity: "warning",
          title: "Unmatched CPX User ID",
          message: `Received ${amountLocal} coins for unknown user ${userId}`,
          user_id: userId,
          transaction_id: transId,
          resolved: false,
          created_at: new Date().toISOString()
        });
        return res.status(200).send("OK");
      }

      const batch = db.batch();
      batch.update(userRef, {
        coins: admin.firestore.FieldValue.increment(amountLocal),
        lifetime_earned: admin.firestore.FieldValue.increment(amountLocal),
        xp: admin.firestore.FieldValue.increment(amountLocal)
      });
      batch.set(txRef, {
        title: "CPX Research Survey Reward",
        activity_type: "survey",
        amount: amountLocal,
        status: "completed",
        reference: transId,
        created_at: new Date().toISOString()
      });
      batch.set(db.collection("users").doc(userId).collection("notifications").doc(), {
        title: `📊 Survey Reward Credited! (+${amountLocal} Coins)`,
        body: `${amountLocal} Gold Leaf Coins from CPX Research have been added to your wallet.`,
        screen: "wallet-coins",
        is_read: false,
        created_at: new Date().toISOString()
      });
      await batch.commit();
    }

    return res.status(200).send("OK");
  } catch (err) {
    console.error("CPX Postback Error:", err);
    return res.status(500).send("ERROR");
  }
});
      
