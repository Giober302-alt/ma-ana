// ============================================================================
// CASAS / CLIENTES / PUNTOS DE COBRO
// ============================================================================
import {
  db, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc, collection, query, orderBy
} from '../core/almacen-local.js';
import { registrarAuditoria } from '../core/audit.js';

export function listarClientes() {
  return getDocs(query(collection(db, 'clientesPuntosCobro'), orderBy('nombre'))).then(function (snap) {
    var out = [];
    snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
    return out;
  });
}

export function crearCliente(datos) {
  var registro = Object.assign({ activo: true, creadoEn: new Date().toISOString() }, datos);
  return addDoc(collection(db, 'clientesPuntosCobro'), registro).then(function (ref) {
    registrarAuditoria('crear', 'clientesPuntosCobro', ref.id, 'Punto de cobro creado: ' + datos.nombre, null, registro);
    return Object.assign({ id: ref.id }, registro);
  });
}

export function actualizarCliente(id, cambios) {
  return getDoc(doc(db, 'clientesPuntosCobro', id)).then(function (snap) {
    var antes = snap.exists() ? snap.data() : null;
    return updateDoc(doc(db, 'clientesPuntosCobro', id), cambios).then(function () {
      registrarAuditoria('actualizar', 'clientesPuntosCobro', id, 'Punto de cobro actualizado', antes, cambios);
    });
  });
}

export function desactivarCliente(id) {
  return actualizarCliente(id, { activo: false });
}
