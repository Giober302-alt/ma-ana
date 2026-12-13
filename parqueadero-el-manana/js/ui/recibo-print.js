// ============================================================================
// GENERACION DEL RECIBO TERMICO (vista previa en pantalla + impresion)
// ============================================================================
// Replica, en la medida de lo posible con HTML/CSS puro (sin imagenes
// rasterizadas), el diseno del recibo fisico de referencia que Giova
// adjunto (parqueadero "Conjunto El Manana", formato de caja registradora
// SAP-Parking). Donde el recibo original mostraba el campo "Cajero", aqui se
// muestra en su lugar "Casa / Cliente", tal como lo pide el encargo. El
// nombre del usuario que atendio SI se incluye, pero en una linea aparte
// ("Atendido por"), porque el encargo tambien lo exige como campo
// obligatorio del recibo en la seccion de requisitos generales.
//
// Simplificacion consciente: el recibo de referencia trae iconos de
// parqueadero/carro/moto en la parte superior. Para una impresora termica
// 100% texto (lo mas compatible entre modelos de 58/80mm sin controladores
// especiales), esos iconos se reemplazan por el nombre del parqueadero en
// mayuscula y negrita. Si mas adelante se quiere fidelidad grafica exacta,
// se puede subir esos iconos como parte del "logo" en Configuracion, que si
// se imprime como imagen.
// ============================================================================
import { formatCOP, formatFechaHoraRecibo, formatDuracion, formatConsecutivo, escapeHtml } from '../core/utils.js';

function formatearPlacaVisual(placa) {
  var p = String(placa || '').toUpperCase();
  if (p.length >= 5) {
    return p.slice(0, 3) + ' ' + p.slice(3);
  }
  return p;
}

function detalleTarifaTexto(liquidacion) {
  var partes = [];
  if (liquidacion.ventanasNocturnasTocadas > 0) {
    partes.push(liquidacion.ventanasNocturnasTocadas + ' tarifa(s) nocturna(s) x ' + formatCOP(liquidacion.tarifaNocturnaAplicada));
  }
  if (liquidacion.horasDiurnasCobradas > 0) {
    partes.push(liquidacion.horasDiurnasCobradas + ' hora(s) x ' + formatCOP(liquidacion.tarifaHoraAplicada));
  }
  return partes.length ? partes.join(' + ') : 'Sin cobro';
}

// Construye el HTML de un recibo. `ancho` es '58mm' o '80mm'.
export function construirHtmlRecibo(datos, ancho) {
  var claseAncho = ancho === '80mm' ? 'ancho-80mm' : 'ancho-58mm';
  var config = datos.configuracionSnapshot || {};

  var logoHtml = config.logoUrl ? '<img class="logo" src="' + config.logoUrl + '" alt="logo">' : '';

  var html = '<div class="recibo-preview ' + claseAncho + '">' +
    logoHtml +
    '<div class="centro"><strong>' + escapeHtml((config.nombreParqueadero || 'PARQUEADERO').toUpperCase()) + '</strong></div>';

  if (config.nit) { html += '<div class="centro">NIT: ' + escapeHtml(config.nit) + '</div>'; }
  if (config.direccion) { html += '<div class="centro">' + escapeHtml(config.direccion) + '</div>'; }
  if (config.telefono) { html += '<div class="centro">CEL: ' + escapeHtml(config.telefono) + '</div>'; }

  html += '<div class="linea"></div>' +
    '<div class="centro"><strong>Recibo No: ' + formatConsecutivo(datos.consecutivo) + '</strong></div>' +
    '<div class="centro"><strong>Placa: ' + escapeHtml(formatearPlacaVisual(datos.placa)) + '</strong></div>' +
    '<div class="linea"></div>' +

    fila('Tarifa:', datos.tipoVehiculo === 'moto' ? 'MOTO' : 'CARRO') +
    fila('Entrada:', formatFechaHoraRecibo(new Date(datos.fechaHoraIngreso))) +
    fila('Salida:', formatFechaHoraRecibo(new Date(datos.fechaHoraSalida))) +
    fila('Tiempo:', formatDuracion(datos.liquidacion.totalMinutos)) +
    fila('Casa/Cliente:', datos.nombreCliente || 'Visitante') +
    fila('Atendido por:', datos.usuarioNombre || '-') +
    fila('Medio de Pago:', datos.medioPago) +
    '<div class="linea"></div>' +
    '<div style="font-size:0.85em;">Detalle tarifa: ' + detalleTarifaTexto(datos.liquidacion) + '</div>' +

    '<div class="total-banda"><span>TOTAL:</span><span>' + formatCOP(datos.valorFinal != null ? datos.valorFinal : datos.liquidacion.valorTotal) + '</span></div>';

  if (datos.descuento && datos.descuento.valor) {
    html += '<div style="font-size:0.8em;">Descuento aplicado: ' + formatCOP(datos.descuento.valor) + ' (' + escapeHtml(datos.descuento.motivo || '') + ')</div>';
  }

  html += '<div class="linea"></div>' +
    '<div class="centro">' + escapeHtml(config.piePagina || 'Gracias por su visita') + '</div>';

  if (datos.qrDataUrl) {
    html += '<img class="qr-recibo" src="' + datos.qrDataUrl + '" width="90" height="90">';
  }

  html += '<div class="centro" style="margin-top:4px;font-size:0.75em;">' + escapeHtml(config.piePaginaUrl || '') + '</div>';
  html += '</div>';

  return html;
}

function fila(etiqueta, valor) {
  return '<div class="fila"><span>' + etiqueta + '</span><span>' + escapeHtml(valor == null ? '' : String(valor)) + '</span></div>';
}

// Genera un codigo QR (data URL) que apunta a una URL de consulta del
// recibo, si config.qrConsultaBaseUrl esta definido. Usa la libreria
// "qrcode" cargada por CDN (window.QRCode). Si no esta disponible o no hay
// URL configurada, no falla: simplemente no se incluye QR en el recibo.
export function generarQRDataUrl(config, consecutivo) {
  if (!config || !config.qrConsultaBaseUrl || !window.QRCode) {
    return Promise.resolve(null);
  }
  var texto = config.qrConsultaBaseUrl.replace(/\/$/, '') + '/' + consecutivo;
  return new Promise(function (resolve) {
    window.QRCode.toDataURL(texto, { margin: 1, width: 180 }, function (err, url) {
      if (err) {
        console.warn('No se pudo generar el QR del recibo:', err);
        resolve(null);
        return;
      }
      resolve(url);
    });
  });
}

// Inserta el recibo en la zona de impresion y dispara window.print().
export function imprimirRecibo(datos, ancho) {
  var zona = document.getElementById('zona-impresion');
  zona.innerHTML = construirHtmlRecibo(datos, ancho);
  window.print();
}
