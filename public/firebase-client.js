import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithCredential, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, increment, serverTimestamp, collection, query, where, getDocs, orderBy, limit, addDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDLq4fvWq0wA6Puf03J00FaiXO--DsNWaI",
  authDomain: "leaf-earn-1.firebaseapp.com",
  projectId: "leaf-earn-1",
  storageBucket: "leaf-earn-1.firebasestorage.app",
  messagingSenderId: "117015815121",
  appId: "1:117015815121:web:b566c471a11bbd36a2f6f0"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function signInWithGoogleHybrid() {
  const capAuth = window.Capacitor?.Plugins?.FirebaseAuthentication;
  if (capAuth) {
    let res = null;
    try {
      // Legacy GoogleSignInClient uses R.string.default_web_client_id directly without Credential Manager restrictions
      res = await capAuth.signInWithGoogle({ useCredentialManager: false });
    } catch (e1) {
      const msg1 = String(e1?.message || e1 || "");
      if (/cancel/i.test(msg1) && !/10|16|reauth|developer/i.test(msg1)) throw e1;
      // Fallback to Credential Manager if legacy GoogleSignIn fails
      res = await capAuth.signInWithGoogle({ useCredentialManager: true });
    }
    if (!res?.credential?.idToken) throw new Error("Google sign-in cancelled.");
    const credential = GoogleAuthProvider.credential(res.credential.idToken);
    return await signInWithCredential(auth, credential);
  } else {
    const provider = new GoogleAuthProvider();
    return await signInWithPopup(auth, provider);
  }
}

async function signOutHybrid() {
  const capAuth = window.Capacitor?.Plugins?.FirebaseAuthentication;
  if (capAuth) {
    try { await capAuth.signOut(); } catch (e) {}
  }
  await signOut(auth);
}

window.LeafFirebase = {
  app, auth, db,
  doc, getDoc, setDoc, updateDoc, deleteDoc, increment, serverTimestamp,
  collection, query, where, getDocs, orderBy, limit, addDoc, onSnapshot,
  onAuthStateChanged,
  getRedirectResult,
  signInWithGoogleHybrid,
  signOutHybrid
};
