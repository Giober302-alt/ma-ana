// ============================================================================
// PANTALLA: RECIBOS EMITIDOS (historial + reimpresion)
// ============================================================================
import { estado } from '../core/state.js';
import { formatCOP, formatConsecutivo, escapeHtml } from '../core/utils.js';
import { obtenerUltimosRecibos } from '../data/recibos.js';
import { construirHtmlRecibo, imprimirRecibo } from './recibo-print.js';

export function render(contenedor) {
  contenedor.innerHTML =
    '<h4 class="mb-3"><i class="fa-solid fa-receipt"></i> Recibos emitidos</h4>' +
    '<div class="card">' +
      '<div class="table-responsive"><table class="table tabla-datos mb-0">' +
        '<thead><tr><th>No.</th><th>Fecha/hora</th><th>Placa</th><th>Valor</th><th>Medio de pago</th><th></th></tr></thead>' +
        '<tbody id="tabla-recibos"><tr><td colspan="6" class="text-center text-muted py-3">Cargando...</td></tr></tbody>' +
      '</table></div>' +
    '</div>';

  obtenerUltimosRecibos(100).then(function (recibos) {
    var tbody = document.getElementById('tabla-recibos');
    if (!recibos.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-3">No hay recibos emitidos aun.</td></tr>';
      return;
    }
    tbody.innerHTML = recibos.map(function (r) {
      var valor = r.valorFinal != null ? r.valorFinal : (r.liquidacion ? r.liquidacion.valorTotal : 0);
      return '<tr>' +
        '<td>' + formatConsecutivo(r.consecutivo) + '</td>' +
        '<td>' + new Date(r.fechaHoraEmision).toLocaleString('es-CO') + '</td>' +
        '<td>' + escapeHtml(r.placa) + '</td>' +
        '<td>' + formatCOP(valor) + '</td>' +
        '<td>' + escapeHtml(r.medioPago || '-') + '</td>' +
        '<td><button class="btn btn-sm btn-outline-primary" data-reimprimir="' + r.id + '"><i class="fa-solid fa-print"></i></button></td>' +
        '</tr>';
    }).join('');

    var indicePorId = {};
    recibos.forEach(function (r) { indicePorId[r.id] = r; });

    tbody.querySelectorAll('[data-reimprimir]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var recibo = indicePorId[btn.getAttribute('data-reimprimir')];
        var ancho = (estado.configuracion && estado.configuracion.anchoImpresora) || '58mm';
        imprimirRecibo(recibo, ancho);
      });
    });
  });
}
