// ============================================================================
// PLANTILLA DE CONFIGURACION DE FIREBASE
// ============================================================================
// 1. Copia este archivo y renombralo a "firebase-config.js" (en esta misma
//    carpeta "js/"). Ese nombre ya esta en .gitignore, por lo que NO se
//    subira al repositorio con tus claves reales.
// 2. Reemplaza los valores de abajo con los que te entrega la consola de
//    Firebase: Configuracion del proyecto > Tus apps > Config del SDK.
// 3. Guarda el archivo. La app lo carga automaticamente (ver index.html).
//
// Nota: la "apiKey" de un proyecto Firebase para web NO es secreta en el
// sentido tradicional (viaja en el navegador de cualquier visitante), pero
// de todas formas la mantenemos fuera del repositorio como buena practica y
// para poder usar distintos proyectos (pruebas/produccion) sin tocar codigo.
// La seguridad real de los datos la dan las Reglas de Seguridad de Firestore
// (archivo firestore.rules) y Firebase Authentication, no esta clave.
// ============================================================================

export const firebaseConfig = {
  apiKey: "TU_API_KEY",
  authDomain: "TU_PROYECTO.firebaseapp.com",
  projectId: "TU_PROYECTO",
  storageBucket: "TU_PROYECTO.appspot.com",
  messagingSenderId: "TU_SENDER_ID",
  appId: "TU_APP_ID"
};
