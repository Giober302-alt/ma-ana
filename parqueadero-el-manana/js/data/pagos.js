// ============================================================================
// PAGOS
// ============================================================================
import {
  db, doc, getDoc, getDocs, addDoc, updateDoc, collection, query, where, orderBy, limit
} from '../core/almacen-local.js';
import { registrarAuditoria } from '../core/audit.js';
import { estado } from '../core/state.js';

export function registrarPago(datos) {
  // datos: { historialId, placa, valor, medioPago, turnoCajaId, descuento: {valor, motivo} opcional }
  var usuario = estado.usuarioAuth ? estado.usuarioAuth.uid : null;
  var usuarioNombre = estado.usuarioPerfil ? estado.usuarioPerfil.nombre : '';

  var registro = Object.assign({
    anulado: false,
    usuarioId: usuario,
    usuarioNombre: usuarioNombre,
    fechaHora: new Date().toISOString()
  }, datos);

  return addDoc(collection(db, 'pagos'), registro).then(function (ref) {
    registrarAuditoria('registrar_pago', 'pagos', ref.id, 'Pago de $' + datos.valor + ' (' + datos.medioPago + ') - placa ' + datos.placa);
    return Object.assign({ id: ref.id }, registro);
  });
}

// Solo administrador (la interfaz solo se lo muestra a ese rol). Requiere
// motivo obligatorio, ya pedido en la UI con pedirTextoObligatorio().
export function anularPago(pagoId, motivo) {
  return getDoc(doc(db, 'pagos', pagoId)).then(function (snap) {
    var antes = snap.exists() ? snap.data() : null;
    var cambios = { anulado: true, anuladoMotivo: motivo, anuladoPor: estado.usuarioPerfil ? estado.usuarioPerfil.nombre : '', anuladoEn: new Date().toISOString() };
    return updateDoc(doc(db, 'pagos', pagoId), cambios).then(function () {
      registrarAuditoria('anular_pago', 'pagos', pagoId, 'Pago anulado. Motivo: ' + motivo, antes, cambios);
    });
  });
}

export function ajustarPago(pagoId, nuevoValor, motivo) {
  return getDoc(doc(db, 'pagos', pagoId)).then(function (snap) {
    var antes = snap.exists() ? snap.data() : null;
    var cambios = { valorAjustado: nuevoValor, valorOriginal: antes ? antes.valor : null, ajusteMotivo: motivo, ajustadoPor: estado.usuarioPerfil ? estado.usuarioPerfil.nombre : '', ajustadoEn: new Date().toISOString() };
    return updateDoc(doc(db, 'pagos', pagoId), cambios).then(function () {
      registrarAuditoria('ajustar_pago', 'pagos', pagoId, 'Pago ajustado a $' + nuevoValor + '. Motivo: ' + motivo, antes, cambios);
    });
  });
}

export function listarPagosPorTurno(turnoCajaId) {
  var q = query(collection(db, 'pagos'), where('turnoCajaId', '==', turnoCajaId), orderBy('fechaHora', 'desc'));
  return getDocs(q).then(function (snap) {
    var out = [];
    snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
    return out;
  });
}

export function listarPagosPorFiltro(filtros) {
  var condiciones = [];
  if (filtros.medioPago) { condiciones.push(where('medioPago', '==', filtros.medioPago)); }
  var q = query.apply(null, [collection(db, 'pagos')].concat(condiciones).concat([orderBy('fechaHora', 'desc'), limit(filtros.limite || 1000)]));
  return getDocs(q).then(function (snap) {
    var out = [];
    snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
    if (filtros.desde) { out = out.filter(function (p) { return new Date(p.fechaHora) >= filtros.desde; }); }
    if (filtros.hasta) { out = out.filter(function (p) { return new Date(p.fechaHora) <= filtros.hasta; }); }
    return out;
  });
}
