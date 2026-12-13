// ============================================================================
// ENRUTADOR (SPA por hash, sin librerias externas)
// ============================================================================
// Nota de diseno: en vez de tener una seccion HTML fija por cada pantalla
// (lo que en proyectos anteriores causo pantallas "fantasma" cuando el id
// quedaba registrado en la navegacion pero no en el HTML, o viceversa), aqui
// cada pantalla es un modulo JS que recibe un <main> vacio y construye su
// propio contenido con JavaScript. Asi solo existe UNA fuente de verdad (el
// arreglo PANTALLAS de abajo): si una pantalla esta ahi, existe; si no esta,
// no aparece en el menu ni es accesible por URL.
// ============================================================================
import { estado } from './state.js';

var contenedor = null;
var PANTALLAS = {}; // id -> { titulo, icono, roles: [...], render: fn, destruir: fn }
var pantallaActual = null;
var destructorActual = null;

export function registrarPantalla(id, definicion) {
  PANTALLAS[id] = definicion;
}

export function obtenerPantallasDeMenu() {
  var rol = estado.usuarioPerfil ? estado.usuarioPerfil.rol : null;
  var out = [];
  for (var id in PANTALLAS) {
    if (!PANTALLAS.hasOwnProperty(id)) { continue; }
    var p = PANTALLAS[id];
    if (p.ocultoDeMenu) { continue; }
    if (!rol || (p.roles && p.roles.indexOf(rol) === -1)) { continue; }
    out.push({ id: id, titulo: p.titulo, icono: p.icono });
  }
  return out;
}

export function inicializarRouter(elementoContenedor) {
  contenedor = elementoContenedor;
  window.addEventListener('hashchange', manejarCambioHash);
}

export function navegarA(id, parametros) {
  window.location.hash = '#/' + id + (parametros ? ('?' + new URLSearchParams(parametros).toString()) : '');
}

function obtenerIdDesdeHash() {
  var hash = window.location.hash || '';
  hash = hash.replace(/^#\/?/, '');
  var partes = hash.split('?');
  return { id: partes[0] || null, params: new URLSearchParams(partes[1] || '') };
}

function manejarCambioHash() {
  renderizarPantallaActual();
}

export function renderizarPantallaActual() {
  if (!contenedor) { return; }
  var info = obtenerIdDesdeHash();
  var id = info.id;
  var rol = estado.usuarioPerfil ? estado.usuarioPerfil.rol : null;

  if (!id || !PANTALLAS[id]) {
    id = 'dashboard';
  }
  var definicion = PANTALLAS[id];
  if (!definicion) {
    contenedor.innerHTML = '<div class="alert alert-warning m-4">Pantalla no encontrada.</div>';
    return;
  }
  if (definicion.roles && rol && definicion.roles.indexOf(rol) === -1) {
    contenedor.innerHTML = '<div class="alert alert-danger m-4">No tienes permisos para ver esta seccion.</div>';
    return;
  }

  if (destructorActual) {
    try { destructorActual(); } catch (e) { console.warn('Error destruyendo pantalla anterior:', e); }
    destructorActual = null;
  }

  pantallaActual = id;
  marcarMenuActivo(id);
  contenedor.innerHTML = '';
  var resultado = definicion.render(contenedor, info.params);
  if (typeof resultado === 'function') {
    destructorActual = resultado;
  }
}

function marcarMenuActivo(id) {
  var enlaces = document.querySelectorAll('[data-pantalla]');
  for (var i = 0; i < enlaces.length; i++) {
    var el = enlaces[i];
    if (el.getAttribute('data-pantalla') === id) {
      el.classList.add('active');
    } else {
      el.classList.remove('active');
    }
  }
}

export function obtenerPantallaActual() {
  return pantallaActual;
}
