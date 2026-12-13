// ============================================================================
// PANTALLA: CONFIGURACION (datos del parqueadero + tarifas)
// ============================================================================
import { estado } from '../core/state.js';
import { alertaError, alertaExito, escapeHtml } from '../core/utils.js';
import { obtenerConfiguracion, guardarConfiguracion } from '../data/configuracion.js';
import { obtenerTarifas, guardarTarifas } from '../data/tarifas.js';
import { exportarTodo, restaurarTodo } from '../core/almacen-local.js';
import { registrarAuditoria } from '../core/audit.js';

export function render(contenedor) {
  contenedor.innerHTML =
    '<h4 class="mb-3"><i class="fa-solid fa-gears"></i> Configuracion</h4>' +
    '<ul class="nav nav-tabs mb-3" id="tabs-config">' +
      '<li class="nav-item"><button class="nav-link active" data-tab="general">Datos del parqueadero</button></li>' +
      '<li class="nav-item"><button class="nav-link" data-tab="tarifas">Tarifas</button></li>' +
      '<li class="nav-item"><button class="nav-link" data-tab="respaldo">Copia de seguridad</button></li>' +
    '</ul>' +
    '<div id="tab-general"></div>' +
    '<div id="tab-tarifas" class="d-none"></div>' +
    '<div id="tab-respaldo" class="d-none"></div>';

  document.querySelectorAll('#tabs-config button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#tabs-config button').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      var tab = btn.getAttribute('data-tab');
      document.getElementById('tab-general').classList.toggle('d-none', tab !== 'general');
      document.getElementById('tab-tarifas').classList.toggle('d-none', tab !== 'tarifas');
      document.getElementById('tab-respaldo').classList.toggle('d-none', tab !== 'respaldo');
    });
  });

  renderRespaldo();

  Promise.all([obtenerConfiguracion(), obtenerTarifas()]).then(function (resultados) {
    renderGeneral(resultados[0]);
    renderTarifas(resultados[1]);
  });
}

function renderGeneral(config) {
  var cont = document.getElementById('tab-general');
  cont.innerHTML =
    '<div class="card" style="max-width:640px;"><div class="card-body">' +
      '<form id="form-config-general">' +
        campoTexto('Nombre del parqueadero', 'cfg-nombre', config.nombreParqueadero) +
        campoTexto('NIT', 'cfg-nit', config.nit) +
        campoTexto('Direccion', 'cfg-direccion', config.direccion) +
        campoTexto('Telefono', 'cfg-telefono', config.telefono) +
        campoTexto('URL del logo (opcional)', 'cfg-logo', config.logoUrl) +
        campoTexto('Texto de pie de recibo', 'cfg-pie', config.piePagina) +
        '<div class="mb-3"><label class="form-label">Consecutivo inicial de recibos</label><input type="number" min="1" class="form-control" id="cfg-consecutivo-inicial" value="' + (config.consecutivoInicialRecibo || 1) + '"></div>' +
        '<div class="mb-3"><label class="form-label">Consecutivo actual (ultimo emitido)</label><input type="number" class="form-control" id="cfg-consecutivo-actual" value="' + (config.consecutivoActual || 0) + '" disabled></div>' +
        '<div class="mb-3"><label class="form-label">Metodos de pago (uno por linea)</label><textarea class="form-control" id="cfg-metodos" rows="3">' + (config.metodosPago || []).join('\n') + '</textarea></div>' +
        campoTexto('Ancho de impresora termica por defecto (58mm o 80mm)', 'cfg-ancho-impresora', config.anchoImpresora || '58mm') +
        campoTexto('URL base para QR de consulta (opcional)', 'cfg-qr-url', config.qrConsultaBaseUrl) +
        '<button type="submit" class="btn btn-primary"><i class="fa-solid fa-save"></i> Guardar</button>' +
      '</form>' +
    '</div></div>';

  document.getElementById('form-config-general').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var datos = {
      nombreParqueadero: val('cfg-nombre'),
      nit: val('cfg-nit'),
      direccion: val('cfg-direccion'),
      telefono: val('cfg-telefono'),
      logoUrl: val('cfg-logo'),
      piePagina: val('cfg-pie'),
      consecutivoInicialRecibo: parseInt(val('cfg-consecutivo-inicial'), 10) || 1,
      metodosPago: val('cfg-metodos').split('\n').map(function (s) { return s.trim(); }).filter(Boolean),
      anchoImpresora: val('cfg-ancho-impresora').trim(),
      qrConsultaBaseUrl: val('cfg-qr-url')
    };
    guardarConfiguracion(datos).then(function () {
      alertaExito('Guardado', 'Configuracion actualizada.');
      estado.configuracion = Object.assign({}, estado.configuracion, datos);
    }).catch(function (err) {
      alertaError('Error', err.message || 'No se pudo guardar.');
    });
  });
}

function renderTarifas(tarifas) {
  var cont = document.getElementById('tab-tarifas');
  cont.innerHTML =
    '<div class="card" style="max-width:640px;"><div class="card-body">' +
      '<div class="alert alert-info small">' +
        '<i class="fa-solid fa-circle-info"></i> La regla de cruce entre tarifa diurna y nocturna que usa este sistema ' +
        'esta documentada en <code>js/core/tarifas-engine.js</code>. Revisala con el administrador antes de operar: ' +
        'por defecto, cualquier estadia que toque la ventana nocturna paga la tarifa nocturna plena una sola vez por ' +
        'noche, y el tiempo restante (fuera de esa ventana) se cobra por hora con el minuto de gracia definido abajo.' +
      '</div>' +
      '<form id="form-tarifas">' +
        '<div class="row">' +
          '<div class="col-6">' + campoNumero('Tarifa por hora - Carro', 'tar-hora-carro', tarifas.tarifaHoraCarro) + '</div>' +
          '<div class="col-6">' + campoNumero('Tarifa por hora - Moto', 'tar-hora-moto', tarifas.tarifaHoraMoto) + '</div>' +
        '</div>' +
        campoNumero('Minutos de gracia antes de cobrar la siguiente hora', 'tar-gracia', tarifas.minutosGracia) +
        campoNumero('Tarifa nocturna plena', 'tar-nocturna', tarifas.tarifaNocturna) +
        '<div class="row">' +
          '<div class="col-6">' + campoTexto('Inicio ventana nocturna (HH:MM)', 'tar-noc-inicio', tarifas.nocturnaInicio) + '</div>' +
          '<div class="col-6">' + campoTexto('Fin ventana nocturna (HH:MM)', 'tar-noc-fin', tarifas.nocturnaFin) + '</div>' +
        '</div>' +
        '<div class="mb-3"><label class="form-label">Regla de cruce nocturno activa</label>' +
          '<input type="text" class="form-control" value="ventana_plena_mas_horas" disabled>' +
          '<div class="form-text">Unica variante implementada en esta version. Ver comentarios del motor de tarifas para extenderla.</div>' +
        '</div>' +
        '<button type="submit" class="btn btn-primary"><i class="fa-solid fa-save"></i> Guardar tarifas</button>' +
      '</form>' +
    '</div></div>';

  document.getElementById('form-tarifas').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var datos = {
      tarifaHoraCarro: parseInt(val('tar-hora-carro'), 10) || 0,
      tarifaHoraMoto: parseInt(val('tar-hora-moto'), 10) || 0,
      minutosGracia: parseInt(val('tar-gracia'), 10) || 0,
      tarifaNocturna: parseInt(val('tar-nocturna'), 10) || 0,
      nocturnaInicio: val('tar-noc-inicio'),
      nocturnaFin: val('tar-noc-fin')
    };
    guardarTarifas(datos).then(function () {
      alertaExito('Guardado', 'Tarifas actualizadas.');
      estado.tarifas = Object.assign({}, estado.tarifas, datos);
    }).catch(function (err) {
      alertaError('Error', err.message || 'No se pudo guardar.');
    });
  });
}

function renderRespaldo() {
  var cont = document.getElementById('tab-respaldo');
  cont.innerHTML =
    '<div class="card" style="max-width:640px;"><div class="card-body">' +
      '<div class="alert alert-warning small">' +
        '<i class="fa-solid fa-triangle-exclamation"></i> Todos los datos viven <strong>solo en este navegador de este computador</strong>. ' +
        'Si se borra el historial del navegador, se cambia de equipo o se daña el disco, se pierden. ' +
        'Descargue una copia al cerrar cada dia y guardela fuera del computador (USB, correo o nube).' +
      '</div>' +
      '<h6>Descargar copia</h6>' +
      '<p class="small text-muted">Genera un archivo .json con toda la informacion: ingresos, pagos, recibos, caja, usuarios (contrasenas protegidas, no legibles), configuracion y auditoria.</p>' +
      '<button class="btn btn-primary mb-4" id="btn-exportar"><i class="fa-solid fa-download"></i> Descargar copia de seguridad</button>' +
      '<h6>Restaurar copia</h6>' +
      '<p class="small text-muted">Reemplaza <strong>todo</strong> lo que hay en este navegador por el contenido del archivo. Use la misma copia para pasar la app a otro computador.</p>' +
      '<input type="file" accept=".json,application/json" class="form-control mb-2" id="archivo-restaurar">' +
      '<button class="btn btn-outline-danger" id="btn-restaurar"><i class="fa-solid fa-upload"></i> Restaurar</button>' +
    '</div></div>';

  document.getElementById('btn-exportar').addEventListener('click', function () {
    exportarTodo().then(function (copia) {
      var blob = new Blob([JSON.stringify(copia)], { type: 'application/json' });
      var a = document.createElement('a');
      var f = new Date();
      var dos = function (n) { return (n < 10 ? '0' : '') + n; };
      a.href = URL.createObjectURL(blob);
      a.download = 'parqueadero-copia-' + f.getFullYear() + '-' + dos(f.getMonth() + 1) + '-' + dos(f.getDate()) + '_' + dos(f.getHours()) + dos(f.getMinutes()) + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      registrarAuditoria('exportar_copia', 'sistema', null, 'Copia de seguridad descargada');
    }).catch(function (err) { alertaError('Error', err.message || 'No se pudo generar la copia.'); });
  });

  document.getElementById('btn-restaurar').addEventListener('click', function () {
    var input = document.getElementById('archivo-restaurar');
    if (!input.files || !input.files[0]) { alertaError('Falta el archivo', 'Seleccione el archivo .json de la copia.'); return; }
    var lector = new FileReader();
    lector.onload = function () {
      var copia;
      try { copia = JSON.parse(lector.result); } catch (e) { alertaError('Archivo no valido', 'No es un archivo de copia de seguridad.'); return; }
      Swal.fire({
        icon: 'warning',
        title: 'Restaurar copia',
        text: 'Se reemplazaran TODOS los datos de este navegador por los de la copia (' + (copia.exportadoEn || 'fecha desconocida') + '). Esta accion no se puede deshacer. Escriba RESTAURAR para confirmar.',
        input: 'text',
        showCancelButton: true,
        confirmButtonText: 'Restaurar',
        cancelButtonText: 'Cancelar',
        inputValidator: function (v) { if (v !== 'RESTAURAR') { return 'Escriba RESTAURAR en mayusculas'; } }
      }).then(function (r) {
        if (!r.isConfirmed) { return; }
        return restaurarTodo(copia).then(function () {
          return Swal.fire({ icon: 'success', title: 'Copia restaurada', text: 'La aplicacion se recargara. Ingrese con un usuario de la copia.' });
        }).then(function () {
          try { sessionStorage.clear(); } catch (e) { /* ignorar */ }
          location.reload();
        });
      }).catch(function (err) { alertaError('Error', err.message || 'No se pudo restaurar.'); });
    };
    lector.readAsText(input.files[0]);
  });
}

function campoTexto(etiqueta, id, valor) {
  return '<div class="mb-3"><label class="form-label">' + escapeHtml(etiqueta) + '</label><input type="text" class="form-control" id="' + id + '" value="' + escapeHtml(valor || '') + '"></div>';
}
function campoNumero(etiqueta, id, valor) {
  return '<div class="mb-3"><label class="form-label">' + escapeHtml(etiqueta) + '</label><input type="number" min="0" class="form-control" id="' + id + '" value="' + (valor || 0) + '"></div>';
}
function val(id) {
  return document.getElementById(id).value.trim();
}
