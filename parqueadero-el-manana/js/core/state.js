// ============================================================================
// ESTADO EN MEMORIA DE LA APLICACION
// ============================================================================
// El estado de la sesion vive en memoria mientras la pestana esta abierta.
// Los datos se guardan en el navegador (IndexedDB) a traves de
// js/core/almacen-local.js y este objeto se reconstruye desde alli.
// ============================================================================

export var estado = {
  usuarioAuth: null,      // cuenta local que inicio sesion (uid, email)
  usuarioPerfil: null,    // doc de /usuarios/{uid}: { nombre, rol, activo, ... }
  configuracion: null,    // doc de /configuracion/general
  tarifas: null,          // doc de /tarifas/general
  turnoCajaAbierto: null, // doc de /cajaAperturas/{id} del turno actual, si hay uno abierto
  clientesPuntosCobro: [],
  vehiculosActivosCache: []
};

export function limpiarEstadoSesion() {
  estado.usuarioAuth = null;
  estado.usuarioPerfil = null;
  estado.turnoCajaAbierto = null;
  estado.vehiculosActivosCache = [];
}

export function tieneRol() {
  return estado.usuarioPerfil ? estado.usuarioPerfil.rol : null;
}

export function esAdministrador() {
  return tieneRol() === 'administrador';
}

export function esOperador() {
  return tieneRol() === 'operador';
}

export function esConsulta() {
  return tieneRol() === 'consulta';
}

export function esAdminUOperador() {
  return esAdministrador() || esOperador();
}
