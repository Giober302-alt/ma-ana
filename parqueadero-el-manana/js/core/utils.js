// ============================================================================
// UTILIDADES GENERALES
// ============================================================================

// Formatea un numero como pesos colombianos: 1500 -> "$1.500"
export function formatCOP(valor) {
  var n = Math.round(Number(valor) || 0);
  var negativo = n < 0;
  if (negativo) { n = Math.abs(n); }
  var s = String(n);
  var out = '';
  var count = 0;
  for (var i = s.length - 1; i >= 0; i--) {
    out = s.charAt(i) + out;
    count++;
    if (count % 3 === 0 && i !== 0) {
      out = '.' + out;
    }
  }
  return (negativo ? '-$' : '$') + out;
}

// Dado un Date, devuelve "dd/mm/aaaa"
export function formatFecha(date) {
  var d = pad2(date.getDate());
  var m = pad2(date.getMonth() + 1);
  var y = date.getFullYear();
  return d + '/' + m + '/' + y;
}

// Dado un Date, devuelve "hh:mm a. m./p. m."
export function formatHora(date) {
  var h = date.getHours();
  var min = pad2(date.getMinutes());
  var sufijo = h >= 12 ? 'p. m.' : 'a. m.';
  var h12 = h % 12;
  if (h12 === 0) { h12 = 12; }
  return pad2(h12) + ':' + min + ' ' + sufijo;
}

// "dd/mm/aaaa hh:mm a. m."
export function formatFechaHora(date) {
  return formatFecha(date) + ' ' + formatHora(date);
}

// Para encabezados de recibo al estilo de la imagen de referencia:
// "07:20 PM 2026-12-07 LUN"
export function formatFechaHoraRecibo(date) {
  var dias = ['DOM', 'LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'];
  var h = date.getHours();
  var min = pad2(date.getMinutes());
  var sufijo = h >= 12 ? 'PM' : 'AM';
  var h12 = h % 12;
  if (h12 === 0) { h12 = 12; }
  var fechaIso = date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  var dia = dias[date.getDay()];
  return pad2(h12) + ':' + min + ' ' + sufijo + ' ' + fechaIso + ' ' + dia;
}

export function pad2(n) {
  n = String(n);
  return n.length < 2 ? '0' + n : n;
}

// Diferencia en minutos entre dos fechas (salida - ingreso)
export function diffMinutos(fechaIngreso, fechaSalida) {
  var ms = fechaSalida.getTime() - fechaIngreso.getTime();
  return Math.max(0, Math.round(ms / 60000));
}

// "0 Horas 56 Min" al estilo del recibo de referencia
export function formatDuracion(totalMinutos) {
  var horas = Math.floor(totalMinutos / 60);
  var minutos = totalMinutos % 60;
  return horas + ' Horas ' + minutos + ' Min';
}

// Validacion de placas colombianas.
// Carro: 3 letras + 3 numeros (ABC123)
// Moto : 3 letras + 2 numeros + 1 letra (ABC12D)
export function validarPlaca(placa, tipoVehiculo) {
  if (!placa) { return false; }
  var limpia = normalizarPlaca(placa);
  var regexCarro = /^[A-Z]{3}[0-9]{3}$/;
  var regexMoto = /^[A-Z]{3}[0-9]{2}[A-Z]$/;
  if (tipoVehiculo === 'moto') {
    return regexMoto.test(limpia);
  }
  if (tipoVehiculo === 'carro') {
    return regexCarro.test(limpia);
  }
  // si no se especifica tipo, aceptar cualquiera de los dos formatos
  return regexCarro.test(limpia) || regexMoto.test(limpia);
}

// Normaliza una placa a mayusculas sin espacios ni guiones, para comparar
// y usar como ID de documento ("IAP 81G" -> "IAP81G")
export function normalizarPlaca(placa) {
  return String(placa || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

// Genera un identificador simple unico (no requiere libreria externa)
export function nuevoId() {
  var fecha = Date.now().toString(36);
  var azar = Math.random().toString(36).slice(2, 10);
  return fecha + '-' + azar;
}

// Formatea un numero de consecutivo con ceros a la izquierda: 8267 -> "8,267"
// (estilo del recibo de referencia) y tambien una variante plana para guardar
export function formatConsecutivo(numero) {
  var s = String(numero);
  var out = '';
  var count = 0;
  for (var i = s.length - 1; i >= 0; i--) {
    out = s.charAt(i) + out;
    count++;
    if (count % 3 === 0 && i !== 0) {
      out = ',' + out;
    }
  }
  return out;
}

// Convierte "HH:MM" en minutos desde medianoche
export function horaAMinutos(horaStr) {
  var partes = String(horaStr).split(':');
  var h = parseInt(partes[0], 10) || 0;
  var m = parseInt(partes[1], 10) || 0;
  return h * 60 + m;
}

// Escapa texto para insertarlo de forma segura como HTML
export function escapeHtml(texto) {
  var div = document.createElement('div');
  div.textContent = texto == null ? '' : String(texto);
  return div.innerHTML;
}

// Muestra una alerta usando SweetAlert2 si esta disponible, si no usa alert()
export function alertaError(titulo, mensaje) {
  if (window.Swal) {
    window.Swal.fire({ icon: 'error', title: titulo, text: mensaje });
  } else {
    window.alert(titulo + ': ' + mensaje);
  }
}

export function alertaExito(titulo, mensaje) {
  if (window.Swal) {
    window.Swal.fire({ icon: 'success', title: titulo, text: mensaje, timer: 2200, showConfirmButton: false });
  } else {
    window.alert(titulo + ': ' + mensaje);
  }
}

export function confirmar(titulo, mensaje) {
  if (window.Swal) {
    return window.Swal.fire({
      icon: 'warning',
      title: titulo,
      text: mensaje,
      showCancelButton: true,
      confirmButtonText: 'Si, continuar',
      cancelButtonText: 'Cancelar'
    }).then(function (resultado) {
      return resultado.isConfirmed;
    });
  }
  return Promise.resolve(window.confirm(titulo + ': ' + mensaje));
}

// Pide un texto obligatorio (para observaciones de anulaciones/ajustes)
export function pedirTextoObligatorio(titulo, label) {
  if (window.Swal) {
    return window.Swal.fire({
      title: titulo,
      input: 'textarea',
      inputLabel: label,
      inputValidator: function (valor) {
        if (!valor || !valor.trim()) {
          return 'Este campo es obligatorio';
        }
      },
      showCancelButton: true,
      confirmButtonText: 'Continuar',
      cancelButtonText: 'Cancelar'
    }).then(function (resultado) {
      return resultado.isConfirmed ? resultado.value.trim() : null;
    });
  }
  var valor = window.prompt(titulo + ' - ' + label);
  return Promise.resolve(valor && valor.trim() ? valor.trim() : null);
}
