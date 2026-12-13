// ============================================================================
// CONFIGURACION GENERAL DEL PARQUEADERO (documento unico: configuracion/general)
// ============================================================================
import { db, doc, getDoc, setDoc } from '../core/firebase-init.js';
import { registrarAuditoria } from '../core/audit.js';

export var CONFIGURACION_POR_DEFECTO = {
  nombreParqueadero: 'Parqueadero Conjunto El Manana',
  nit: '',
  direccion: '',
  telefono: '',
  logoUrl: '',
  piePagina: 'Gracias por su visita',
  consecutivoInicialRecibo: 1,
  consecutivoActual: 0,
  metodosPago: ['Efectivo', 'Transferencia', 'Tarjeta'],
  qrConsultaBaseUrl: ''
};

export function obtenerConfiguracion() {
  return getDoc(doc(db, 'configuracion', 'general')).then(function (snap) {
    if (!snap.exists()) {
      return Object.assign({}, CONFIGURACION_POR_DEFECTO);
    }
    return Object.assign({}, CONFIGURACION_POR_DEFECTO, snap.data());
  });
}

export function guardarConfiguracion(datos) {
  return getDoc(doc(db, 'configuracion', 'general')).then(function (snap) {
    var antes = snap.exists() ? snap.data() : null;
    return setDoc(doc(db, 'configuracion', 'general'), datos, { merge: true }).then(function () {
      registrarAuditoria('actualizar', 'configuracion', 'general', 'Configuracion general actualizada', antes, datos);
    });
  });
}

// Obtiene y reserva atomicamente el siguiente numero de consecutivo para un
// recibo. Se implementa con una transaccion en data/recibos.js (requiere
// runTransaction), este helper queda solo para lectura informativa.
export function obtenerSiguienteConsecutivoSugerido(configuracionActual) {
  return (configuracionActual.consecutivoActual || 0) + 1;
}
