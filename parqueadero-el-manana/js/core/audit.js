// ============================================================================
// AUDITORIA
// ============================================================================
// Registra quien hizo que, cuando y sobre que, tal como lo exige el encargo:
// "Guardar auditoria de cada accion: usuario, fecha, hora, tipo de accion y
// detalle." La app solo crea registros de auditoria: no existe ninguna
// pantalla para editarlos o borrarlos, ni siquiera para el administrador.
// ============================================================================
import { db, addDoc, collection, serverTimestamp } from './almacen-local.js';
import { estado } from './state.js';

export function registrarAuditoria(accion, entidad, entidadId, detalle, datosAntes, datosDespues) {
  var usuarioId = estado.usuarioAuth ? estado.usuarioAuth.uid : null;
  var usuarioNombre = estado.usuarioPerfil ? estado.usuarioPerfil.nombre : (estado.usuarioAuth ? estado.usuarioAuth.email : 'desconocido');

  var registro = {
    usuarioId: usuarioId,
    usuarioNombre: usuarioNombre,
    accion: accion,
    entidad: entidad,
    entidadId: entidadId || null,
    detalle: detalle || '',
    datosAntes: datosAntes || null,
    datosDespues: datosDespues || null,
    fechaHora: serverTimestamp(),
    fechaHoraCliente: new Date().toISOString()
  };

  return addDoc(collection(db, 'auditoria'), registro).catch(function (err) {
    // La auditoria nunca debe bloquear la operacion principal del usuario,
    // pero si falla se deja constancia en la consola para que el
    // administrador pueda investigarlo.
    console.error('No se pudo registrar la auditoria (' + accion + ' / ' + entidad + '):', err);
  });
}
