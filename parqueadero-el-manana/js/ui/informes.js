// ============================================================================
// PANTALLA: INFORMES (todos los informes del encargo, con filtros y
// exportacion a Excel/PDF)
// ============================================================================
import { estado } from '../core/state.js';
import { formatCOP, escapeHtml } from '../core/utils.js';
import { listarHistorialPorFiltro } from '../data/vehiculos.js';
import { listarPagosPorFiltro } from '../data/pagos.js';
import { listarCierresPorFiltro } from '../data/caja.js';
import { listarAuditoria } from '../data/auditoria.js';
import { suscribirVehiculosActivos } from '../data/vehiculos.js';

var TIPOS_INFORME = [
  { id: 'ingresos_periodo', nombre: 'Ingresos diarios / semanales / mensuales' },
  { id: 'vehiculos_ingresados_retirados', nombre: 'Vehiculos ingresados y retirados' },
  { id: 'vehiculos_activos', nombre: 'Vehiculos activos dentro del parqueadero' },
  { id: 'recaudo_tipo_vehiculo', nombre: 'Recaudo por tipo de vehiculo' },
  { id: 'recaudo_medio_pago', nombre: 'Recaudo por medio de pago' },
  { id: 'recaudo_cliente', nombre: 'Recaudo por casa / cliente / punto de cobro' },
  { id: 'por_placa', nombre: 'Informe por placa' },
  { id: 'descuentos_anulaciones', nombre: 'Descuentos, anulaciones y ajustes' },
  { id: 'aperturas_cierres_caja', nombre: 'Aperturas y cierres de caja' },
  { id: 'cruces_caja', nombre: 'Cruces de caja (diarios/semanales/mensuales)' },
  { id: 'contable', nombre: 'Informe contable de ingresos y egresos' },
  { id: 'auditoria', nombre: 'Historial de auditoria' }
];

export function render(contenedor) {
  contenedor.innerHTML =
    '<h4 class="mb-3"><i class="fa-solid fa-chart-column"></i> Informes</h4>' +
    '<div class="card mb-3"><div class="card-body">' +
      '<div class="row g-2 align-items-end">' +
        '<div class="col-md-4">' +
          '<label class="form-label">Tipo de informe</label>' +
          '<select class="form-select" id="sel-tipo-informe">' +
            TIPOS_INFORME.map(function (t) { return '<option value="' + t.id + '">' + t.nombre + '</option>'; }).join('') +
          '</select>' +
        '</div>' +
        '<div class="col-md-3"><label class="form-label">Desde</label><input type="date" class="form-control" id="inf-desde"></div>' +
        '<div class="col-md-3"><label class="form-label">Hasta</label><input type="date" class="form-control" id="inf-hasta"></div>' +
        '<div class="col-md-2"><label class="form-label">Placa (opcional)</label><input type="text" class="form-control text-uppercase" id="inf-placa"></div>' +
      '</div>' +
      '<div class="mt-3 d-flex gap-2 flex-wrap">' +
        '<button class="btn btn-primary" id="btn-generar-informe"><i class="fa-solid fa-magnifying-glass"></i> Generar</button>' +
        '<button class="btn btn-outline-success" id="btn-exportar-excel"><i class="fa-solid fa-file-excel"></i> Exportar Excel</button>' +
        '<button class="btn btn-outline-danger" id="btn-exportar-pdf"><i class="fa-solid fa-file-pdf"></i> Exportar PDF</button>' +
      '</div>' +
    '</div></div>' +
    '<div id="zona-resultado-informe"></div>';

  var ultimoResultado = null;

  document.getElementById('btn-generar-informe').addEventListener('click', function () {
    var tipo = document.getElementById('sel-tipo-informe').value;
    var desde = document.getElementById('inf-desde').value ? new Date(document.getElementById('inf-desde').value + 'T00:00:00') : null;
    var hasta = document.getElementById('inf-hasta').value ? new Date(document.getElementById('inf-hasta').value + 'T23:59:59') : null;
    var placa = document.getElementById('inf-placa').value.trim();

    var zona = document.getElementById('zona-resultado-informe');
    zona.innerHTML = '<div class="text-muted">Generando informe...</div>';

    generarInforme(tipo, { desde: desde, hasta: hasta, placa: placa }).then(function (resultado) {
      ultimoResultado = resultado;
      pintarResultado(zona, resultado);
    }).catch(function (err) {
      console.error(err);
      zona.innerHTML = '<div class="alert alert-danger">Error generando el informe: ' + escapeHtml(err.message || '') + '</div>';
    });
  });

  document.getElementById('btn-exportar-excel').addEventListener('click', function () {
    if (!ultimoResultado) { return; }
    exportarExcel(ultimoResultado);
  });
  document.getElementById('btn-exportar-pdf').addEventListener('click', function () {
    if (!ultimoResultado) { return; }
    exportarPDF(ultimoResultado);
  });
}

function nombreCliente(clienteId) {
  if (!clienteId) { return 'Visitante'; }
  var lista = estado.clientesPuntosCobro || [];
  for (var i = 0; i < lista.length; i++) {
    if (lista[i].id === clienteId) { return lista[i].nombre; }
  }
  return 'Visitante';
}

function generarInforme(tipo, filtros) {
  switch (tipo) {
    case 'ingresos_periodo':
      return listarHistorialPorFiltro(filtros).then(function (filas) {
        return {
          titulo: 'Ingresos del periodo',
          columnas: ['Placa', 'Tipo', 'Fecha ingreso', 'Fecha salida', 'Estado', 'Casa/Cliente'],
          filas: filas.map(function (r) {
            return [r.placa, r.tipoVehiculo, new Date(r.fechaHoraIngreso).toLocaleString('es-CO'),
              r.fechaHoraSalida ? new Date(r.fechaHoraSalida).toLocaleString('es-CO') : '-', r.estado, nombreCliente(r.clienteId)];
          })
        };
      });

    case 'vehiculos_ingresados_retirados':
      return listarHistorialPorFiltro(filtros).then(function (filas) {
        var ingresados = filas.length;
        var retirados = filas.filter(function (r) { return r.estado === 'cerrado'; }).length;
        return {
          titulo: 'Vehiculos ingresados y retirados',
          resumen: 'Ingresados: ' + ingresados + ' | Retirados: ' + retirados + ' | Aun dentro: ' + (ingresados - retirados),
          columnas: ['Placa', 'Tipo', 'Ingreso', 'Salida', 'Estado'],
          filas: filas.map(function (r) {
            return [r.placa, r.tipoVehiculo, new Date(r.fechaHoraIngreso).toLocaleString('es-CO'), r.fechaHoraSalida ? new Date(r.fechaHoraSalida).toLocaleString('es-CO') : '-', r.estado];
          })
        };
      });

    case 'vehiculos_activos':
      return new Promise(function (resolve) {
        var desuscribir = suscribirVehiculosActivos(function (vehiculos) {
          if (desuscribir) { desuscribir(); }
          resolve({
            titulo: 'Vehiculos activos dentro del parqueadero',
            columnas: ['Placa', 'Tipo', 'Ingreso', 'Espacio', 'Casa/Cliente'],
            filas: vehiculos.map(function (v) {
              return [v.placaOriginal || v.placa, v.tipoVehiculo, new Date(v.fechaHoraIngreso).toLocaleString('es-CO'), v.espacio || '-', nombreCliente(v.clienteId)];
            })
          });
        });
      });

    case 'recaudo_tipo_vehiculo':
      return Promise.all([listarHistorialPorFiltro(filtros), listarPagosPorFiltro(filtros)]).then(function (res) {
        var historial = res[0];
        var indicePorHistorialId = {};
        historial.forEach(function (h) { indicePorHistorialId[h.id] = h; });
        var totales = { carro: 0, moto: 0 };
        res[1].forEach(function (p) {
          if (p.anulado) { return; }
          var h = indicePorHistorialId[p.historialId];
          var tipo = h ? h.tipoVehiculo : 'carro';
          totales[tipo] = (totales[tipo] || 0) + (p.valorAjustado != null ? p.valorAjustado : p.valor);
        });
        return {
          titulo: 'Recaudo por tipo de vehiculo',
          columnas: ['Tipo de vehiculo', 'Recaudo'],
          filas: [['Carro', formatCOP(totales.carro || 0)], ['Moto', formatCOP(totales.moto || 0)]]
        };
      });

    case 'recaudo_medio_pago':
      return listarPagosPorFiltro(filtros).then(function (pagos) {
        var totales = {};
        pagos.forEach(function (p) {
          if (p.anulado) { return; }
          totales[p.medioPago] = (totales[p.medioPago] || 0) + (p.valorAjustado != null ? p.valorAjustado : p.valor);
        });
        return {
          titulo: 'Recaudo por medio de pago',
          columnas: ['Medio de pago', 'Recaudo'],
          filas: Object.keys(totales).map(function (k) { return [k, formatCOP(totales[k])]; })
        };
      });

    case 'recaudo_cliente':
      return Promise.all([listarHistorialPorFiltro(filtros), listarPagosPorFiltro(filtros)]).then(function (res) {
        var historial = res[0];
        var indicePorHistorialId = {};
        historial.forEach(function (h) { indicePorHistorialId[h.id] = h; });
        var totales = {};
        res[1].forEach(function (p) {
          if (p.anulado) { return; }
          var h = indicePorHistorialId[p.historialId];
          var nombre = h ? nombreCliente(h.clienteId) : 'Visitante';
          totales[nombre] = (totales[nombre] || 0) + (p.valorAjustado != null ? p.valorAjustado : p.valor);
        });
        return {
          titulo: 'Recaudo por casa / cliente / punto de cobro',
          columnas: ['Casa/Cliente', 'Recaudo'],
          filas: Object.keys(totales).map(function (k) { return [k, formatCOP(totales[k])]; })
        };
      });

    case 'por_placa':
      return listarHistorialPorFiltro(filtros).then(function (filas) {
        return {
          titulo: 'Informe por placa' + (filtros.placa ? (': ' + filtros.placa) : ''),
          columnas: ['Placa', 'Tipo', 'Ingreso', 'Salida', 'Total pagado', 'Usuario ingreso', 'Usuario salida'],
          filas: filas.map(function (r) {
            return [r.placa, r.tipoVehiculo, new Date(r.fechaHoraIngreso).toLocaleString('es-CO'),
              r.fechaHoraSalida ? new Date(r.fechaHoraSalida).toLocaleString('es-CO') : '-',
              r.liquidacion ? formatCOP(r.liquidacion.valorTotal) : '-', r.usuarioIngresoNombre || '-', r.usuarioSalidaNombre || '-'];
          })
        };
      });

    case 'descuentos_anulaciones':
      return listarPagosPorFiltro(filtros).then(function (pagos) {
        var relevantes = pagos.filter(function (p) { return p.anulado || p.valorAjustado != null; });
        return {
          titulo: 'Descuentos, anulaciones y ajustes',
          columnas: ['Placa', 'Fecha', 'Valor original', 'Valor final', 'Motivo', 'Estado'],
          filas: relevantes.map(function (p) {
            return [p.placa, new Date(p.fechaHora).toLocaleString('es-CO'), formatCOP(p.valor),
              p.anulado ? '-' : formatCOP(p.valorAjustado), p.anuladoMotivo || (p.descuento ? p.descuento.motivo : '') || '-',
              p.anulado ? 'Anulado' : 'Ajustado'];
          })
        };
      });

    case 'aperturas_cierres_caja':
      return listarCierresPorFiltro(filtros).then(function (cierres) {
        return {
          titulo: 'Aperturas y cierres de caja',
          columnas: ['Fecha cierre', 'Usuario', 'Periodo', 'Esperado', 'Contado', 'Diferencia'],
          filas: cierres.map(function (c) {
            return [new Date(c.fechaHoraCierre).toLocaleString('es-CO'), c.usuarioNombre, c.periodo, formatCOP(c.valorEsperado), formatCOP(c.valorContado), formatCOP(c.diferencia)];
          })
        };
      });

    case 'cruces_caja':
      return listarCierresPorFiltro(filtros).then(function (cierres) {
        return {
          titulo: 'Cruces de caja',
          columnas: ['Fecha', 'Periodo', 'Recaudo efectivo', 'Recaudo otros medios', 'Esperado', 'Contado', 'Diferencia'],
          filas: cierres.map(function (c) {
            return [new Date(c.fechaHoraCierre).toLocaleString('es-CO'), c.periodo, formatCOP(c.recaudoEfectivo), formatCOP(c.recaudoOtrosMedios), formatCOP(c.valorEsperado), formatCOP(c.valorContado), formatCOP(c.diferencia)];
          })
        };
      });

    case 'contable':
      return Promise.all([listarPagosPorFiltro(filtros), listarCierresPorFiltro(filtros)]).then(function (res) {
        var pagos = res[0];
        var totalIngresos = 0;
        pagos.forEach(function (p) { if (!p.anulado) { totalIngresos += (p.valorAjustado != null ? p.valorAjustado : p.valor); } });
        var totalEgresosCaja = 0;
        res[1].forEach(function (c) { totalEgresosCaja += 0; }); // los egresos de caja se ven en el informe de cruces; aqui solo recaudo
        return {
          titulo: 'Informe contable de ingresos y egresos',
          resumen: 'Total recaudado (pagos no anulados): ' + formatCOP(totalIngresos),
          columnas: ['Placa', 'Fecha', 'Valor', 'Medio de pago', 'Anulado'],
          filas: pagos.map(function (p) {
            return [p.placa, new Date(p.fechaHora).toLocaleString('es-CO'), formatCOP(p.valorAjustado != null ? p.valorAjustado : p.valor), p.medioPago, p.anulado ? 'Si' : 'No'];
          })
        };
      });

    case 'auditoria':
      return listarAuditoria(filtros).then(function (registros) {
        return {
          titulo: 'Historial de auditoria',
          columnas: ['Fecha/hora', 'Usuario', 'Accion', 'Entidad', 'Detalle'],
          filas: registros.map(function (a) {
            return [new Date(a.fechaHoraCliente).toLocaleString('es-CO'), a.usuarioNombre || '-', a.accion, a.entidad, a.detalle || ''];
          })
        };
      });

    default:
      return Promise.resolve({ titulo: 'Informe no implementado', columnas: [], filas: [] });
  }
}

function pintarResultado(zona, resultado) {
  var html = '<div class="card"><div class="card-header d-flex justify-content-between align-items-center">' +
    '<span>' + escapeHtml(resultado.titulo) + '</span>' +
    '<span class="text-muted small">' + resultado.filas.length + ' registro(s)</span>' +
    '</div>';
  if (resultado.resumen) {
    html += '<div class="card-body py-2 border-bottom bg-light"><strong>' + escapeHtml(resultado.resumen) + '</strong></div>';
  }
  html += '<div class="table-responsive"><table class="table tabla-datos mb-0"><thead><tr>' +
    resultado.columnas.map(function (c) { return '<th>' + escapeHtml(c) + '</th>'; }).join('') +
    '</tr></thead><tbody>';
  if (!resultado.filas.length) {
    html += '<tr><td colspan="' + resultado.columnas.length + '" class="text-center text-muted py-3">Sin datos para los filtros seleccionados.</td></tr>';
  } else {
    resultado.filas.forEach(function (fila) {
      html += '<tr>' + fila.map(function (v) { return '<td>' + escapeHtml(v) + '</td>'; }).join('') + '</tr>';
    });
  }
  html += '</tbody></table></div></div>';
  zona.innerHTML = html;
}

function exportarExcel(resultado) {
  if (!window.XLSX) {
    console.error('SheetJS (XLSX) no esta disponible.');
    return;
  }
  var datos = [resultado.columnas].concat(resultado.filas);
  var hoja = window.XLSX.utils.aoa_to_sheet(datos);
  var libro = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(libro, hoja, 'Informe');
  var nombreArchivo = resultado.titulo.replace(/[^a-z0-9]+/gi, '_').toLowerCase() + '.xlsx';
  window.XLSX.writeFile(libro, nombreArchivo);
}

function exportarPDF(resultado) {
  if (!window.jspdf) {
    console.error('jsPDF no esta disponible.');
    return;
  }
  var doc = new window.jspdf.jsPDF({ orientation: resultado.columnas.length > 5 ? 'landscape' : 'portrait' });
  doc.setFontSize(14);
  doc.text(resultado.titulo, 14, 16);
  doc.autoTable({
    startY: 22,
    head: [resultado.columnas],
    body: resultado.filas,
    styles: { fontSize: 8 }
  });
  var nombreArchivo = resultado.titulo.replace(/[^a-z0-9]+/gi, '_').toLowerCase() + '.pdf';
  doc.save(nombreArchivo);
}
