// ============================================================================
// TARIFAS (documento unico: tarifas/general)
// ============================================================================
import { db, doc, getDoc, setDoc } from '../core/almacen-local.js';
import { registrarAuditoria } from '../core/audit.js';
import { TARIFAS_POR_DEFECTO } from '../core/tarifas-engine.js';

export function obtenerTarifas() {
  return getDoc(doc(db, 'tarifas', 'general')).then(function (snap) {
    if (!snap.exists()) {
      return Object.assign({}, TARIFAS_POR_DEFECTO);
    }
    return Object.assign({}, TARIFAS_POR_DEFECTO, snap.data());
  });
}

export function guardarTarifas(datos) {
  return getDoc(doc(db, 'tarifas', 'general')).then(function (snap) {
    var antes = snap.exists() ? snap.data() : null;
    return setDoc(doc(db, 'tarifas', 'general'), datos, { merge: true }).then(function () {
      registrarAuditoria('actualizar', 'tarifas', 'general', 'Tarifas actualizadas (revisar reglaCruceNocturno)', antes, datos);
    });
  });
}
