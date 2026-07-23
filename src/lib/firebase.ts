import { initializeApp } from "firebase/app";
import { getFirestore, enableMultiTabIndexedDbPersistence } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAJFDNlz6vgQi7rvONhK0g_K5BP676yH-s",
  authDomain: "eskita-6ce63.firebaseapp.com",
  projectId: "eskita-6ce63",
  storageBucket: "eskita-6ce63.firebasestorage.app",
  messagingSenderId: "439254077256",
  appId: "1:439254077256:web:12d9ee2f650ba28e7aad7d",
  measurementId: "G-0JQ5161D60"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Aktifkan offline persistence untuk multi-tab
enableMultiTabIndexedDbPersistence(db).catch((err) => {
  if (err.code === 'failed-precondition') {
    console.warn("Multiple tabs open, persistence can only be enabled in one tab at a a time.");
  } else if (err.code === 'unimplemented') {
    console.warn("The current browser does not support all of the features required to enable persistence");
  }
});

export { db };
