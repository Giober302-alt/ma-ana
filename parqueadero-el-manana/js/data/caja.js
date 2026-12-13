// ============================================================================
// CAJA: apertura de turno, movimientos, cierre
// ============================================================================
import {
  db, doc, getDoc, getDocs, addDoc, updateDoc, collection, query, where, orderBy, limit
} from '../core/firebase-init.js';
import { registrarAuditoria } from '../core/audit.js';
import { estado } from '../core/state.js';
import { listarPagosPorTurno } from './pagos.js';

export function obtenerTurnoAbierto() {
  var usuario = estado.usuarioAuth ? estado.usuarioAuth.uid : null;
  var q = query(collection(db, 'cajaAperturas'), where('estado', '==', 'abierta'), where('usuarioId', '==', usuario), limit(1));
  return getDocs(q).then(function (snap) {
    var out = null;
    snap.forEach(function (d) { out = Object.assign({ id: d.id }, d.data()); });
    return out;
  });
}

export function abrirTurno(baseInicial) {
  var usuario = estado.usuarioAuth ? estado.usuarioAuth.uid : null;
  var usuarioNombre = estado.usuarioPerfil ? estado.usuarioPerfil.nombre : '';
  var registro = {
    usuarioId: usuario,
    usuarioNombre: usuarioNombre,
    baseInicial: baseInicial,
    estado: 'abierta',
    fechaHoraApertura: new Date().toISOString()
  };
  return addDoc(collection(db, 'cajaAperturas'), registro).then(function (ref) {
    registrarAuditoria('apertura_caja', 'cajaAperturas', ref.id, 'Apertura de turno con base $' + baseInicial);
    var resultado = Object.assign({ id: ref.id }, registro);
    estado.turnoCajaAbierto = resultado;
    return resultado;
  });
}

export function registrarMovimientoCaja(turnoId, tipo, valor, concepto) {
  // tipo: 'ingreso' | 'egreso'
  var usuario = estado.usuarioAuth ? estado.usuarioAuth.uid : null;
  var usuarioNombre = estado.usuarioPerfil ? estado.usuarioPerfil.nombre : '';
  var registro = {
    turnoId: turnoId,
    tipo: tipo,
    valor: valor,
    concepto: concepto,
    usuarioId: usuario,
    usuarioNombre: usuarioNombre,
    fechaHora: new Date().toISOString()
  };
  return addDoc(collection(db, 'cajaMovimientos'), registro).then(function (ref) {
    registrarAuditoria('movimiento_caja', 'cajaMovimientos', ref.id, tipo + ' de $' + valor + ': ' + concepto);
    return Object.assign({ id: ref.id }, registro);
  });
}

export function listarMovimientosPorTurno(turnoId) {
  var q = query(collection(db, 'cajaMovimientos'), where('turnoId', '==', turnoId), orderBy('fechaHora', 'desc'));
  return getDocs(q).then(function (snap) {
    var out = [];
    snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
    return out;
  });
}

// Calcula el valor esperado en caja para un turno: base inicial + pagos en
// efectivo no anulados + ingresos de caja - egresos de caja.
// (Los pagos con transferencia/tarjeta no deben contar como efectivo fisico
// en caja; se muestran aparte en el cruce para que cuadren con el banco.)
export function calcularValorEsperado(turno) {
  return Promise.all([
    listarPagosPorTurno(turno.id),
    listarMovimientosPorTurno(turno.id)
  ]).then(function (resultados) {
    var pagos = resultados[0];
    var movimientos = resultados[1];

    var recaudoEfectivo = 0;
    var recaudoOtrosMedios = 0;
    pagos.forEach(function (p) {
      if (p.anulado) { return; }
      var valor = p.valorAjustado != null ? p.valorAjustado : p.valor;
      if (p.medioPago === 'Efectivo') {
        recaudoEfectivo += valor;
      } else {
        recaudoOtrosMedios += valor;
      }
    });

    var ingresosCaja = 0;
    var egresosCaja = 0;
    movimientos.forEach(function (m) {
      if (m.tipo === 'ingreso') { ingresosCaja += m.valor; }
      else { egresosCaja += m.valor; }
    });

    var valorEsperadoEfectivo = (turno.baseInicial || 0) + recaudoEfectivo + ingresosCaja - egresosCaja;

    return {
      baseInicial: turno.baseInicial || 0,
      recaudoEfectivo: recaudoEfectivo,
      recaudoOtrosMedios: recaudoOtrosMedios,
      ingresosCaja: ingresosCaja,
      egresosCaja: egresosCaja,
      valorEsperadoEfectivo: valorEsperadoEfectivo,
      totalPagos: pagos.length,
      pagos: pagos,
      movimientos: movimientos
    };
  });
}

export function cerrarTurno(turno, valorContado, observaciones, periodo) {
  return calcularValorEsperado(turno).then(function (resumen) {
    var diferencia = valorContado - resumen.valorEsperadoEfectivo;
    var registroCierre = {
      turnoId: turno.id,
      aperturaId: turno.id,
      usuarioId: estado.usuarioAuth ? estado.usuarioAuth.uid : null,
      usuarioNombre: estado.usuarioPerfil ? estado.usuarioPerfil.nombre : '',
      valorEsperado: resumen.valorEsperadoEfectivo,
      valorContado: valorContado,
      diferencia: diferencia,
      observaciones: observaciones || '',
      periodo: periodo || 'turno',
      recaudoEfectivo: resumen.recaudoEfectivo,
      recaudoOtrosMedios: resumen.recaudoOtrosMedios,
      totalPagos: resumen.totalPagos,
      fechaHoraCierre: new Date().toISOString()
    };
    return addDoc(collection(db, 'cajaCierres'), registroCierre).then(function (ref) {
      return updateDoc(doc(db, 'cajaAperturas', turno.id), { estado: 'cerrada' }).then(function () {
        var detalle = 'Cierre de ' + (periodo || 'turno') + '. Esperado $' + resumen.valorEsperadoEfectivo +
          ', contado $' + valorContado + ', diferencia $' + diferencia;
        registrarAuditoria('cierre_caja', 'cajaCierres', ref.id, detalle);
        if (Math.abs(diferencia) > 0) {
          registrarAuditoria('alerta_diferencia_caja', 'cajaCierres', ref.id, 'ALERTA: diferencia de caja de $' + diferencia);
        }
        estado.turnoCajaAbierto = null;
        return Object.assign({ id: ref.id, diferencia: diferencia }, registroCierre);
      });
    });
  });
}

export function listarCierresPorFiltro(filtros) {
  var q = query(collection(db, 'cajaCierres'), orderBy('fechaHoraCierre', 'desc'), limit(filtros && filtros.limite || 500));
  return getDocs(q).then(function (snap) {
    var out = [];
    snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); });
    if (filtros && filtros.desde) { out = out.filter(function (c) { return new Date(c.fechaHoraCierre) >= filtros.desde; }); }
    if (filtros && filtros.hasta) { out = out.filter(function (c) { return new Date(c.fechaHoraCierre) <= filtros.hasta; }); }
    return out;
  });
}
