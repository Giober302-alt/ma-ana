// ============================================================================
// ALMACEN LOCAL (reemplaza a Firebase: sin servidor, sin cuentas en la nube)
// ============================================================================
// Todos los datos se guardan en el navegador del computador donde se usa la
// app, en IndexedDB (base de datos interna del navegador, con espacio de
// sobra para anos de registros). Nada sale del equipo.
//
// Este modulo expone las MISMAS funciones que usaba el codigo con Firestore
// (doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, collection,
// query, where, orderBy, limit, onSnapshot, runTransaction, ...) para que el
// resto de la aplicacion no tuviera que reescribirse.
//
// Usuarios y contrasenas: las cuentas se guardan en este mismo almacen, con
// la contrasena protegida con PBKDF2-SHA256 (nunca en texto plano). La sesion
// abierta se recuerda solo mientras la pestana este abierta
// (sessionStorage); al cerrar el navegador hay que volver a ingresar.
//
// IMPORTANTE: los datos viven en ESTE navegador de ESTE computador. Otro
// computador, otro navegador o una ventana de incognito ven una base vacia.
// Use "Configuracion > Copia de seguridad" para respaldar y restaurar.
// ============================================================================

var NOMBRE_BD = 'parqueadero-el-manana';
var VERSION_BD = 1;
var STORE = 'documentos';
var CLAVE_SESION = 'parqueadero-sesion-uid';
var COLECCION_CUENTAS = '_cuentas';
var ITERACIONES_PBKDF2 = 150000;

// ----------------------------------------------------------------------------
// Carga inicial: todo el contenido de IndexedDB pasa a memoria (lecturas
// instantaneas); cada escritura se guarda de inmediato en IndexedDB.
// ----------------------------------------------------------------------------
var memoria = {}; // { coleccion: { id: datos } }

function abrirBD() {
  return new Promise(function (resolve, reject) {
    var req = indexedDB.open(NOMBRE_BD, VERSION_BD);
    req.onupgradeneeded = function () {
      var bd = req.result;
      if (!bd.objectStoreNames.contains(STORE)) { bd.createObjectStore(STORE); }
    };
    req.onsuccess = function () { resolve(req.result); };
    req.onerror = function () { reject(req.error); };
  });
}

var bdPromesa = abrirBD();

var listo = bdPromesa.then(function (bd) {
  return new Promise(function (resolve, reject) {
    var tx = bd.transaction(STORE, 'readonly');
    var req = tx.objectStore(STORE).openCursor();
    req.onsuccess = function () {
      var cursor = req.result;
      if (cursor) {
        var clave = String(cursor.key);
        var sep = clave.indexOf('/');
        var col = clave.slice(0, sep);
        var id = clave.slice(sep + 1);
        if (!memoria[col]) { memoria[col] = {}; }
        memoria[col][id] = cursor.value;
        cursor.continue();
      } else {
        resolve();
      }
    };
    req.onerror = function () { reject(req.error); };
  });
});

function persistir(cambios) {
  // cambios: [{ col, id, datos }] (datos null = borrar)
  return bdPromesa.then(function (bd) {
    return new Promise(function (resolve, reject) {
      var tx = bd.transaction(STORE, 'readwrite');
      var store = tx.objectStore(STORE);
      cambios.forEach(function (c) {
        var clave = c.col + '/' + c.id;
        if (c.datos === null) { store.delete(clave); } else { store.put(c.datos, clave); }
      });
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
      tx.onabort = function () { reject(tx.error || new Error('Escritura cancelada')); };
    });
  });
}

function clonar(v) {
  return v == null ? v : JSON.parse(JSON.stringify(v));
}

function nuevoId() {
  var bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  var abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  var out = '';
  for (var i = 0; i < bytes.length; i++) { out += abc[bytes[i] % abc.length]; }
  return Date.now().toString(36) + out;
}

// ----------------------------------------------------------------------------
// Referencias, consultas e instantaneas (misma forma que Firestore)
// ----------------------------------------------------------------------------
export var db = { tipo: 'almacen-local' };
export var auth = { tipo: 'auth-local', currentUser: null };

export function collection(_db, nombre) {
  return { tipo: 'coleccion', col: nombre };
}

export function doc(base, col, id) {
  if (base && base.tipo === 'coleccion') {
    return { tipo: 'doc', col: base.col, id: col || nuevoId() };
  }
  return { tipo: 'doc', col: col, id: id };
}

export function where(campo, op, valor) { return { tipo: 'where', campo: campo, op: op, valor: valor }; }
export function orderBy(campo, dir) { return { tipo: 'orderBy', campo: campo, dir: dir || 'asc' }; }
export function limit(n) { return { tipo: 'limit', n: n }; }

export function query(coleccion) {
  var restricciones = Array.prototype.slice.call(arguments, 1);
  return { tipo: 'consulta', col: coleccion.col, restricciones: restricciones };
}

export function serverTimestamp() { return new Date().toISOString(); }
export var Timestamp = {
  now: function () { return new Date().toISOString(); },
  fromDate: function (d) { return d.toISOString(); }
};
export function increment(n) { return { __incremento: n }; }

function instantaneaDoc(ref, datos) {
  return {
    id: ref.id,
    ref: ref,
    exists: function () { return datos != null; },
    data: function () { return datos == null ? undefined : clonar(datos); }
  };
}

function instantaneaConsulta(lista) {
  return {
    docs: lista,
    size: lista.length,
    empty: lista.length === 0,
    forEach: function (fn) { lista.forEach(fn); }
  };
}

function cumple(valor, op, esperado) {
  switch (op) {
    case '==': return valor === esperado;
    case '!=': return valor !== esperado;
    case '<': return valor < esperado;
    case '<=': return valor <= esperado;
    case '>': return valor > esperado;
    case '>=': return valor >= esperado;
    case 'in': return esperado.indexOf(valor) !== -1;
    case 'array-contains': return Array.isArray(valor) && valor.indexOf(esperado) !== -1;
    default: throw new Error('Operador no soportado: ' + op);
  }
}

function ejecutarConsulta(q) {
  var col = q.tipo === 'coleccion' ? q.col : q.col;
  var restricciones = q.restricciones || [];
  var datos = memoria[col] || {};
  var filas = Object.keys(datos).map(function (id) { return { id: id, datos: datos[id] }; });

  restricciones.forEach(function (r) {
    if (r.tipo === 'where') {
      filas = filas.filter(function (f) { return cumple(f.datos[r.campo], r.op, r.valor); });
    }
  });
  var ordenes = restricciones.filter(function (r) { return r.tipo === 'orderBy'; });
  // Igual que Firestore: orderBy excluye documentos sin ese campo.
  ordenes.forEach(function (o) {
    filas = filas.filter(function (f) { return f.datos[o.campo] !== undefined && f.datos[o.campo] !== null; });
  });
  if (ordenes.length) {
    filas.sort(function (a, b) {
      for (var i = 0; i < ordenes.length; i++) {
        var o = ordenes[i];
        var va = a.datos[o.campo], vb = b.datos[o.campo];
        if (typeof va === 'string' && typeof vb === 'string') {
          var c = va.localeCompare(vb, 'es');
          if (c !== 0) { return o.dir === 'desc' ? -c : c; }
        } else if (va !== vb) {
          return (va < vb ? -1 : 1) * (o.dir === 'desc' ? -1 : 1);
        }
      }
      return 0;
    });
  }
  restricciones.forEach(function (r) {
    if (r.tipo === 'limit') { filas = filas.slice(0, r.n); }
  });
  return instantaneaConsulta(filas.map(function (f) {
    return instantaneaDoc({ tipo: 'doc', col: col, id: f.id }, f.datos);
  }));
}

// ----------------------------------------------------------------------------
// Suscripciones en "tiempo real" (dentro de la misma pestana)
// ----------------------------------------------------------------------------
var oyentes = [];

function notificarCambios(colecciones) {
  oyentes.slice().forEach(function (o) {
    if (colecciones.indexOf(o.consulta.col) !== -1) {
      try { o.alCambiar(ejecutarConsulta(o.consulta)); } catch (e) { console.error(e); }
    }
  });
}

export function onSnapshot(consulta, alCambiar, alError) {
  var oyente = { consulta: consulta, alCambiar: alCambiar };
  oyentes.push(oyente);
  listo.then(function () { alCambiar(ejecutarConsulta(consulta)); }).catch(function (e) { if (alError) { alError(e); } });
  return function () {
    var i = oyentes.indexOf(oyente);
    if (i !== -1) { oyentes.splice(i, 1); }
  };
}

// ----------------------------------------------------------------------------
// Lecturas y escrituras
// ----------------------------------------------------------------------------
function leer(ref) {
  return memoria[ref.col] ? memoria[ref.col][ref.id] : undefined;
}

function aplicarIncrementos(base, cambios) {
  var out = {};
  Object.keys(cambios).forEach(function (k) {
    var v = cambios[k];
    if (v && typeof v === 'object' && v.__incremento !== undefined) {
      out[k] = ((base && base[k]) || 0) + v.__incremento;
    } else {
      out[k] = clonar(v);
    }
  });
  return out;
}

function calcularSet(ref, datos, opciones) {
  var actual = leer(ref);
  if (opciones && opciones.merge && actual) {
    return Object.assign({}, actual, aplicarIncrementos(actual, datos));
  }
  return aplicarIncrementos(null, datos);
}

function escribir(cambios) {
  // Aplica en memoria de inmediato y guarda en disco.
  var cols = [];
  cambios.forEach(function (c) {
    if (!memoria[c.col]) { memoria[c.col] = {}; }
    if (c.datos === null) { delete memoria[c.col][c.id]; } else { memoria[c.col][c.id] = c.datos; }
    if (cols.indexOf(c.col) === -1) { cols.push(c.col); }
  });
  return persistir(cambios).then(function () { notificarCambios(cols); });
}

export function getDoc(ref) {
  return listo.then(function () { return instantaneaDoc(ref, leer(ref)); });
}

export function getDocs(consulta) {
  return listo.then(function () { return ejecutarConsulta(consulta); });
}

export function setDoc(ref, datos, opciones) {
  return listo.then(function () {
    return escribir([{ col: ref.col, id: ref.id, datos: calcularSet(ref, datos, opciones) }]);
  });
}

export function addDoc(coleccion, datos) {
  var ref = doc(coleccion);
  return setDoc(ref, datos).then(function () { return ref; });
}

export function updateDoc(ref, cambios) {
  return listo.then(function () {
    var actual = leer(ref);
    if (!actual) { throw new Error('No existe el documento ' + ref.col + '/' + ref.id); }
    return escribir([{ col: ref.col, id: ref.id, datos: Object.assign({}, actual, aplicarIncrementos(actual, cambios)) }]);
  });
}

export function deleteDoc(ref) {
  return listo.then(function () { return escribir([{ col: ref.col, id: ref.id, datos: null }]); });
}

// Transacciones: en un solo navegador no hay escrituras concurrentes de otro
// equipo, asi que basta con serializarlas y aplicar todo-o-nada.
var colaTransacciones = Promise.resolve();

export function runTransaction(_db, fn) {
  var resultado = colaTransacciones.then(function () {
    return listo.then(function () {
      var pendientes = [];
      var vista = {}; // lecturas dentro de la transaccion ven sus propias escrituras
      var tx = {
        get: function (ref) {
          var clave = ref.col + '/' + ref.id;
          var datos = vista.hasOwnProperty(clave) ? vista[clave] : leer(ref);
          return Promise.resolve(instantaneaDoc(ref, datos));
        },
        set: function (ref, datos, opciones) {
          var clave = ref.col + '/' + ref.id;
          var base = vista.hasOwnProperty(clave) ? vista[clave] : leer(ref);
          var nuevo = (opciones && opciones.merge && base) ? Object.assign({}, base, aplicarIncrementos(base, datos)) : aplicarIncrementos(null, datos);
          vista[clave] = nuevo;
          pendientes.push({ col: ref.col, id: ref.id, datos: nuevo });
          return tx;
        },
        update: function (ref, cambios) {
          var clave = ref.col + '/' + ref.id;
          var base = vista.hasOwnProperty(clave) ? vista[clave] : leer(ref);
          if (!base) { throw new Error('No existe el documento ' + clave); }
          var nuevo = Object.assign({}, base, aplicarIncrementos(base, cambios));
          vista[clave] = nuevo;
          pendientes.push({ col: ref.col, id: ref.id, datos: nuevo });
          return tx;
        },
        delete: function (ref) {
          vista[ref.col + '/' + ref.id] = null;
          pendientes.push({ col: ref.col, id: ref.id, datos: null });
          return tx;
        }
      };
      return Promise.resolve(fn(tx)).then(function (valor) {
        return escribir(pendientes).then(function () { return valor; });
      });
    });
  });
  colaTransacciones = resultado.catch(function () { /* la cola sigue aunque una falle */ });
  return resultado;
}

// ----------------------------------------------------------------------------
// Cuentas de usuario locales (reemplazan a Firebase Authentication)
// ----------------------------------------------------------------------------
function aHex(buffer) {
  return Array.prototype.map.call(new Uint8Array(buffer), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
}

function derivarClave(password, salHex) {
  if (!window.crypto || !crypto.subtle) {
    return Promise.reject(new Error('Este navegador no permite cifrar contrasenas aqui. Abra la app con http://localhost o desde GitHub Pages (https).'));
  }
  var sal = new Uint8Array(salHex.match(/.{2}/g).map(function (h) { return parseInt(h, 16); }));
  return crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
    .then(function (clave) {
      return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: sal, iterations: ITERACIONES_PBKDF2, hash: 'SHA-256' }, clave, 256);
    })
    .then(aHex);
}

function errorAuth(codigo, mensaje) {
  var e = new Error(mensaje);
  e.code = codigo;
  return e;
}

function normalizarEmail(email) { return String(email || '').trim().toLowerCase(); }

var MIN_PASSWORD = 8;

// Crea (o reemplaza la contrasena de) una cuenta. Devuelve el uid.
export function crearCuentaLocal(email, password, uidExistente) {
  email = normalizarEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { return Promise.reject(errorAuth('auth/invalid-email', 'Correo no valido')); }
  if (!password || password.length < MIN_PASSWORD) { return Promise.reject(errorAuth('auth/weak-password', 'Contrasena muy corta')); }
  return listo.then(function () {
    var existente = (memoria[COLECCION_CUENTAS] || {})[email];
    if (existente && !uidExistente) { throw errorAuth('auth/email-already-in-use', 'Correo ya registrado'); }
    var salBytes = new Uint8Array(16);
    crypto.getRandomValues(salBytes);
    var sal = aHex(salBytes);
    return derivarClave(password, sal).then(function (hash) {
      var uid = uidExistente || (existente && existente.uid) || nuevoId();
      return escribir([{ col: COLECCION_CUENTAS, id: email, datos: { uid: uid, sal: sal, hash: hash, iteraciones: ITERACIONES_PBKDF2 } }])
        .then(function () { return uid; });
    });
  });
}

export function cambiarContrasenaLocal(email, nuevaPassword) {
  email = normalizarEmail(email);
  return listo.then(function () {
    var cuenta = (memoria[COLECCION_CUENTAS] || {})[email];
    if (!cuenta) { throw errorAuth('auth/user-not-found', 'Cuenta no encontrada'); }
    return crearCuentaLocal(email, nuevaPassword, cuenta.uid);
  });
}

export function hayCuentas() {
  return listo.then(function () { return Object.keys(memoria[COLECCION_CUENTAS] || {}).length > 0; });
}

var oyentesAuth = [];

function emitirAuth() {
  oyentesAuth.slice().forEach(function (cb) {
    try { cb(auth.currentUser); } catch (e) { console.error(e); }
  });
}

function buscarCuentaPorUid(uid) {
  var cuentas = memoria[COLECCION_CUENTAS] || {};
  var email = Object.keys(cuentas).filter(function (e) { return cuentas[e].uid === uid; })[0];
  return email ? { uid: uid, email: email } : null;
}

export function signInWithEmailAndPassword(_auth, email, password) {
  email = normalizarEmail(email);
  return listo.then(function () {
    var cuenta = (memoria[COLECCION_CUENTAS] || {})[email];
    if (!cuenta) { throw errorAuth('auth/invalid-credential', 'Credenciales incorrectas'); }
    var salBytes = cuenta.sal;
    return derivarClave(password, salBytes).then(function (hash) {
      if (hash !== cuenta.hash) { throw errorAuth('auth/invalid-credential', 'Credenciales incorrectas'); }
      auth.currentUser = { uid: cuenta.uid, email: email };
      try { sessionStorage.setItem(CLAVE_SESION, cuenta.uid); } catch (e) { /* sin sessionStorage: sesion solo en memoria */ }
      emitirAuth();
      return { user: auth.currentUser };
    });
  });
}

export function signOut() {
  auth.currentUser = null;
  try { sessionStorage.removeItem(CLAVE_SESION); } catch (e) { /* ignorar */ }
  emitirAuth();
  return Promise.resolve();
}

export function onAuthStateChanged(_auth, cb) {
  oyentesAuth.push(cb);
  listo.then(function () {
    var uid = null;
    try { uid = sessionStorage.getItem(CLAVE_SESION); } catch (e) { /* ignorar */ }
    auth.currentUser = uid ? buscarCuentaPorUid(uid) : null;
    cb(auth.currentUser);
  });
  return function () {
    var i = oyentesAuth.indexOf(cb);
    if (i !== -1) { oyentesAuth.splice(i, 1); }
  };
}

// ----------------------------------------------------------------------------
// Copia de seguridad (exportar / restaurar todo el almacen)
// ----------------------------------------------------------------------------
export function exportarTodo() {
  return listo.then(function () {
    return { app: 'parqueadero-el-manana', version: 1, exportadoEn: new Date().toISOString(), datos: clonar(memoria) };
  });
}

export function restaurarTodo(copia) {
  if (!copia || copia.app !== 'parqueadero-el-manana' || !copia.datos || typeof copia.datos !== 'object') {
    return Promise.reject(new Error('El archivo no es una copia de seguridad de esta aplicacion.'));
  }
  if (!copia.datos[COLECCION_CUENTAS] || !Object.keys(copia.datos[COLECCION_CUENTAS]).length) {
    return Promise.reject(new Error('La copia no contiene usuarios; no se restaura para no dejarlo sin acceso.'));
  }
  return listo.then(function () { return bdPromesa; }).then(function (bd) {
    return new Promise(function (resolve, reject) {
      var tx = bd.transaction(STORE, 'readwrite');
      var store = tx.objectStore(STORE);
      store.clear();
      Object.keys(copia.datos).forEach(function (col) {
        Object.keys(copia.datos[col]).forEach(function (id) {
          store.put(copia.datos[col][id], col + '/' + id);
        });
      });
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
    });
  }).then(function () {
    memoria = clonar(copia.datos);
    notificarCambios(Object.keys(memoria));
  });
}
