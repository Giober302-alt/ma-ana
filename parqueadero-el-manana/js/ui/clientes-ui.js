// ============================================================================
// PANTALLA: CASAS / CLIENTES / PUNTOS DE COBRO
// ============================================================================
import { estado } from '../core/state.js';
import { escapeHtml, alertaError, alertaExito, confirmar } from '../core/utils.js';
import { listarClientes, crearCliente, actualizarCliente, desactivarCliente } from '../data/clientes.js';

export function render(contenedor) {
  contenedor.innerHTML =
    '<h4 class="mb-3"><i class="fa-solid fa-building-user"></i> Casas / Clientes / Puntos de cobro</h4>' +
    '<div class="row g-3">' +
      '<div class="col-lg-4">' +
        '<div class="card"><div class="card-header">Nuevo</div><div class="card-body">' +
          '<form id="form-nuevo-cliente">' +
            '<div class="mb-2"><label class="form-label">Nombre (ej: Casa 12, Empresa XYZ)</label><input type="text" class="form-control" id="nc-nombre" required></div>' +
            '<div class="mb-2"><label class="form-label">Identificador / numero</label><input type="text" class="form-control" id="nc-identificador"></div>' +
            '<div class="mb-2"><label class="form-label">Tipo</label>' +
              '<select class="form-select" id="nc-tipo"><option value="casa">Casa</option><option value="cliente">Cliente</option><option value="punto_de_cobro">Punto de cobro</option></select>' +
            '</div>' +
            '<button type="submit" class="btn btn-primary w-100"><i class="fa-solid fa-plus"></i> Crear</button>' +
          '</form>' +
        '</div></div>' +
      '</div>' +
      '<div class="col-lg-8">' +
        '<div class="card"><div class="card-header">Listado</div>' +
          '<div class="table-responsive"><table class="table tabla-datos mb-0">' +
            '<thead><tr><th>Nombre</th><th>Identificador</th><th>Tipo</th><th>Estado</th><th></th></tr></thead>' +
            '<tbody id="tabla-clientes"><tr><td colspan="5" class="text-center py-3 text-muted">Cargando...</td></tr></tbody>' +
          '</table></div>' +
        '</div>' +
      '</div>' +
    '</div>';

  cargarTabla();

  document.getElementById('form-nuevo-cliente').addEventListener('submit', function (ev) {
    ev.preventDefault();
    crearCliente({
      nombre: document.getElementById('nc-nombre').value.trim(),
      identificador: document.getElementById('nc-identificador').value.trim(),
      tipo: document.getElementById('nc-tipo').value
    }).then(function () {
      alertaExito('Creado', 'Punto de cobro creado.');
      ev.target.reset();
      cargarTabla();
      refrescarEstadoGlobal();
    }).catch(function (err) { alertaError('Error', err.message); });
  });
}

function refrescarEstadoGlobal() {
  listarClientes().then(function (lista) { estado.clientesPuntosCobro = lista; });
}

function cargarTabla() {
  var tbody = document.getElementById('tabla-clientes');
  listarClientes().then(function (clientes) {
    if (!clientes.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">No hay registros aun.</td></tr>';
      return;
    }
    tbody.innerHTML = clientes.map(function (c) {
      return '<tr>' +
        '<td>' + escapeHtml(c.nombre) + '</td>' +
        '<td>' + escapeHtml(c.identificador || '-') + '</td>' +
        '<td>' + escapeHtml(c.tipo || '-') + '</td>' +
        '<td>' + (c.activo === false ? '<span class="badge bg-secondary">Inactivo</span>' : '<span class="badge bg-success">Activo</span>') + '</td>' +
        '<td>' + (c.activo === false ? '' : '<button class="btn btn-sm btn-outline-danger" data-desactivar="' + c.id + '">Desactivar</button>') + '</td>' +
        '</tr>';
    }).join('');

    tbody.querySelectorAll('[data-desactivar]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        confirmar('Desactivar', '¿Deseas desactivar este registro?').then(function (ok) {
          if (!ok) { return; }
          return desactivarCliente(btn.getAttribute('data-desactivar')).then(function () {
            cargarTabla();
            refrescarEstadoGlobal();
          });
        });
      });
    });
  });
}
