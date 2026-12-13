// ============================================================================
// USUARIOS
// ============================================================================
// Las cuentas (correo + contrasena) se guardan en el almacen local del
// navegador (ver js/core/almacen-local.js), con la contrasena protegida con
// PBKDF2. Crear un usuario NO cierra la sesion del administrador.
// ============================================================================
import {
  db,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  collection,
  query,
  orderBy,
  crearCuentaLocal,
  cambiarContrasenaLocal
} from '../core/almacen-local.js';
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

// Crea un usuario nuevo (cuenta local + perfil) sin cerrar la sesion del
// administrador que esta ejecutando la accion. Con opciones.primerAdmin se
// usa para crear el primer administrador desde la pantalla de inicio.
export function crearUsuario(datos, opciones) {
  // datos: { nombre, email, password, rol }
  if (ROLES_VALIDOS.indexOf(datos.rol) === -1) {
    return Promise.reject(new Error('Rol invalido: ' + datos.rol));
  }
  var email = String(datos.email || '').trim().toLowerCase();
  return crearCuentaLocal(email, datos.password).then(function (uid) {
    var perfil = {
      nombre: datos.nombre,
      email: email,
      rol: datos.rol,
      activo: true,
      creadoEn: new Date().toISOString()
    };
    return setDoc(doc(db, 'usuarios', uid), perfil).then(function () {
      var detalle = (opciones && opciones.primerAdmin ? 'Primer administrador creado: ' : 'Usuario creado: ') + email + ' (' + datos.rol + ')';
      registrarAuditoria('crear', 'usuarios', uid, detalle, null, perfil);
      return Object.assign({ id: uid }, perfil);
    });
  });
}

// Solo administrador: asigna una contrasena nueva a un usuario (por ejemplo,
// si la olvido). Queda en la auditoria, sin guardar la contrasena.
export function restablecerContrasena(uid, nuevaPassword) {
  return getDoc(doc(db, 'usuarios', uid)).then(function (snap) {
    if (!snap.exists()) { throw new Error('Usuario no encontrado'); }
    var email = snap.data().email;
    return cambiarContrasenaLocal(email, nuevaPassword).then(function () {
      registrarAuditoria('restablecer_contrasena', 'usuarios', uid, 'Contrasena restablecida para ' + email);
    });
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
