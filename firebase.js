import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBvv4uzCofBg-PTNQyInTGur3WvbPkQrgI",
  authDomain: "smartschool-27d57.firebaseapp.com",
  projectId: "smartschool-27d57",
  storageBucket: "smartschool-27d57.firebasestorage.app",
  messagingSenderId: "188346782519",
  appId: "1:188346782519:web:c3cc37a3a762b7217380b2"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
