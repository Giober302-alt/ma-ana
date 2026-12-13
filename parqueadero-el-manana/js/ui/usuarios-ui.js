// ============================================================================
// PANTALLA: USUARIOS (solo administrador)
// ============================================================================
import { escapeHtml, alertaError, alertaExito, confirmar } from '../core/utils.js';
import { listarUsuarios, crearUsuario, desactivarUsuario, reactivarUsuario, actualizarUsuario, restablecerContrasena, ROLES_VALIDOS } from '../data/usuarios.js';

export function render(contenedor) {
  contenedor.innerHTML =
    '<h4 class="mb-3"><i class="fa-solid fa-users-gear"></i> Usuarios</h4>' +
    '<div class="row g-3">' +
      '<div class="col-lg-5">' +
        '<div class="card">' +
          '<div class="card-header">Crear usuario</div>' +
          '<div class="card-body">' +
            '<form id="form-nuevo-usuario">' +
              '<div class="mb-2"><label class="form-label">Nombre completo</label><input type="text" class="form-control" id="nu-nombre" required></div>' +
              '<div class="mb-2"><label class="form-label">Correo electronico</label><input type="email" class="form-control" id="nu-email" required></div>' +
              '<div class="mb-2"><label class="form-label">Contrasena temporal</label><input type="text" class="form-control" id="nu-password" minlength="8" required></div>' +
              '<div class="mb-2"><label class="form-label">Rol</label>' +
                '<select class="form-select" id="nu-rol">' +
                  ROLES_VALIDOS.map(function (r) { return '<option value="' + r + '">' + r.charAt(0).toUpperCase() + r.slice(1) + '</option>'; }).join('') +
                '</select>' +
              '</div>' +
              '<button type="submit" class="btn btn-primary w-100"><i class="fa-solid fa-user-plus"></i> Crear usuario</button>' +
            '</form>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="col-lg-7">' +
        '<div class="card">' +
          '<div class="card-header">Usuarios registrados</div>' +
          '<div class="table-responsive"><table class="table tabla-datos mb-0">' +
            '<thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th></th></tr></thead>' +
            '<tbody id="tabla-usuarios"><tr><td colspan="5" class="text-center py-3 text-muted">Cargando...</td></tr></tbody>' +
          '</table></div>' +
        '</div>' +
      '</div>' +
    '</div>';

  cargarTabla();

  document.getElementById('form-nuevo-usuario').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var btn = ev.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    crearUsuario({
      nombre: document.getElementById('nu-nombre').value.trim(),
      email: document.getElementById('nu-email').value.trim(),
      password: document.getElementById('nu-password').value,
      rol: document.getElementById('nu-rol').value
    }).then(function () {
      alertaExito('Usuario creado', 'El usuario fue creado correctamente.');
      ev.target.reset();
      cargarTabla();
    }).catch(function (err) {
      alertaError('Error', traducirErrorAuth(err));
    }).finally(function () {
      btn.disabled = false;
    });
  });
}

function traducirErrorAuth(err) {
  var codigo = err && err.code;
  if (codigo === 'auth/email-already-in-use') { return 'Ese correo ya esta registrado.'; }
  if (codigo === 'auth/weak-password') { return 'La contrasena es muy corta (minimo 8 caracteres).'; }
  if (codigo === 'auth/invalid-email') { return 'El correo no es valido.'; }
  return (err && err.message) || 'No se pudo crear el usuario.';
}

function cargarTabla() {
  var tbody = document.getElementById('tabla-usuarios');
  listarUsuarios().then(function (usuarios) {
    if (!usuarios.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">No hay usuarios aun.</td></tr>';
      return;
    }
    tbody.innerHTML = usuarios.map(function (u) {
      return '<tr>' +
        '<td>' + escapeHtml(u.nombre) + '</td>' +
        '<td>' + escapeHtml(u.email) + '</td>' +
        '<td><select class="form-select form-select-sm" data-cambiar-rol="' + u.id + '">' +
          ROLES_VALIDOS.map(function (r) { return '<option value="' + r + '"' + (r === u.rol ? ' selected' : '') + '>' + r + '</option>'; }).join('') +
        '</select></td>' +
        '<td>' + (u.activo === false ? '<span class="badge bg-secondary">Inactivo</span>' : '<span class="badge bg-success">Activo</span>') + '</td>' +
        '<td class="text-nowrap">' + (u.activo === false
          ? '<button class="btn btn-sm btn-outline-success" data-reactivar="' + u.id + '">Reactivar</button>'
          : '<button class="btn btn-sm btn-outline-danger" data-desactivar="' + u.id + '">Desactivar</button>') +
          ' <button class="btn btn-sm btn-outline-secondary" data-clave="' + u.id + '" title="Asignar contrasena nueva"><i class="fa-solid fa-key"></i></button>' +
        '</td></tr>';
    }).join('');

    tbody.querySelectorAll('[data-cambiar-rol]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var uid = sel.getAttribute('data-cambiar-rol');
        actualizarUsuario(uid, { rol: sel.value }).then(function () {
          alertaExito('Actualizado', 'Rol actualizado.');
        }).catch(function (err) { alertaError('Error', err.message); });
      });
    });
    tbody.querySelectorAll('[data-desactivar]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var uid = btn.getAttribute('data-desactivar');
        confirmar('Desactivar usuario', 'El usuario no podra iniciar sesion. ¿Continuar?').then(function (ok) {
          if (!ok) { return; }
          return desactivarUsuario(uid).then(cargarTabla);
        });
      });
    });
    tbody.querySelectorAll('[data-clave]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var uid = btn.getAttribute('data-clave');
        Swal.fire({
          title: 'Asignar contrasena nueva',
          input: 'text',
          inputLabel: 'Minimo 8 caracteres. Entreguela al usuario.',
          showCancelButton: true,
          confirmButtonText: 'Guardar',
          cancelButtonText: 'Cancelar',
          inputValidator: function (v) { if (!v || v.length < 8) { return 'Minimo 8 caracteres'; } }
        }).then(function (r) {
          if (!r.isConfirmed) { return; }
          return restablecerContrasena(uid, r.value).then(function () {
            alertaExito('Listo', 'La contrasena fue cambiada.');
          });
        }).catch(function (err) { alertaError('Error', traducirErrorAuth(err)); });
      });
    });
    tbody.querySelectorAll('[data-reactivar]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var uid = btn.getAttribute('data-reactivar');
        reactivarUsuario(uid).then(cargarTabla);
      });
    });
  });
}
