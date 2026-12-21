const admin = require("firebase-admin");

function getDb() {
  // Yahan apna original api/cpx.js wala getDb() code daal dena
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "text/plain; charset=utf-8");

  try {
    // GET ya POST dono support karega
    const params = { ...req.query, ...req.body };

    const userId = String(params.user_id || "").trim();
    const rewardAmount = Math.round(Number(params.reward_amount || 0));
    const payoutInr = Number(params.payout_inr || 0);
    const transactionId = String(params.transaction_id || "").trim();
    const offerId = String(params.offer_id || "").trim();
    const securityHash = String(params.security_hash || "").trim();
    const secret = String(process.env.DREXI_SECURITY_HASH || "").trim();

    // Unreplaced template macros ya empty request ignore karo
    if (
      !transactionId ||
      !userId ||
      transactionId === "{transaction_id}" ||
      userId === "{user_id}" ||
      rewardAmount <= 0
    ) {
      return res.status(200).send("OK");
    }

    // Security Hash verification (agar Vercel env mein DREXI_SECURITY_HASH set hai)
    if (secret && securityHash !== secret) {
      console.warn("Drexi Postback Hash Mismatch:", { transactionId, userId });
      return res.status(200).send("OK");
    }

    const db = getDb();
    const userRef = db.collection("users").doc(userId);
    const txRef = userRef.collection("transactions").doc(`drexi_${transactionId}`);

    const [existing, userSnap] = await Promise.all([txRef.get(), userRef.get()]);
    if (existing.exists || !userSnap.exists) {
      return res.status(200).send("OK");
    }

    const batch = db.batch();
    batch.update(userRef, {
      coins: admin.firestore.FieldValue.increment(rewardAmount),
      lifetime_earned: admin.firestore.FieldValue.increment(rewardAmount),
      xp: admin.firestore.FieldValue.increment(rewardAmount),
    });
    batch.set(txRef, {
      title: "Drexi 10 Offerwall Reward",
      activity_type: "offerwall",
      amount: rewardAmount,
      payout_inr: payoutInr,
      offer_id: offerId,
      status: "completed",
      reference: transactionId,
      created_at: new Date().toISOString(),
    });
    batch.set(userRef.collection("notifications").doc(), {
      title: `🎯 Offerwall Reward Credited! (+${rewardAmount} Coins)`,
      body: `${rewardAmount} Gold Leaf Coins from Drexi 10 Offerwall have been added to your wallet.`,
      screen: "wallet-coins",
      is_read: false,
      created_at: new Date().toISOString(),
    });

    await batch.commit();
    return res.status(200).send("OK");
  } catch (err) {
    console.error("Drexi Postback Error:", err);
    return res.status(200).send("OK");
  }
};
