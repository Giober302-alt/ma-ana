// ============================================================================
// PUNTO DE ENTRADA DE LA APLICACION
// ============================================================================
import { estado } from './core/state.js';
import { iniciarSesion, cerrarSesion, observarSesion, alCambiarSesion } from './core/auth.js';
import { registrarPantalla, inicializarRouter, renderizarPantallaActual, obtenerPantallasDeMenu, navegarA } from './core/router.js';
import { alertaError } from './core/utils.js';
import { obtenerConfiguracion } from './data/configuracion.js';
import { crearUsuario } from './data/usuarios.js';
import { hayCuentas } from './core/almacen-local.js';

import { render as renderDashboard } from './ui/dashboard.js';
import { render as renderIngreso } from './ui/ingreso.js';
import { render as renderSalida } from './ui/salida.js';
import { render as renderCaja } from './ui/caja-ui.js';
import { render as renderInformes } from './ui/informes.js';
import { render as renderConfiguracion } from './ui/configuracion-ui.js';
import { render as renderUsuarios } from './ui/usuarios-ui.js';
import { render as renderClientes } from './ui/clientes-ui.js';
import { render as renderRecibos } from './ui/recibos-ui.js';
import { render as renderAuditoria } from './ui/auditoria-ui.js';

// ----------------------------------------------------------------------------
// Registro de pantallas (unica fuente de verdad para el menu y las rutas)
// ----------------------------------------------------------------------------
registrarPantalla('dashboard', {
  titulo: 'Inicio',
  icono: 'fa-solid fa-house',
  roles: ['administrador', 'operador', 'consulta'],
  render: renderDashboard
});
registrarPantalla('ingreso', {
  titulo: 'Registrar ingreso',
  icono: 'fa-solid fa-square-plus',
  roles: ['administrador', 'operador'],
  render: renderIngreso
});
registrarPantalla('salida', {
  titulo: 'Registrar salida',
  icono: 'fa-solid fa-square-minus',
  roles: ['administrador', 'operador'],
  render: renderSalida
});
registrarPantalla('caja', {
  titulo: 'Caja',
  icono: 'fa-solid fa-cash-register',
  roles: ['administrador', 'operador'],
  render: renderCaja
});
registrarPantalla('informes', {
  titulo: 'Informes',
  icono: 'fa-solid fa-chart-column',
  roles: ['administrador', 'operador', 'consulta'],
  render: renderInformes
});
registrarPantalla('recibos', {
  titulo: 'Recibos emitidos',
  icono: 'fa-solid fa-receipt',
  roles: ['administrador', 'operador', 'consulta'],
  render: renderRecibos
});
registrarPantalla('clientes', {
  titulo: 'Casas / Clientes',
  icono: 'fa-solid fa-building-user',
  roles: ['administrador', 'operador'],
  render: renderClientes
});
registrarPantalla('configuracion', {
  titulo: 'Configuracion',
  icono: 'fa-solid fa-gears',
  roles: ['administrador'],
  render: renderConfiguracion
});
registrarPantalla('usuarios', {
  titulo: 'Usuarios',
  icono: 'fa-solid fa-users-gear',
  roles: ['administrador'],
  render: renderUsuarios
});
registrarPantalla('auditoria', {
  titulo: 'Auditoria',
  icono: 'fa-solid fa-clipboard-list',
  roles: ['administrador'],
  render: renderAuditoria
});

// ----------------------------------------------------------------------------
// Elementos del DOM
// ----------------------------------------------------------------------------
var pantallaLogin = document.getElementById('pantalla-login');
var appPrincipal = document.getElementById('app-principal');
var formLogin = document.getElementById('form-login');
var loginError = document.getElementById('login-error');
var btnLogin = document.getElementById('btn-login');
var btnCerrarSesion = document.getElementById('btn-cerrar-sesion');
var btnToggleMenu = document.getElementById('btn-toggle-menu');
var menuLateral = document.getElementById('menu-lateral');
var listaMenu = document.getElementById('lista-menu');
var navbarUsuario = document.getElementById('navbar-usuario');
var navbarRol = document.getElementById('navbar-rol');
var navbarNombreParqueadero = document.getElementById('navbar-nombre-parqueadero');
var loginNombreParqueadero = document.getElementById('login-nombre-parqueadero');
var contenedorPrincipal = document.getElementById('contenido-principal');

var NOMBRES_ROL = { administrador: 'Administrador', operador: 'Operador', consulta: 'Consulta' };

// Cargar el nombre del parqueadero en la pantalla de login, incluso antes de
// iniciar sesion, para que el operador sepa que esta en el sistema correcto.
obtenerConfiguracion().then(function (config) {
  if (config && config.nombreParqueadero) {
    loginNombreParqueadero.textContent = config.nombreParqueadero;
  }
}).catch(function () { /* silencioso */ });

// ----------------------------------------------------------------------------
// Primer uso: si no hay ninguna cuenta en este navegador, se pide crear el
// administrador en lugar de mostrar el login.
// ----------------------------------------------------------------------------
var formPrimerAdmin = document.getElementById('form-primer-admin');
var paError = document.getElementById('pa-error');

function revisarPrimerUso() {
  return hayCuentas().then(function (hay) {
    formLogin.classList.toggle('d-none', !hay);
    formPrimerAdmin.classList.toggle('d-none', hay);
  });
}

formPrimerAdmin.addEventListener('submit', function (ev) {
  ev.preventDefault();
  paError.classList.add('d-none');
  var nombre = document.getElementById('pa-nombre').value.trim();
  var email = document.getElementById('pa-email').value.trim();
  var password = document.getElementById('pa-password').value;
  if (password !== document.getElementById('pa-password2').value) {
    paError.textContent = 'Las contrasenas no coinciden.';
    paError.classList.remove('d-none');
    return;
  }
  var btn = document.getElementById('btn-primer-admin');
  btn.disabled = true;
  hayCuentas().then(function (hay) {
    if (hay) { throw new Error('Ya existe un usuario. Recargue la pagina e inicie sesion.'); }
    return crearUsuario({ nombre: nombre, email: email, password: password, rol: 'administrador' }, { primerAdmin: true });
  }).then(function () {
    return iniciarSesion(email, password);
  }).catch(function (err) {
    var msg = (err && err.code === 'auth/invalid-email') ? 'El correo no es valido.' :
      (err && err.code === 'auth/weak-password') ? 'La contrasena debe tener minimo 8 caracteres.' :
      ((err && err.message) || 'No se pudo crear el administrador.');
    paError.textContent = msg;
    paError.classList.remove('d-none');
  }).finally(function () {
    btn.disabled = false;
  });
});

revisarPrimerUso();

formLogin.addEventListener('submit', function (ev) {
  ev.preventDefault();
  loginError.classList.add('d-none');
  btnLogin.disabled = true;
  btnLogin.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Ingresando...';

  var email = document.getElementById('login-email').value.trim();
  var password = document.getElementById('login-password').value;

  iniciarSesion(email, password).catch(function (err) {
    console.error('Error de inicio de sesion:', err);
    loginError.textContent = 'Correo o contrasena incorrectos, o el usuario no existe.';
    loginError.classList.remove('d-none');
  }).finally(function () {
    btnLogin.disabled = false;
    btnLogin.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Ingresar';
  });
});

btnCerrarSesion.addEventListener('click', function () {
  cerrarSesion();
});

btnToggleMenu.addEventListener('click', function () {
  menuLateral.classList.toggle('abierto');
});

function construirMenu() {
  var pantallas = obtenerPantallasDeMenu();
  listaMenu.innerHTML = '';
  pantallas.forEach(function (p) {
    var a = document.createElement('a');
    a.href = '#/' + p.id;
    a.className = 'nav-link';
    a.setAttribute('data-pantalla', p.id);
    a.innerHTML = '<i class="' + p.icono + '"></i>' + p.titulo;
    a.addEventListener('click', function () {
      menuLateral.classList.remove('abierto');
    });
    listaMenu.appendChild(a);
  });
}

function mostrarApp() {
  pantallaLogin.classList.add('d-none');
  appPrincipal.classList.remove('d-none');

  navbarUsuario.textContent = estado.usuarioPerfil ? estado.usuarioPerfil.nombre : '';
  navbarRol.textContent = NOMBRES_ROL[estado.usuarioPerfil ? estado.usuarioPerfil.rol : ''] || '';
  navbarNombreParqueadero.textContent = (estado.configuracion && estado.configuracion.nombreParqueadero) || 'Parqueadero';

  construirMenu();
  inicializarRouter(contenedorPrincipal);
  renderizarPantallaActual();
}

function mostrarLogin(mensajeError) {
  appPrincipal.classList.add('d-none');
  pantallaLogin.classList.remove('d-none');
  formLogin.reset();
  revisarPrimerUso();
  if (mensajeError) {
    loginError.textContent = mensajeError;
    loginError.classList.remove('d-none');
  }
}

observarSesion();

alCambiarSesion(function (resultado) {
  if (!resultado) {
    mostrarLogin();
    return;
  }
  if (resultado.error === 'sin_perfil_o_inactivo') {
    alertaError('Acceso denegado', 'Tu usuario no tiene un perfil activo en el sistema. Contacta al administrador.');
    cerrarSesion();
    return;
  }
  if (resultado.error) {
    alertaError('Error', 'Ocurrio un problema cargando tu sesion. Intenta de nuevo.');
    cerrarSesion();
    return;
  }
  mostrarApp();
});

window.addEventListener('hashchange', function () {
  if (estado.usuarioPerfil) {
    // El router ya escucha hashchange para re-renderizar; aqui solo
    // garantizamos que el menu lateral se cierre en movil.
    menuLateral.classList.remove('abierto');
  }
});
