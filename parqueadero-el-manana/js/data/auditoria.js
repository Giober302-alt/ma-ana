// ============================================================================
// LECTURA DEL HISTORIAL DE AUDITORIA (solo administrador, ver firestore.rules)
// ============================================================================
import { db, getDocs, collection, query, orderBy, limit } from '../core/firebase-init.js';

export function listarAuditoria(filtros) {
  filtros = filtros || {};
  var q = query(collection(db, 'auditoria'), orderBy('fechaHoraCliente', 'desc'), limit(filtros.limite || 500));
  return getDocs(q).then(function (snap) {
    var out = [];
    snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
    if (filtros.usuarioId) { out = out.filter(function (a) { return a.usuarioId === filtros.usuarioId; }); }
    if (filtros.accion) { out = out.filter(function (a) { return a.accion === filtros.accion; }); }
    if (filtros.desde) { out = out.filter(function (a) { return new Date(a.fechaHoraCliente) >= filtros.desde; }); }
    if (filtros.hasta) { out = out.filter(function (a) { return new Date(a.fechaHoraCliente) <= filtros.hasta; }); }
    return out;
  });
}
