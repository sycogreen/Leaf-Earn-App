import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithCredential, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, increment, serverTimestamp, collection, query, where, getDocs, orderBy, limit, addDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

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

// Native Capacitor + Web Hybrid Google Sign-In
async function signInWithGoogleHybrid() {
  const capAuth = window.Capacitor?.Plugins?.FirebaseAuthentication;
  if (capAuth) {
    const res = await capAuth.signInWithGoogle();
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
  doc, getDoc, setDoc, updateDoc, increment, serverTimestamp,
  collection, query, where, getDocs, orderBy, limit, addDoc,
  onAuthStateChanged,
  signInWithGoogleHybrid,
  signOutHybrid
};
    
