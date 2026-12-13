// ============================================================================
// RECIBOS (consecutivo unico garantizado con transaccion del almacen local)
// ============================================================================
import { db, doc, getDoc, addDoc, updateDoc, collection, query, orderBy, limit, getDocs, runTransaction } from '../core/almacen-local.js';
import { registrarAuditoria } from '../core/audit.js';

// Genera el siguiente consecutivo de forma atomica y crea el documento del
// recibo en un mismo paso, para que dos cajeros imprimiendo al mismo tiempo
// nunca puedan recibir el mismo numero.
export function generarRecibo(datosRecibo) {
  // datosRecibo: snapshot completo de lo que se debe imprimir (ver
  // js/ui/recibo-print.js), mas { pagoId, placa }
  var refConfig = doc(db, 'configuracion', 'general');
  var refRecibo = doc(collection(db, 'recibos'));

  return runTransaction(db, function (tx) {
    return tx.get(refConfig).then(function (snapConfig) {
      var config = snapConfig.exists() ? snapConfig.data() : {};
      var consecutivoInicial = config.consecutivoInicialRecibo || 1;
      var consecutivoActual = config.consecutivoActual || 0;
      var siguiente = consecutivoActual === 0 ? consecutivoInicial : (consecutivoActual + 1);

      tx.set(refConfig, { consecutivoActual: siguiente }, { merge: true });
      tx.set(refRecibo, Object.assign({}, datosRecibo, {
        consecutivo: siguiente,
        fechaHoraEmision: new Date().toISOString()
      }));
      return { id: refRecibo.id, consecutivo: siguiente };
    });
  }).then(function (resultado) {
    registrarAuditoria('emitir', 'recibos', resultado.id, 'Recibo No. ' + resultado.consecutivo + ' - placa ' + datosRecibo.placa);
    return resultado;
  });
}

export function obtenerUltimosRecibos(cantidad) {
  var q = query(collection(db, 'recibos'), orderBy('fechaHoraEmision', 'desc'), limit(cantidad || 20));
  return getDocs(q).then(function (snap) {
    var out = [];
    snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
    return out;
  });
}
