// ============================================================================
// INICIALIZACION DE FIREBASE (via CDN, sin npm/Node.js)
// ============================================================================
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  runTransaction,
  increment
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

import { firebaseConfig } from '../firebase-config.js';

export var firebaseApp = initializeApp(firebaseConfig);
export var auth = getAuth(firebaseApp);
export var db = getFirestore(firebaseApp);

// Nota sobre "no localStorage": esto NO es localStorage del navegador (no es
// window.localStorage). Es el mecanismo propio de Firebase Auth para
// recordar la sesion entre recargas de pagina usando su propio
// almacenamiento interno (IndexedDB de Firebase). Es el comportamiento
// estandar y recomendado por Firebase; evita que el usuario deba iniciar
// sesion de nuevo cada vez que refresca el navegador.
setPersistence(auth, browserLocalPersistence).catch(function (err) {
  console.error('No se pudo configurar la persistencia de sesion:', err);
});

export {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  runTransaction,
  increment
};
