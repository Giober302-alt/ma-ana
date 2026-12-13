// ============================================================================
// PANTALLA: TABLERO PRINCIPAL (inicio)
// ============================================================================
import { estado, esAdminUOperador } from '../core/state.js';
import { navegarA } from '../core/router.js';
import { suscribirVehiculosActivos } from '../data/vehiculos.js';
import { obtenerTurnoAbierto, calcularValorEsperado } from '../data/caja.js';
import { formatCOP, normalizarPlaca, escapeHtml } from '../core/utils.js';

export function render(contenedor) {
  var puedeOperar = esAdminUOperador();

  contenedor.innerHTML =
    '<div class="row g-3 mb-3">' +
      botonDashboard('ingreso', 'bg-ingreso', 'fa-square-parking', 'Registrar ingreso', puedeOperar) +
      botonDashboard('salida', 'bg-salida', 'fa-money-bill-wave', 'Registrar salida', puedeOperar) +
      botonDashboard('caja', 'bg-caja', 'fa-cash-register', 'Caja', puedeOperar) +
      botonDashboard('informes', 'bg-informes', 'fa-chart-column', 'Informes', true) +
      botonDashboard('recibos', 'bg-recibos', 'fa-receipt', 'Recibos', true) +
    '</div>' +

    '<div class="row g-3 mb-3">' +
      '<div class="col-6 col-md-3"><div class="card tarjeta-metrica p-3 text-center"><div class="text-muted small">Vehiculos activos</div><div class="valor" id="metrica-activos">-</div></div></div>' +
      '<div class="col-6 col-md-3"><div class="card tarjeta-metrica p-3 text-center"><div class="text-muted small">Recaudo del turno</div><div class="valor" id="metrica-recaudo">-</div></div></div>' +
      '<div class="col-6 col-md-3"><div class="card tarjeta-metrica p-3 text-center"><div class="text-muted small">Estado de caja</div><div class="valor" id="metrica-caja">-</div></div></div>' +
      '<div class="col-6 col-md-3"><div class="card tarjeta-metrica p-3 text-center"><div class="text-muted small">Carros / Motos activos</div><div class="valor" id="metrica-tipos" style="font-size:1.1rem;">-</div></div></div>' +
    '</div>' +

    '<div id="zona-alertas"></div>' +

    '<div class="card">' +
      '<div class="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">' +
        '<span><i class="fa-solid fa-magnifying-glass"></i> Busqueda rapida por placa</span>' +
        '<div class="d-flex gap-2">' +
          '<input type="text" class="form-control form-control-sm" id="input-busqueda-placa" placeholder="Ej: ABC123" style="max-width:160px; text-transform:uppercase;">' +
        '</div>' +
      '</div>' +
      '<div class="table-responsive">' +
        '<table class="table tabla-datos mb-0">' +
          '<thead><tr><th>Placa</th><th>Tipo</th><th>Ingreso</th><th>Espacio</th><th>Casa/Cliente</th><th></th></tr></thead>' +
          '<tbody id="tabla-activos"><tr><td colspan="6" class="text-center text-muted py-3">Cargando...</td></tr></tbody>' +
        '</table>' +
      '</div>' +
    '</div>';

  var filasOriginales = [];

  var desuscribirActivos = suscribirVehiculosActivos(function (vehiculos) {
    filasOriginales = vehiculos;
    pintarTablaActivos(vehiculos);
    actualizarMetricas(vehiculos);
  });

  document.getElementById('input-busqueda-placa').addEventListener('input', function (ev) {
    var texto = normalizarPlaca(ev.target.value);
    var filtrados = texto ? filasOriginales.filter(function (v) { return v.placa.indexOf(texto) !== -1; }) : filasOriginales;
    pintarTablaActivos(filtrados);
  });

  cargarEstadoCaja();
  cargarAlertas();

  return function destruir() {
    if (desuscribirActivos) { desuscribirActivos(); }
  };
}

function botonDashboard(pantallaId, clase, icono, texto, habilitado) {
  var colClase = 'col-6 col-md-4 col-lg-2';
  if (!habilitado) {
    return '<div class="' + colClase + '"><button class="boton-dashboard ' + clase + '" disabled style="opacity:.5"><i class="fa-solid ' + icono + '"></i>' + texto + '</button></div>';
  }
  return '<div class="' + colClase + '"><button class="boton-dashboard ' + clase + '" data-ir-a="' + pantallaId + '"><i class="fa-solid ' + icono + '"></i>' + texto + '</button></div>';
}

// Delegacion de eventos para los botones (se agregan dinamicamente)
document.addEventListener('click', function (ev) {
  var btn = ev.target.closest('[data-ir-a]');
  if (btn) { navegarA(btn.getAttribute('data-ir-a')); }
});

function pintarTablaActivos(vehiculos) {
  var tbody = document.getElementById('tabla-activos');
  if (!tbody) { return; }
  if (!vehiculos.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-3">No hay vehiculos activos.</td></tr>';
    return;
  }
  var filas = vehiculos.slice(0, 50).map(function (v) {
    var cliente = buscarNombreCliente(v.clienteId);
    return '<tr>' +
      '<td class="fw-bold">' + escapeHtml(v.placaOriginal || v.placa) + '</td>' +
      '<td>' + (v.tipoVehiculo === 'moto' ? '<i class="fa-solid fa-motorcycle"></i> Moto' : '<i class="fa-solid fa-car"></i> Carro') + '</td>' +
      '<td>' + new Date(v.fechaHoraIngreso).toLocaleString('es-CO') + '</td>' +
      '<td>' + escapeHtml(v.espacio || '-') + '</td>' +
      '<td>' + escapeHtml(cliente) + '</td>' +
      '<td><button class="btn btn-sm btn-outline-warning" data-ir-a="salida"><i class="fa-solid fa-money-bill-wave"></i> Salida</button></td>' +
      '</tr>';
  }).join('');
  tbody.innerHTML = filas;
}

function buscarNombreCliente(clienteId) {
  if (!clienteId) { return '-'; }
  var lista = estado.clientesPuntosCobro || [];
  for (var i = 0; i < lista.length; i++) {
    if (lista[i].id === clienteId) { return lista[i].nombre; }
  }
  return '-';
}

function actualizarMetricas(vehiculos) {
  document.getElementById('metrica-activos').textContent = vehiculos.length;
  var carros = vehiculos.filter(function (v) { return v.tipoVehiculo === 'carro'; }).length;
  var motos = vehiculos.filter(function (v) { return v.tipoVehiculo === 'moto'; }).length;
  document.getElementById('metrica-tipos').textContent = carros + ' carros / ' + motos + ' motos';
}

function cargarEstadoCaja() {
  if (!esAdminUOperador()) {
    document.getElementById('metrica-caja').textContent = '-';
    return;
  }
  obtenerTurnoAbierto().then(function (turno) {
    var elCaja = document.getElementById('metrica-caja');
    var elRecaudo = document.getElementById('metrica-recaudo');
    if (!turno) {
      elCaja.innerHTML = '<span class="text-danger" style="font-size:1rem;">Cerrada</span>';
      elRecaudo.textContent = '-';
      return;
    }
    elCaja.innerHTML = '<span class="text-success" style="font-size:1rem;">Abierta</span>';
    calcularValorEsperado(turno).then(function (resumen) {
      elRecaudo.textContent = formatCOP(resumen.recaudoEfectivo + resumen.recaudoOtrosMedios);
    });
  });
}

function cargarAlertas() {
  var zona = document.getElementById('zona-alertas');
  if (!esAdminUOperador()) { return; }
  obtenerTurnoAbierto().then(function (turno) {
    if (!turno) {
      zona.innerHTML = '<div class="alert alert-warning"><i class="fa-solid fa-triangle-exclamation"></i> ' +
        'No tienes un turno de caja abierto. Abre tu caja antes de registrar pagos. ' +
        '<a href="#/caja" class="alert-link">Ir a Caja</a></div>';
    }
  });
}
