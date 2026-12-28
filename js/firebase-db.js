import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAtvmZl2xf-ZbyhLeSbX9gneATY4_c_OXI",
  authDomain: "mlbets-2252f.firebaseapp.com",
  projectId: "mlbets-2252f",
  storageBucket: "mlbets-2252f.firebasestorage.app",
  messagingSenderId: "367773303529",
  appId: "1:367773303529:web:bef1ef4abc2b72f0716678"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

console.log("🔥 Firebase initialized");

window.FirebaseDB = {
  db,
  
  async getPredictions() {
    try {
      const docRef = doc(db, "ml_dataset", "predictions");
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return docSnap.data().list || [];
      }
      return [];
    } catch (err) {
      console.warn("🔥 Firebase getPredictions failed:", err);
      return null;
    }
  },
  
  async savePredictions(preds) {
    try {
      // Prevent unbounded growth (keep last 1500 in cloud)
      let saveList = preds;
      if (saveList.length > 1500) saveList = saveList.slice(-1500);
      
      const docRef = doc(db, "ml_dataset", "predictions");
      await setDoc(docRef, { list: saveList }, { merge: true });
      return true;
    } catch (err) {
      console.warn("🔥 Firebase savePredictions failed:", err);
      return false;
    }
  },
  
  async getWeights() {
    try {
      const docRef = doc(db, "ml_weights", "current");
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return docSnap.data().weights || null;
      }
      return null;
    } catch (err) {
      console.warn("🔥 Firebase getWeights failed:", err);
      return null;
    }
  },
  
  async saveWeights(weights) {
    try {
      const docRef = doc(db, "ml_weights", "current");
      await setDoc(docRef, { weights: weights, lastUpdated: new Date().toISOString() }, { merge: true });
      return true;
    } catch (err) {
      console.warn("🔥 Firebase saveWeights failed:", err);
      return false;
    }
  }
};
