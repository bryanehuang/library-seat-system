// Connects this website to our Firebase project.
// Every other file gets Firebase from here, so the Firebase version is written in one place only.
//
// Note: the apiKey below is not a password. It only tells Firebase which project to use,
// and it is meant to be public. The data is protected by the Firestore security rules
// (see firestore.rules).

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBqLp-7OsD8gZsEq4P1SJ1NsTm_FCfsUHE",
  authDomain: "library-seat-system-da460.firebaseapp.com",
  projectId: "library-seat-system-da460",
  storageBucket: "library-seat-system-da460.firebasestorage.app",
  messagingSenderId: "961644559057",
  appId: "1:961644559057:web:049e07196540f69be3a3f0"
};

const app = initializeApp(firebaseConfig);

// Firebase Authentication: accounts, passwords, logging in and out
export const auth = getAuth(app);

// Cloud Firestore: the online database
export const db = getFirestore(app);

// The Firebase functions our pages use
export {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

export {
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  serverTimestamp,
  collection,
  query,
  where,
  onSnapshot,
  runTransaction
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
