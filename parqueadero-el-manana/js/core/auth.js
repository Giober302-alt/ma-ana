// ============================================================================
// AUTENTICACION Y CARGA DE SESION
// ============================================================================
import { auth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from './firebase-init.js';
import { estado, limpiarEstadoSesion } from './state.js';
import { obtenerPerfilUsuario } from '../data/usuarios.js';
import { obtenerConfiguracion } from '../data/configuracion.js';
import { obtenerTarifas } from '../data/tarifas.js';
import { listarClientes } from '../data/clientes.js';
import { registrarAuditoria } from './audit.js';

var callbacksCambioSesion = [];

export function alCambiarSesion(cb) {
  callbacksCambioSesion.push(cb);
}

export function iniciarSesion(email, password) {
  return signInWithEmailAndPassword(auth, email, password).then(function (credencial) {
    registrarAuditoria('inicio_sesion', 'usuarios', credencial.user.uid, 'Inicio de sesion: ' + email);
    return credencial;
  });
}

export function cerrarSesion() {
  var uid = estado.usuarioAuth ? estado.usuarioAuth.uid : null;
  return registrarAuditoria('cierre_sesion', 'usuarios', uid, 'Cierre de sesion').then(function () {
    return signOut(auth);
  }).then(function () {
    limpiarEstadoSesion();
  });
}

// Escucha los cambios de sesion de Firebase y recarga perfil/config/tarifas
// cada vez. Devuelve una funcion para des-suscribirse si se necesitara.
export function observarSesion() {
  return onAuthStateChanged(auth, function (usuarioAuth) {
    if (!usuarioAuth) {
      limpiarEstadoSesion();
      notificar(null);
      return;
    }
    estado.usuarioAuth = usuarioAuth;
    Promise.all([
      obtenerPerfilUsuario(usuarioAuth.uid),
      obtenerConfiguracion(),
      obtenerTarifas(),
      listarClientes().catch(function () { return []; })
    ]).then(function (resultados) {
      estado.usuarioPerfil = resultados[0];
      estado.configuracion = resultados[1];
      estado.tarifas = resultados[2];
      estado.clientesPuntosCobro = resultados[3];

      if (!estado.usuarioPerfil || estado.usuarioPerfil.activo === false) {
        // Usuario autenticado en Firebase Auth pero sin perfil activo en
        // Firestore (recien creado sin terminar de configurar, o
        // desactivado por un administrador): no se le permite continuar.
        notificar({ error: 'sin_perfil_o_inactivo' });
        return;
      }
      notificar(usuarioAuth);
    }).catch(function (err) {
      console.error('Error cargando datos de sesion:', err);
      notificar({ error: 'error_carga', detalle: err });
    });
  });
}

function notificar(valor) {
  callbacksCambioSesion.forEach(function (cb) {
    try { cb(valor); } catch (e) { console.error('Error en callback de sesion:', e); }
  });
}
