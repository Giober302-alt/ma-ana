// ============================================================================
// ESTADO EN MEMORIA DE LA APLICACION
// ============================================================================
// Siguiendo la convencion establecida para este tipo de entregables: nunca
// usar localStorage/sessionStorage (bloqueados o poco confiables en algunos
// entornos). Todo el estado de sesion vive en memoria mientras la pestana
// esta abierta; al recargar la pagina, Firebase Auth vuelve a emitir el
// usuario autenticado (persistencia de Firebase, no del navegador vía
// localStorage manual) y este objeto se reconstruye desde Firestore.
// ============================================================================

export var estado = {
  usuarioAuth: null,      // objeto de Firebase Auth (uid, email)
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
