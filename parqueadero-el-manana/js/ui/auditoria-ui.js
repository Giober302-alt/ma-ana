// ============================================================================
// PANTALLA: AUDITORIA (solo administrador)
// ============================================================================
import { escapeHtml } from '../core/utils.js';
import { listarAuditoria } from '../data/auditoria.js';

export function render(contenedor) {
  contenedor.innerHTML =
    '<h4 class="mb-3"><i class="fa-solid fa-clipboard-list"></i> Auditoria</h4>' +
    '<div class="card mb-3"><div class="card-body d-flex gap-2 flex-wrap">' +
      '<input type="date" class="form-control" id="auditoria-desde" style="max-width:180px;">' +
      '<input type="date" class="form-control" id="auditoria-hasta" style="max-width:180px;">' +
      '<button class="btn btn-primary" id="btn-filtrar-auditoria"><i class="fa-solid fa-filter"></i> Filtrar</button>' +
    '</div></div>' +
    '<div class="card">' +
      '<div class="table-responsive"><table class="table tabla-datos mb-0">' +
        '<thead><tr><th>Fecha/hora</th><th>Usuario</th><th>Accion</th><th>Entidad</th><th>Detalle</th></tr></thead>' +
        '<tbody id="tabla-auditoria"><tr><td colspan="5" class="text-center text-muted py-3">Cargando...</td></tr></tbody>' +
      '</table></div>' +
    '</div>';

  cargar({});
  document.getElementById('btn-filtrar-auditoria').addEventListener('click', function () {
    var desde = document.getElementById('auditoria-desde').value;
    var hasta = document.getElementById('auditoria-hasta').value;
    cargar({ desde: desde ? new Date(desde + 'T00:00:00') : null, hasta: hasta ? new Date(hasta + 'T23:59:59') : null });
  });
}

function cargar(filtros) {
  var tbody = document.getElementById('tabla-auditoria');
  tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">Cargando...</td></tr>';
  listarAuditoria(filtros).then(function (registros) {
    if (!registros.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">Sin registros para el filtro seleccionado.</td></tr>';
      return;
    }
    tbody.innerHTML = registros.map(function (a) {
      return '<tr>' +
        '<td>' + new Date(a.fechaHoraCliente).toLocaleString('es-CO') + '</td>' +
        '<td>' + escapeHtml(a.usuarioNombre || '-') + '</td>' +
        '<td>' + escapeHtml(a.accion) + '</td>' +
        '<td>' + escapeHtml(a.entidad) + (a.entidadId ? (' / ' + escapeHtml(a.entidadId)) : '') + '</td>' +
        '<td>' + escapeHtml(a.detalle || '') + '</td>' +
        '</tr>';
    }).join('');
  });
}
