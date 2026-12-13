const admin = require("firebase-admin");
const crypto = require("crypto");

if (!admin.apps.length) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  if (serviceAccount.private_key) {
    serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
  }
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();

module.exports = async (req, res) => {
  try {
    const status = String(req.query.status || "");
    const transId = String(req.query.trans_id || "").trim();
    const userId = String(req.query.user_id || "").trim();
    const amountLocal = Math.round(Number(req.query.amount_local || 0));
    const hash = String(req.query.hash || "").trim();
    const secret = process.env.CPX_APP_SECRET || "";

    if (!transId || !userId) {
      return res.status(200).send("OK");
    }

    if (secret) {
      const expected = crypto
        .createHash("md5")
        .update(`${transId}-${secret}`)
        .digest("hex");
      if (hash !== expected) {
        return res.status(403).send("INVALID_HASH");
      }
    }

    if (status === "1" && amountLocal > 0) {
      const txRef = db
        .collection("users")
        .doc(userId)
        .collection("transactions")
        .doc(`cpx_${transId}`);
      const existing = await txRef.get();
      if (existing.exists) {
        return res.status(200).send("OK");
      }

      const userRef = db.collection("users").doc(userId);
      const userSnap = await userRef.get();
      if (!userSnap.exists) {
        return res.status(200).send("OK");
      }

      const batch = db.batch();
      batch.update(userRef, {
        coins: admin.firestore.FieldValue.increment(amountLocal),
        lifetime_earned: admin.firestore.FieldValue.increment(amountLocal),
        xp: admin.firestore.FieldValue.increment(amountLocal),
      });
      batch.set(txRef, {
        title: "CPX Research Survey Reward",
        activity_type: "survey",
        amount: amountLocal,
        status: "completed",
        reference: transId,
        created_at: new Date().toISOString(),
      });
      batch.set(db.collection("users").doc(userId).collection("notifications").doc(), {
        title: `📊 Survey Reward Credited! (+${amountLocal} Coins)`,
        body: `${amountLocal} Gold Leaf Coins from CPX Research have been added to your wallet.`,
        screen: "wallet-coins",
        is_read: false,
        created_at: new Date().toISOString(),
      });
      await batch.commit();
    }

    return res.status(200).send("OK");
  } catch (err) {
    console.error("CPX Postback Error:", err);
    return res.status(500).send("ERROR");
  }
};
    
