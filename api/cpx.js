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
    const status = String(req.query.status || "").trim();
    const type = String(req.query.type || "").trim().toLowerCase();
    const transId = String(req.query.trans_id || "").trim();
    const userId = String(req.query.user_id || "").trim();
    const amountLocal = Math.round(Number(req.query.amount_local || 0));
    const hash = String(req.query.hash || "").trim().toLowerCase();
    const secret = (process.env.CPX_APP_SECRET || "").trim();

    if (
      !transId ||
      !userId ||
      transId === "{trans_id}" ||
      userId === "{user_id}" ||
      hash === "{secure_hash}"
    ) {
      return res.status(200).send("OK");
    }

    if (secret) {
      const expected = crypto
        .createHash("md5")
        .update(`${transId}-${secret}`)
        .digest("hex")
        .toLowerCase();
      if (!hash || hash !== expected) {
        console.warn("CPX Postback Hash Mismatch:", { transId, userId });
        return res.status(200).send("OK");
      }
    }

    const db = getDb();
    const userRef = db.collection("users").doc(userId);
    const txRef = userRef.collection("transactions").doc(`cpx_${transId}`);
    const isScreenOut = type === "return_out" || type === "screenout";

    if ((status === "1" || isScreenOut) && status !== "2" && amountLocal > 0) {
      const [existing, userSnap] = await Promise.all([txRef.get(), userRef.get()]);
      if (existing.exists || !userSnap.exists) {
        return res.status(200).send("OK");
      }

      const txTitle = isScreenOut
        ? "CPX Survey Screen-out Bonus"
        : "CPX Research Survey Reward";
      const notifTitle = isScreenOut
        ? `📊 Screen-out Bonus Credited! (+${amountLocal} Coins)`
        : `📊 Survey Reward Credited! (+${amountLocal} Coins)`;

      const batch = db.batch();
      batch.update(userRef, {
        coins: admin.firestore.FieldValue.increment(amountLocal),
        lifetime_earned: admin.firestore.FieldValue.increment(amountLocal),
        xp: admin.firestore.FieldValue.increment(amountLocal),
      });
      batch.set(txRef, {
        title: txTitle,
        activity_type: isScreenOut ? "survey_screenout" : "survey",
        amount: amountLocal,
        status: "completed",
        reference: transId,
        created_at: new Date().toISOString(),
      });
      batch.set(userRef.collection("notifications").doc(), {
        title: notifTitle,
        body: `${amountLocal} Gold Leaf Coins from CPX Research have been added to your wallet.`,
        screen: "wallet-coins",
        is_read: false,
        created_at: new Date().toISOString(),
      });
      await batch.commit();
    } else if (status === "2") {
      const revRef = userRef.collection("transactions").doc(`cpx_rev_${transId}`);
      const [existingTx, existingRev, userSnap] = await Promise.all([
        txRef.get(),
        revRef.get(),
        userRef.get(),
      ]);
      if (existingTx.exists && !existingRev.exists && userSnap.exists) {
        const creditedAmt = Math.abs(Number(existingTx.data()?.amount || amountLocal || 0));
        if (creditedAmt > 0) {
          const batch = db.batch();
          batch.update(userRef, {
            coins: admin.firestore.FieldValue.increment(-creditedAmt),
          });
          batch.set(revRef, {
            title: "CPX Survey Reversal",
            activity_type: "survey_reversal",
            amount: -creditedAmt,
            status: "reversed",
            reference: transId,
            created_at: new Date().toISOString(),
          });
          await batch.commit();
        }
      }
    }

    return res.status(200).send("OK");
  } catch (err) {
    console.error("CPX Postback Error:", err);
    return res.status(200).send("OK");
  }
};
                                  
