// ============================================================================
// PANTALLA: CAJA (apertura, movimientos, cierre)
// ============================================================================
import { estado } from '../core/state.js';
import { formatCOP, alertaError, alertaExito, confirmar } from '../core/utils.js';
import { obtenerTurnoAbierto, abrirTurno, registrarMovimientoCaja, listarMovimientosPorTurno, calcularValorEsperado, cerrarTurno } from '../data/caja.js';

export function render(contenedor) {
  contenedor.innerHTML = '<h4 class="mb-3"><i class="fa-solid fa-cash-register"></i> Caja</h4><div id="zona-caja">Cargando...</div>';
  cargarYMostrar();
}

function cargarYMostrar() {
  var zona = document.getElementById('zona-caja');
  obtenerTurnoAbierto().then(function (turno) {
    if (!turno) {
      mostrarApertura(zona);
    } else {
      mostrarTurnoAbierto(zona, turno);
    }
  });
}

function mostrarApertura(zona) {
  zona.innerHTML =
    '<div class="card" style="max-width:480px;">' +
      '<div class="card-body">' +
        '<p>No tienes un turno de caja abierto.</p>' +
        '<label class="form-label">Base inicial de caja</label>' +
        '<input type="number" min="0" class="form-control form-control-lg mb-3" id="input-base-inicial" placeholder="0">' +
        '<button class="btn btn-primary btn-lg w-100" id="btn-abrir-turno"><i class="fa-solid fa-door-open"></i> Abrir caja</button>' +
      '</div>' +
    '</div>';

  document.getElementById('btn-abrir-turno').addEventListener('click', function () {
    var base = parseInt(document.getElementById('input-base-inicial').value, 10) || 0;
    abrirTurno(base).then(function () {
      alertaExito('Caja abierta', 'Turno iniciado con base ' + formatCOP(base));
      cargarYMostrar();
    }).catch(function (err) {
      alertaError('Error', err.message || 'No se pudo abrir el turno.');
    });
  });
}

function mostrarTurnoAbierto(zona, turno) {
  zona.innerHTML =
    '<div class="row g-3 mb-3">' +
      '<div class="col-md-8">' +
        '<div class="card">' +
          '<div class="card-header">Turno abierto desde ' + new Date(turno.fechaHoraApertura).toLocaleString('es-CO') + '</div>' +
          '<div class="card-body" id="zona-resumen-turno">Calculando...</div>' +
        '</div>' +
      '</div>' +
      '<div class="col-md-4">' +
        '<div class="card">' +
          '<div class="card-header">Movimiento de caja</div>' +
          '<div class="card-body">' +
            '<div class="btn-group w-100 mb-2">' +
              '<input type="radio" class="btn-check" name="tipoMov" id="mov-ingreso" value="ingreso" checked>' +
              '<label class="btn btn-outline-success" for="mov-ingreso">Ingreso</label>' +
              '<input type="radio" class="btn-check" name="tipoMov" id="mov-egreso" value="egreso">' +
              '<label class="btn btn-outline-danger" for="mov-egreso">Egreso</label>' +
            '</div>' +
            '<input type="number" min="0" class="form-control mb-2" id="input-valor-mov" placeholder="Valor">' +
            '<input type="text" class="form-control mb-2" id="input-concepto-mov" placeholder="Concepto (obligatorio)">' +
            '<button class="btn btn-secondary w-100" id="btn-registrar-mov"><i class="fa-solid fa-plus"></i> Registrar</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="card mb-3">' +
      '<div class="card-header">Movimientos del turno</div>' +
      '<div class="table-responsive"><table class="table tabla-datos mb-0">' +
        '<thead><tr><th>Fecha/hora</th><th>Tipo</th><th>Valor</th><th>Concepto</th><th>Usuario</th></tr></thead>' +
        '<tbody id="tabla-movimientos"><tr><td colspan="5" class="text-center text-muted py-2">Cargando...</td></tr></tbody>' +
      '</table></div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-header">Cierre de caja</div>' +
      '<div class="card-body">' +
        '<div class="row g-3 align-items-end">' +
          '<div class="col-md-3"><label class="form-label">Periodo</label>' +
            '<select class="form-select" id="select-periodo-cierre">' +
              '<option value="turno">Turno</option><option value="dia">Dia</option><option value="semana">Semana</option><option value="mes">Mes</option>' +
            '</select></div>' +
          '<div class="col-md-3"><label class="form-label">Valor contado (efectivo)</label><input type="number" min="0" class="form-control" id="input-valor-contado"></div>' +
          '<div class="col-md-4"><label class="form-label">Observaciones</label><input type="text" class="form-control" id="input-obs-cierre"></div>' +
          '<div class="col-md-2"><button class="btn btn-danger w-100" id="btn-cerrar-turno"><i class="fa-solid fa-lock"></i> Cerrar</button></div>' +
        '</div>' +
      '</div>' +
    '</div>';

  function refrescar() {
    calcularValorEsperado(turno).then(function (resumen) {
      document.getElementById('zona-resumen-turno').innerHTML =
        '<div class="row text-center">' +
          '<div class="col-4"><div class="text-muted small">Base inicial</div><div class="fw-bold">' + formatCOP(resumen.baseInicial) + '</div></div>' +
          '<div class="col-4"><div class="text-muted small">Recaudo efectivo</div><div class="fw-bold">' + formatCOP(resumen.recaudoEfectivo) + '</div></div>' +
          '<div class="col-4"><div class="text-muted small">Recaudo otros medios</div><div class="fw-bold">' + formatCOP(resumen.recaudoOtrosMedios) + '</div></div>' +
          '<div class="col-4"><div class="text-muted small">Ingresos de caja</div><div class="fw-bold text-success">+' + formatCOP(resumen.ingresosCaja) + '</div></div>' +
          '<div class="col-4"><div class="text-muted small">Egresos de caja</div><div class="fw-bold text-danger">-' + formatCOP(resumen.egresosCaja) + '</div></div>' +
          '<div class="col-4"><div class="text-muted small">Esperado en efectivo</div><div class="fw-bold fs-5">' + formatCOP(resumen.valorEsperadoEfectivo) + '</div></div>' +
        '</div>';

      var tbody = document.getElementById('tabla-movimientos');
      if (!resumen.movimientos.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-2">Sin movimientos aun.</td></tr>';
      } else {
        tbody.innerHTML = resumen.movimientos.map(function (m) {
          return '<tr><td>' + new Date(m.fechaHora).toLocaleString('es-CO') + '</td>' +
            '<td>' + (m.tipo === 'ingreso' ? '<span class="text-success">Ingreso</span>' : '<span class="text-danger">Egreso</span>') + '</td>' +
            '<td>' + formatCOP(m.valor) + '</td><td>' + m.concepto + '</td><td>' + m.usuarioNombre + '</td></tr>';
        }).join('');
      }
    });
  }
  refrescar();

  document.getElementById('btn-registrar-mov').addEventListener('click', function () {
    var tipo = document.querySelector('input[name="tipoMov"]:checked').value;
    var valor = parseInt(document.getElementById('input-valor-mov').value, 10) || 0;
    var concepto = document.getElementById('input-concepto-mov').value.trim();
    if (valor <= 0 || !concepto) {
      alertaError('Datos incompletos', 'Ingresa un valor mayor a 0 y un concepto.');
      return;
    }
    registrarMovimientoCaja(turno.id, tipo, valor, concepto).then(function () {
      document.getElementById('input-valor-mov').value = '';
      document.getElementById('input-concepto-mov').value = '';
      refrescar();
    });
  });

  document.getElementById('btn-cerrar-turno').addEventListener('click', function () {
    var valorContado = parseInt(document.getElementById('input-valor-contado').value, 10);
    if (isNaN(valorContado)) {
      alertaError('Falta el valor contado', 'Debes ingresar el valor contado fisicamente en caja.');
      return;
    }
    var observaciones = document.getElementById('input-obs-cierre').value.trim();
    var periodo = document.getElementById('select-periodo-cierre').value;

    confirmar('Cerrar caja', 'Esta accion cierra el turno actual. ¿Confirmas el cierre?').then(function (ok) {
      if (!ok) { return; }
      return cerrarTurno(turno, valorContado, observaciones, periodo).then(function (cierre) {
        var msg = cierre.diferencia === 0
          ? 'Cierre exitoso, caja cuadrada.'
          : 'Cierre registrado con una diferencia de ' + formatCOP(cierre.diferencia) + '.';
        alertaExito('Caja cerrada', msg);
        cargarYMostrar();
      });
    }).catch(function (err) {
      alertaError('Error', err.message || 'No se pudo cerrar la caja.');
    });
  });
}
