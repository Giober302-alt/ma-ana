// ============================================================================
// PANTALLA: CONFIGURACION (datos del parqueadero + tarifas)
// ============================================================================
import { estado } from '../core/state.js';
import { alertaError, alertaExito, escapeHtml } from '../core/utils.js';
import { obtenerConfiguracion, guardarConfiguracion } from '../data/configuracion.js';
import { obtenerTarifas, guardarTarifas } from '../data/tarifas.js';

export function render(contenedor) {
  contenedor.innerHTML =
    '<h4 class="mb-3"><i class="fa-solid fa-gears"></i> Configuracion</h4>' +
    '<ul class="nav nav-tabs mb-3" id="tabs-config">' +
      '<li class="nav-item"><button class="nav-link active" data-tab="general">Datos del parqueadero</button></li>' +
      '<li class="nav-item"><button class="nav-link" data-tab="tarifas">Tarifas</button></li>' +
    '</ul>' +
    '<div id="tab-general"></div>' +
    '<div id="tab-tarifas" class="d-none"></div>';

  document.querySelectorAll('#tabs-config button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#tabs-config button').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      var tab = btn.getAttribute('data-tab');
      document.getElementById('tab-general').classList.toggle('d-none', tab !== 'general');
      document.getElementById('tab-tarifas').classList.toggle('d-none', tab !== 'tarifas');
    });
  });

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

function campoTexto(etiqueta, id, valor) {
  return '<div class="mb-3"><label class="form-label">' + escapeHtml(etiqueta) + '</label><input type="text" class="form-control" id="' + id + '" value="' + escapeHtml(valor || '') + '"></div>';
}
function campoNumero(etiqueta, id, valor) {
  return '<div class="mb-3"><label class="form-label">' + escapeHtml(etiqueta) + '</label><input type="number" min="0" class="form-control" id="' + id + '" value="' + (valor || 0) + '"></div>';
}
function val(id) {
  return document.getElementById(id).value.trim();
}
