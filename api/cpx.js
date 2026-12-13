const admin = require("firebase-admin");
const crypto = require("crypto");

function getDb() {
  if (!admin.apps.length) {
    const projectId = (process.env.FIREBASE_PROJECT_ID || "").trim();
    const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || "").trim();
    let privateKey = (process.env.FIREBASE_PRIVATE_KEY || "").trim();

    if (projectId && clientEmail && privateKey) {
      if (
        (privateKey.startsWith('"') && privateKey.endsWith('"')) ||
        (privateKey.startsWith("'") && privateKey.endsWith("'"))
      ) {
        privateKey = privateKey.slice(1, -1);
      }
      privateKey = privateKey.replace(/\\n/g, "\n");

      admin.initializeApp({
        credential: admin.credential.cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
    } else {
      let raw = (process.env.FIREBASE_SERVICE_ACCOUNT || "").trim();
      if (!raw) {
        throw new Error("Missing Firebase credentials");
      }
      if (
        (raw.startsWith("'") && raw.endsWith("'")) ||
        (raw.startsWith('"') && raw.endsWith('"'))
      ) {
        raw = raw.slice(1, -1);
      }
      const serviceAccount = JSON.parse(raw);
      if (serviceAccount.private_key) {
        serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
      }
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
    }
  }
  return admin.firestore();
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "text/plain; charset=utf-8");

  try {
    const status = String(req.query.status || "");
    const transId = String(req.query.trans_id || "").trim();
    const userId = String(req.query.user_id || "").trim();
    const amountLocal = Math.round(Number(req.query.amount_local || 0));
    const hash = String(req.query.hash || "").trim().toLowerCase();
    const secret = (process.env.CPX_APP_SECRET || "").trim();

    if (!transId || !userId || transId === "{trans_id}" || userId === "{user_id}") {
      return res.status(200).send("OK");
    }

    if (secret && hash && hash !== "{secure_hash}") {
      const expected = crypto
        .createHash("md5")
        .update(`${transId}-${secret}`)
        .digest("hex")
        .toLowerCase();
      if (hash !== expected) {
        // Return 200 OK so CPX validation/test calls never fail, without crediting invalid hashes
        return res.status(200).send("OK");
      }
    }

    if (status === "1" && amountLocal > 0) {
      const db = getDb();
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
    return res.status(200).send("OK");
  }
};
      
