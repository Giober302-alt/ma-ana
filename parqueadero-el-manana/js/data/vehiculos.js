// ============================================================================
// INGRESOS, SALIDAS Y VEHICULOS ACTIVOS
// ============================================================================
import {
  db, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where,
  orderBy, limit, onSnapshot, runTransaction
} from '../core/firebase-init.js';
import { registrarAuditoria } from '../core/audit.js';
import { normalizarPlaca } from '../core/utils.js';
import { calcularLiquidacion } from '../core/tarifas-engine.js';
import { estado } from '../core/state.js';

// Suscripcion en tiempo real a los vehiculos activos (para el tablero y la
// lista de "vehiculos dentro del parqueadero").
export function suscribirVehiculosActivos(callback) {
  var q = query(collection(db, 'vehiculosActivos'), orderBy('fechaHoraIngreso', 'desc'));
  return onSnapshot(q, function (snap) {
    var out = [];
    snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
    estado.vehiculosActivosCache = out;
    callback(out);
  }, function (err) {
    console.error('Error escuchando vehiculos activos:', err);
  });
}

export function buscarVehiculoActivoPorPlaca(placa) {
  var id = normalizarPlaca(placa);
  return getDoc(doc(db, 'vehiculosActivos', id)).then(function (snap) {
    return snap.exists() ? Object.assign({ id: snap.id }, snap.data()) : null;
  });
}

// Registra el ingreso de un vehiculo. Usa una transaccion para impedir, de
// forma segura ante condiciones de carrera, que la misma placa quede
// registrada dos veces como activa al mismo tiempo.
export function registrarIngreso(datos) {
  // datos: { placa, tipoVehiculo, espacio, clienteId, observaciones }
  var placaId = normalizarPlaca(datos.placa);
  var ahora = new Date();
  var usuario = estado.usuarioAuth ? estado.usuarioAuth.uid : null;
  var usuarioNombre = estado.usuarioPerfil ? estado.usuarioPerfil.nombre : '';

  var refActivo = doc(db, 'vehiculosActivos', placaId);
  var refHistorial = doc(collection(db, 'historialIngresosSalidas'));

  return runTransaction(db, function (tx) {
    return tx.get(refActivo).then(function (snapActivo) {
      if (snapActivo.exists()) {
        throw new Error('PLACA_YA_ACTIVA');
      }
      var registroComun = {
        placa: placaId,
        placaOriginal: datos.placa,
        tipoVehiculo: datos.tipoVehiculo,
        espacio: datos.espacio || '',
        clienteId: datos.clienteId || null,
        observacionesIngreso: datos.observaciones || '',
        usuarioIngresoId: usuario,
        usuarioIngresoNombre: usuarioNombre,
        fechaHoraIngreso: ahora.toISOString()
      };

      tx.set(refActivo, Object.assign({ historialId: refHistorial.id }, registroComun));
      tx.set(refHistorial, Object.assign({ estado: 'activo' }, registroComun));
      return { id: refHistorial.id, placaId: placaId };
    });
  }).then(function (resultado) {
    registrarAuditoria('ingreso', 'historialIngresosSalidas', resultado.id, 'Ingreso registrado: placa ' + placaId);
    return resultado;
  }).catch(function (err) {
    if (err && err.message === 'PLACA_YA_ACTIVA') {
      var errorAmigable = new Error('Ya existe un vehiculo activo con la placa ' + placaId + '. Registre primero su salida.');
      errorAmigable.codigo = 'PLACA_YA_ACTIVA';
      throw errorAmigable;
    }
    throw err;
  });
}

// Calcula (sin guardar) la liquidacion que tendria un vehiculo si saliera
// justo ahora, para mostrarla al operador antes de confirmar.
export function previsualizarLiquidacion(vehiculoActivo, tarifas, fechaSalida) {
  var fechaIngreso = new Date(vehiculoActivo.fechaHoraIngreso);
  var salida = fechaSalida || new Date();
  return calcularLiquidacion(fechaIngreso, salida, vehiculoActivo.tipoVehiculo, tarifas);
}

// Confirma la salida: cierra el historial, borra el vehiculo de activos y
// devuelve los datos para generar el pago y el recibo (eso lo hace
// data/pagos.js y data/recibos.js para mantener responsabilidades separadas).
export function confirmarSalida(vehiculoActivo, liquidacion, fechaSalida) {
  var usuario = estado.usuarioAuth ? estado.usuarioAuth.uid : null;
  var usuarioNombre = estado.usuarioPerfil ? estado.usuarioPerfil.nombre : '';
  var refActivo = doc(db, 'vehiculosActivos', vehiculoActivo.id);
  var refHistorial = doc(db, 'historialIngresosSalidas', vehiculoActivo.historialId);

  var datosCierre = {
    estado: 'cerrado',
    fechaHoraSalida: fechaSalida.toISOString(),
    usuarioSalidaId: usuario,
    usuarioSalidaNombre: usuarioNombre,
    liquidacion: liquidacion
  };

  return updateDoc(refHistorial, datosCierre).then(function () {
    return deleteDoc(refActivo);
  }).then(function () {
    registrarAuditoria('salida', 'historialIngresosSalidas', vehiculoActivo.historialId,
      'Salida registrada: placa ' + vehiculoActivo.placa + ' - total $' + liquidacion.valorTotal);
  });
}

// Correccion de un registro de ingreso/salida: solo administrador (forzado
// tambien por firestore.rules), siempre con auditoria y motivo obligatorio.
export function corregirRegistroHistorial(historialId, cambios, motivo) {
  return getDoc(doc(db, 'historialIngresosSalidas', historialId)).then(function (snap) {
    var antes = snap.exists() ? snap.data() : null;
    return updateDoc(doc(db, 'historialIngresosSalidas', historialId), Object.assign({ corregido: true }, cambios)).then(function () {
      registrarAuditoria('correccion', 'historialIngresosSalidas', historialId, 'Correccion: ' + motivo, antes, cambios);
    });
  });
}

export function listarHistorialPorFiltro(filtros) {
  // filtros: { desde: Date, hasta: Date, placa, clienteId, usuarioId, tipoVehiculo }
  var condiciones = [];
  if (filtros.placa) {
    condiciones.push(where('placa', '==', normalizarPlaca(filtros.placa)));
  }
  if (filtros.clienteId) {
    condiciones.push(where('clienteId', '==', filtros.clienteId));
  }
  if (filtros.tipoVehiculo) {
    condiciones.push(where('tipoVehiculo', '==', filtros.tipoVehiculo));
  }
  var q = query.apply(null, [collection(db, 'historialIngresosSalidas')].concat(condiciones).concat([orderBy('fechaHoraIngreso', 'desc'), limit(filtros.limite || 500)]));
  return getDocs(q).then(function (snap) {
    var out = [];
    snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
    if (filtros.desde) {
      out = out.filter(function (r) { return new Date(r.fechaHoraIngreso) >= filtros.desde; });
    }
    if (filtros.hasta) {
      out = out.filter(function (r) { return new Date(r.fechaHoraIngreso) <= filtros.hasta; });
    }
    return out;
  });
}
