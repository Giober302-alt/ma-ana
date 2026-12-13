// ============================================================================
// USUARIOS
// ============================================================================
// Nota tecnica importante (documentada tambien en el README): Firebase
// Authentication del lado del cliente NO tiene una forma nativa de "crear un
// usuario sin iniciar sesion como el". Si el administrador usa
// createUserWithEmailAndPassword directamente, Firebase lo desconecta a el y
// lo reemplaza por el usuario nuevo recien creado, lo cual es inaceptable
// para un panel de administracion.
//
// Solucion 100% gratuita y sin servidor (sin Cloud Functions, que ademas
// hoy en dia exigen el plan de pago "Blaze" de Firebase para poder
// desplegarse): se crea una SEGUNDA instancia de la app de Firebase, solo
// para dar de alta usuarios, se usa una sola vez y se cierra esa sesion
// secundaria sin tocar la sesion principal del administrador.
// ============================================================================
import { firebaseConfig } from './../firebase-config.js';
import { initializeApp, getApps, deleteApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signOut as signOutSecundario
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  db,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  collection,
  query,
  orderBy
} from '../core/firebase-init.js';
import { registrarAuditoria } from '../core/audit.js';

export var ROLES_VALIDOS = ['administrador', 'operador', 'consulta'];

export function obtenerPerfilUsuario(uid) {
  return getDoc(doc(db, 'usuarios', uid)).then(function (snap) {
    if (!snap.exists()) { return null; }
    return Object.assign({ id: snap.id }, snap.data());
  });
}

export function listarUsuarios() {
  return getDocs(query(collection(db, 'usuarios'), orderBy('nombre'))).then(function (snap) {
    var out = [];
    snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
    return out;
  });
}

// Crea un usuario nuevo (Auth + perfil en Firestore) sin cerrar la sesion
// del administrador que esta ejecutando la accion.
export function crearUsuario(datos) {
  // datos: { nombre, email, password, rol }
  if (ROLES_VALIDOS.indexOf(datos.rol) === -1) {
    return Promise.reject(new Error('Rol invalido: ' + datos.rol));
  }

  var nombreAppSecundaria = 'app-secundaria-crear-usuario-' + Date.now();
  var appSecundaria = initializeApp(firebaseConfig, nombreAppSecundaria);
  var authSecundario = getAuth(appSecundaria);

  return createUserWithEmailAndPassword(authSecundario, datos.email, datos.password)
    .then(function (credencial) {
      var uid = credencial.user.uid;
      var perfil = {
        nombre: datos.nombre,
        email: datos.email,
        rol: datos.rol,
        activo: true,
        creadoEn: new Date().toISOString()
      };
      return setDoc(doc(db, 'usuarios', uid), perfil).then(function () {
        return signOutSecundario(authSecundario);
      }).then(function () {
        return deleteApp(appSecundaria);
      }).then(function () {
        registrarAuditoria('crear', 'usuarios', uid, 'Usuario creado: ' + datos.email + ' (' + datos.rol + ')', null, perfil);
        return Object.assign({ id: uid }, perfil);
      });
    })
    .catch(function (err) {
      // Limpieza de la app secundaria incluso si algo fallo.
      try { deleteApp(appSecundaria); } catch (e) { /* ignorar */ }
      throw err;
    });
}

export function actualizarUsuario(uid, cambios) {
  return getDoc(doc(db, 'usuarios', uid)).then(function (snap) {
    var antes = snap.exists() ? snap.data() : null;
    return updateDoc(doc(db, 'usuarios', uid), cambios).then(function () {
      registrarAuditoria('actualizar', 'usuarios', uid, 'Usuario actualizado', antes, cambios);
    });
  });
}

export function desactivarUsuario(uid) {
  return actualizarUsuario(uid, { activo: false });
}

export function reactivarUsuario(uid) {
  return actualizarUsuario(uid, { activo: true });
}
