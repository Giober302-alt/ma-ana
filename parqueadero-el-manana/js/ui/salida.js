// ============================================================================
// PANTALLA: REGISTRAR SALIDA Y PAGO
// ============================================================================
import { estado, esAdministrador } from '../core/state.js';
import { formatCOP, formatDuracion, normalizarPlaca, escapeHtml, alertaError, alertaExito, confirmar, pedirTextoObligatorio } from '../core/utils.js';
import { buscarVehiculoActivoPorPlaca, previsualizarLiquidacion, confirmarSalida } from '../data/vehiculos.js';
import { registrarPago } from '../data/pagos.js';
import { generarRecibo } from '../data/recibos.js';
import { obtenerTurnoAbierto } from '../data/caja.js';
import { construirHtmlRecibo, generarQRDataUrl, imprimirRecibo } from './recibo-print.js';
import { navegarA } from '../core/router.js';

export function render(contenedor) {
  contenedor.innerHTML =
    '<h4 class="mb-3"><i class="fa-solid fa-money-bill-wave"></i> Registrar salida</h4>' +
    '<div class="card mb-3" style="max-width:640px;">' +
      '<div class="card-body">' +
        '<label class="form-label">Placa</label>' +
        '<div class="input-group input-group-lg">' +
          '<input type="text" class="form-control text-uppercase" id="input-placa-salida" placeholder="ABC123" style="letter-spacing:2px;">' +
          '<button class="btn btn-primary" id="btn-buscar-placa"><i class="fa-solid fa-magnifying-glass"></i> Buscar</button>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div id="zona-liquidacion"></div>';

  var inputPlaca = document.getElementById('input-placa-salida');
  inputPlaca.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); buscarYMostrar(); }
  });
  inputPlaca.addEventListener('input', function () {
    var cursor = inputPlaca.selectionStart;
    inputPlaca.value = inputPlaca.value.toUpperCase();
    inputPlaca.setSelectionRange(cursor, cursor);
  });
  document.getElementById('btn-buscar-placa').addEventListener('click', buscarYMostrar);

  function buscarYMostrar() {
    var placa = inputPlaca.value.trim();
    if (!placa) { return; }
    var zona = document.getElementById('zona-liquidacion');
    zona.innerHTML = '<div class="text-muted">Buscando...</div>';

    buscarVehiculoActivoPorPlaca(placa).then(function (vehiculo) {
      if (!vehiculo) {
        zona.innerHTML = '<div class="alert alert-warning">No hay ningun vehiculo activo con la placa ' + escapeHtml(normalizarPlaca(placa)) + '.</div>';
        return;
      }
      mostrarLiquidacion(zona, vehiculo);
    }).catch(function (err) {
      zona.innerHTML = '<div class="alert alert-danger">Error buscando la placa: ' + escapeHtml(err.message || '') + '</div>';
    });
  }
}

function nombreCliente(clienteId) {
  if (!clienteId) { return 'Visitante'; }
  var lista = estado.clientesPuntosCobro || [];
  for (var i = 0; i < lista.length; i++) {
    if (lista[i].id === clienteId) { return lista[i].nombre; }
  }
  return 'Visitante';
}

function mostrarLiquidacion(zona, vehiculo) {
  var fechaSalida = new Date();
  var liquidacion = previsualizarLiquidacion(vehiculo, estado.tarifas, fechaSalida);
  var metodos = (estado.configuracion && estado.configuracion.metodosPago) || ['Efectivo'];

  zona.innerHTML =
    '<div class="card">' +
      '<div class="card-header">Detalle de la liquidacion</div>' +
      '<div class="card-body">' +
        '<div class="row mb-3">' +
          '<div class="col-6 col-md-3"><div class="text-muted small">Placa</div><div class="fw-bold">' + escapeHtml(vehiculo.placaOriginal || vehiculo.placa) + '</div></div>' +
          '<div class="col-6 col-md-3"><div class="text-muted small">Tipo</div><div class="fw-bold">' + (vehiculo.tipoVehiculo === 'moto' ? 'Moto' : 'Carro') + '</div></div>' +
          '<div class="col-6 col-md-3"><div class="text-muted small">Ingreso</div><div class="fw-bold">' + new Date(vehiculo.fechaHoraIngreso).toLocaleString('es-CO') + '</div></div>' +
          '<div class="col-6 col-md-3"><div class="text-muted small">Salida</div><div class="fw-bold">' + fechaSalida.toLocaleString('es-CO') + '</div></div>' +
        '</div>' +
        '<table class="table table-sm">' +
          '<tbody>' +
            '<tr><td>Tiempo total de permanencia</td><td class="text-end">' + formatDuracion(liquidacion.totalMinutos) + '</td></tr>' +
            '<tr><td>Minutos diurnos / horas cobradas</td><td class="text-end">' + liquidacion.minutosDiurnos + ' min -> ' + liquidacion.horasDiurnasCobradas + ' hora(s) x ' + formatCOP(liquidacion.tarifaHoraAplicada) + '</td></tr>' +
            '<tr><td>Ventanas nocturnas aplicadas</td><td class="text-end">' + liquidacion.ventanasNocturnasTocadas + ' x ' + formatCOP(liquidacion.tarifaNocturnaAplicada) + '</td></tr>' +
            '<tr class="table-light"><td><strong>Valor diurno</strong></td><td class="text-end">' + formatCOP(liquidacion.valorDiurno) + '</td></tr>' +
            '<tr class="table-light"><td><strong>Valor nocturno</strong></td><td class="text-end">' + formatCOP(liquidacion.valorNocturno) + '</td></tr>' +
            '<tr class="table-dark"><td><strong>VALOR TOTAL A PAGAR</strong></td><td class="text-end fs-5"><strong id="valor-total-mostrado">' + formatCOP(liquidacion.valorTotal) + '</strong></td></tr>' +
          '</tbody>' +
        '</table>' +

        '<div class="row g-3">' +
          '<div class="col-md-6">' +
            '<label class="form-label">Medio de pago</label>' +
            '<select class="form-select" id="select-medio-pago">' +
              metodos.map(function (m) { return '<option value="' + escapeHtml(m) + '">' + escapeHtml(m) + '</option>'; }).join('') +
            '</select>' +
          '</div>' +
          '<div class="col-md-6" id="zona-descuento">' +
            (esAdministrador()
              ? '<label class="form-label">Descuento / ajuste (opcional, requiere motivo)</label><input type="number" min="0" class="form-control" id="input-descuento" placeholder="0">'
              : '<div class="form-text mt-4">Los descuentos o ajustes solo pueden ser autorizados por un administrador.</div>') +
          '</div>' +
        '</div>' +

        '<div id="salida-error" class="alert alert-danger d-none mt-3 py-2"></div>' +

        '<div class="d-flex gap-2 mt-3">' +
          '<button class="btn btn-success btn-lg flex-grow-1" id="btn-confirmar-pago"><i class="fa-solid fa-check"></i> Confirmar pago e imprimir recibo</button>' +
        '</div>' +
      '</div>' +
    '</div>';

  var inputDescuento = document.getElementById('input-descuento');
  if (inputDescuento) {
    inputDescuento.addEventListener('input', function () {
      var descuento = parseInt(inputDescuento.value, 10) || 0;
      var nuevoTotal = Math.max(0, liquidacion.valorTotal - descuento);
      document.getElementById('valor-total-mostrado').textContent = formatCOP(nuevoTotal);
    });
  }

  document.getElementById('btn-confirmar-pago').addEventListener('click', function () {
    procesarPago(vehiculo, liquidacion, fechaSalida);
  });
}

function procesarPago(vehiculo, liquidacion, fechaSalida) {
  var errorBox = document.getElementById('salida-error');
  errorBox.classList.add('d-none');
  var medioPago = document.getElementById('select-medio-pago').value;
  var inputDescuento = document.getElementById('input-descuento');
  var valorDescuento = inputDescuento ? (parseInt(inputDescuento.value, 10) || 0) : 0;
  var valorFinal = Math.max(0, liquidacion.valorTotal - valorDescuento);

  var btn = document.getElementById('btn-confirmar-pago');

  var pasoMotivo = Promise.resolve(null);
  if (valorDescuento > 0) {
    pasoMotivo = pedirTextoObligatorio('Motivo del descuento/ajuste', 'Explica por que se aplica este descuento de ' + formatCOP(valorDescuento));
  }

  pasoMotivo.then(function (motivo) {
    if (valorDescuento > 0 && !motivo) {
      throw Object.assign(new Error('CANCELADO'), { cancelado: true });
    }

    return confirmar('Confirmar pago', 'Se cobrara ' + formatCOP(valorFinal) + ' por ' + medioPago + '. ¿Continuar?').then(function (ok) {
      if (!ok) { throw Object.assign(new Error('CANCELADO'), { cancelado: true }); }
      return obtenerTurnoAbierto();
    }).then(function (turno) {
      if (!turno) {
        throw new Error('No tienes un turno de caja abierto. Abre tu caja antes de cobrar.');
      }

      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Procesando...';

      return confirmarSalida(vehiculo, liquidacion, fechaSalida).then(function () {
        return registrarPago({
          historialId: vehiculo.historialId,
          placa: vehiculo.placa,
          valor: liquidacion.valorTotal,
          valorAjustado: valorDescuento > 0 ? valorFinal : null,
          medioPago: medioPago,
          turnoCajaId: turno.id,
          descuento: valorDescuento > 0 ? { valor: valorDescuento, motivo: motivo } : null
        });
      }).then(function (pago) {
        var config = estado.configuracion || {};
        return generarQRDataUrl(config, null).then(function () {
          var datosRecibo = {
            pagoId: pago.id,
            placa: vehiculo.placa,
            tipoVehiculo: vehiculo.tipoVehiculo,
            fechaHoraIngreso: vehiculo.fechaHoraIngreso,
            fechaHoraSalida: fechaSalida.toISOString(),
            liquidacion: liquidacion,
            valorFinal: valorFinal,
            descuento: valorDescuento > 0 ? { valor: valorDescuento, motivo: motivo } : null,
            medioPago: medioPago,
            nombreCliente: nombreCliente(vehiculo.clienteId),
            usuarioNombre: estado.usuarioPerfil ? estado.usuarioPerfil.nombre : '',
            configuracionSnapshot: config
          };
          return generarRecibo(datosRecibo).then(function (recibo) {
            datosRecibo.consecutivo = recibo.consecutivo;
            return generarQRDataUrl(config, recibo.consecutivo).then(function (qr) {
              datosRecibo.qrDataUrl = qr;
              mostrarVistaPreviaEImprimir(datosRecibo);
            });
          });
        });
      });
    });
  }).catch(function (err) {
    if (err && err.cancelado) { return; }
    console.error(err);
    errorBox.textContent = err.message || 'No se pudo procesar el pago.';
    errorBox.classList.remove('d-none');
  }).finally(function () {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-check"></i> Confirmar pago e imprimir recibo';
  });
}

function mostrarVistaPreviaEImprimir(datosRecibo) {
  var zona = document.getElementById('zona-liquidacion');
  var anchoSeleccionado = (estado.configuracion && estado.configuracion.anchoImpresora) || '58mm';
  var htmlRecibo = construirHtmlRecibo(datosRecibo, anchoSeleccionado);

  zona.innerHTML =
    '<div class="alert alert-success"><i class="fa-solid fa-circle-check"></i> Pago registrado y recibo No. ' + datosRecibo.consecutivo + ' generado.</div>' +
    '<div class="d-flex gap-2 mb-3">' +
      '<button class="btn btn-outline-primary" id="btn-imprimir-58"><i class="fa-solid fa-print"></i> Imprimir (58mm)</button>' +
      '<button class="btn btn-outline-primary" id="btn-imprimir-80"><i class="fa-solid fa-print"></i> Imprimir (80mm)</button>' +
      '<button class="btn btn-secondary" id="btn-nueva-salida"><i class="fa-solid fa-rotate-left"></i> Nueva salida</button>' +
    '</div>' +
    htmlRecibo;

  document.getElementById('btn-imprimir-58').addEventListener('click', function () { imprimirRecibo(datosRecibo, '58mm'); });
  document.getElementById('btn-imprimir-80').addEventListener('click', function () { imprimirRecibo(datosRecibo, '80mm'); });
  document.getElementById('btn-nueva-salida').addEventListener('click', function () { navegarA('salida'); window.location.reload(); });
}
