// Import the functions you need from the SDKs you need
const VITE_FIREBASE_API_KEY = import.meta.env.VITE_FIREBASE_API_KEY;
const VITE_FIREBASE_AUTH_DOMAIN = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
const VITE_FIREBASE_PROJECT_ID = import.meta.env.VITE_FIREBASE_PROJECT_ID;
const VITE_FIREBASE_STORAGE_BUCKET = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
const VITE_FIREBASE_MESSAGING_SENDER_ID = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID;
const VITE_FIREBASE_APP_ID = import.meta.env.VITE_FIREBASE_APP_ID;
const VITE_FIREBASE_MEASUREMENT_ID = import.meta.env.VITE_FIREBASE_MEASUREMENT_ID;
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: VITE_FIREBASE_API_KEY,
  authDomain: VITE_FIREBASE_AUTH_DOMAIN,
  projectId: VITE_FIREBASE_PROJECT_ID,
  storageBucket: VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: VITE_FIREBASE_APP_ID,
  measurementId: VITE_FIREBASE_MEASUREMENT_ID
};

// Quick runtime validation to provide a clearer error when env vars are missing or empty
const requiredKeys = [
  ['VITE_FIREBASE_API_KEY', VITE_FIREBASE_API_KEY],
  ['VITE_FIREBASE_AUTH_DOMAIN', VITE_FIREBASE_AUTH_DOMAIN],
  ['VITE_FIREBASE_PROJECT_ID', VITE_FIREBASE_PROJECT_ID],
  ['VITE_FIREBASE_APP_ID', VITE_FIREBASE_APP_ID],
];
const missing = requiredKeys.filter(([, val]) => !val || String(val).trim() === '').map(([k]) => k);
if (missing.length > 0) {
  throw new Error(`Missing Firebase environment variables: ${missing.join(', ')}.\n
Create a file named .env.local in the project root with the following entries (do NOT commit it):\n
VITE_FIREBASE_API_KEY=your_api_key_here\n+VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com\n+VITE_FIREBASE_PROJECT_ID=your_project_id\n+VITE_FIREBASE_APP_ID=your_app_id\n\nAfter adding the values, restart the dev server.`);
}

// Initialize Firebase
export const firebaseapp = initializeApp(firebaseConfig);
// Initialize analytics only if running in a browser and measurementId is present
let analyticsInstance = null;
try {
  // use the initialized firebase app instance
  analyticsInstance = getAnalytics(firebaseapp);
} catch (e) {
  // analytics initialization can fail in non-browser environments or if measurementId is missing
  // safe to ignore here; components using analytics should guard accordingly
  // console.debug('Firebase analytics not initialized:', e?.message || e);
}
export const analytics = analyticsInstance;