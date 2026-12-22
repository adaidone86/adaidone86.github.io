/**
 * Collegamento del sito a Firebase (Realtime Database).
 *
 * Finché FIREBASE_CONFIG è null il sito usa i file JSON in dati/ (come prima).
 * Per collegarlo: incolla qui sotto il blocco "firebaseConfig" che la console di Firebase
 * mostra quando registri l'app web (icona </>), ad esempio:
 *
 *   window.FIREBASE_CONFIG = {
 *       apiKey: "...",
 *       authDomain: "sito-adaidone.firebaseapp.com",
 *       databaseURL: "https://sito-adaidone-default-rtdb.europe-west1.firebasedatabase.app",
 *       projectId: "sito-adaidone",
 *       storageBucket: "sito-adaidone.firebasestorage.app",
 *       messagingSenderId: "...",
 *       appId: "..."
 *   };
 *
 * Questi valori non sono segreti (finiscono comunque nel browser):
 * chi può scrivere lo decidono le regole del database (firebase/database.rules.json).
 * Le istruzioni complete sono nel README, sezione "FIREBASE".
 */
window.FIREBASE_CONFIG = {
    apiKey: "AIzaSyBvAK8IhPt7bvoypwmhd1QWzwk8Njown2c",
    authDomain: "sito-personale-f0240.firebaseapp.com",
    databaseURL: "https://sito-personale-f0240-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "sito-personale-f0240",
    storageBucket: "sito-personale-f0240.firebasestorage.app",
    messagingSenderId: "208633913318",
    appId: "1:208633913318:web:37fcbacacd3c0441b60027"
};
