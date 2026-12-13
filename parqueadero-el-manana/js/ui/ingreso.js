// ============================================================================
// PANTALLA: REGISTRAR INGRESO
// ============================================================================
import { estado } from '../core/state.js';
import { validarPlaca, normalizarPlaca, alertaError, alertaExito, escapeHtml } from '../core/utils.js';
import { registrarIngreso, buscarVehiculoActivoPorPlaca } from '../data/vehiculos.js';
import { navegarA } from '../core/router.js';

export function render(contenedor) {
  var clientes = estado.clientesPuntosCobro || [];
  var opcionesCliente = '<option value="">(Ninguno / visitante)</option>' +
    clientes.filter(function (c) { return c.activo !== false; }).map(function (c) {
      return '<option value="' + c.id + '">' + escapeHtml(c.nombre) + '</option>';
    }).join('');

  contenedor.innerHTML =
    '<h4 class="mb-3"><i class="fa-solid fa-square-parking"></i> Registrar ingreso</h4>' +
    '<div class="card" style="max-width:640px;">' +
      '<div class="card-body">' +
        '<form id="form-ingreso">' +
          '<div class="mb-3">' +
            '<label class="form-label">Tipo de vehiculo</label>' +
            '<div class="btn-group w-100" role="group">' +
              '<input type="radio" class="btn-check" name="tipoVehiculo" id="tipo-carro" value="carro" checked>' +
              '<label class="btn btn-outline-primary" for="tipo-carro"><i class="fa-solid fa-car"></i> Carro</label>' +
              '<input type="radio" class="btn-check" name="tipoVehiculo" id="tipo-moto" value="moto">' +
              '<label class="btn btn-outline-primary" for="tipo-moto"><i class="fa-solid fa-motorcycle"></i> Moto</label>' +
            '</div>' +
          '</div>' +
          '<div class="mb-3">' +
            '<label class="form-label">Placa</label>' +
            '<input type="text" class="form-control form-control-lg text-uppercase" id="input-placa" placeholder="ABC123" required maxlength="8" style="letter-spacing:2px;">' +
            '<div class="form-text">Carro: 3 letras + 3 numeros. Moto: 3 letras + 2 numeros + 1 letra.</div>' +
          '</div>' +
          '<div class="mb-3">' +
            '<label class="form-label">Espacio / bahia (opcional)</label>' +
            '<input type="text" class="form-control" id="input-espacio">' +
          '</div>' +
          '<div class="mb-3">' +
            '<label class="form-label">Casa / Cliente / Punto de cobro</label>' +
            '<select class="form-select" id="select-cliente">' + opcionesCliente + '</select>' +
          '</div>' +
          '<div class="mb-3">' +
            '<label class="form-label">Observaciones</label>' +
            '<textarea class="form-control" id="input-observaciones" rows="2"></textarea>' +
          '</div>' +
          '<div id="ingreso-error" class="alert alert-danger d-none py-2"></div>' +
          '<button type="submit" class="btn btn-success btn-lg w-100" id="btn-registrar-ingreso">' +
            '<i class="fa-solid fa-check"></i> Registrar ingreso' +
          '</button>' +
        '</form>' +
      '</div>' +
    '</div>';

  var inputPlaca = document.getElementById('input-placa');
  inputPlaca.addEventListener('input', function () {
    var cursor = inputPlaca.selectionStart;
    inputPlaca.value = inputPlaca.value.toUpperCase();
    inputPlaca.setSelectionRange(cursor, cursor);
  });

  document.getElementById('form-ingreso').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var errorBox = document.getElementById('ingreso-error');
    errorBox.classList.add('d-none');

    var tipoVehiculo = document.querySelector('input[name="tipoVehiculo"]:checked').value;
    var placa = inputPlaca.value.trim();
    var espacio = document.getElementById('input-espacio').value.trim();
    var clienteId = document.getElementById('select-cliente').value || null;
    var observaciones = document.getElementById('input-observaciones').value.trim();

    if (!validarPlaca(placa, tipoVehiculo)) {
      errorBox.textContent = 'La placa no tiene un formato valido para ' + (tipoVehiculo === 'moto' ? 'moto (ABC12D)' : 'carro (ABC123)') + '.';
      errorBox.classList.remove('d-none');
      return;
    }

    var btn = document.getElementById('btn-registrar-ingreso');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Registrando...';

    buscarVehiculoActivoPorPlaca(placa).then(function (existente) {
      if (existente) {
        throw Object.assign(new Error('Ya existe un vehiculo activo con esa placa.'), { codigo: 'PLACA_YA_ACTIVA' });
      }
      return registrarIngreso({ placa: placa, tipoVehiculo: tipoVehiculo, espacio: espacio, clienteId: clienteId, observaciones: observaciones });
    }).then(function () {
      alertaExito('Ingreso registrado', 'Placa ' + normalizarPlaca(placa) + ' registrada correctamente.');
      navegarA('dashboard');
    }).catch(function (err) {
      console.error(err);
      errorBox.textContent = err.message || 'No se pudo registrar el ingreso.';
      errorBox.classList.remove('d-none');
    }).finally(function () {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-check"></i> Registrar ingreso';
    });
  });
}
