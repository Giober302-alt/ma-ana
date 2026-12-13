# Sistema de Administracion de Parqueadero (version local)

Sistema web para administrar un parqueadero de carros y motos: ingresos, salidas, liquidacion de
tarifas, recibos termicos, caja, informes y auditoria. Sitio 100% estatico (HTML + CSS +
JavaScript con modulos ES6 nativos): **sin Firebase, sin servidor, sin cuentas en la nube y sin
paso de build**. Los datos se guardan en el navegador del computador donde se usa.

## Como funciona

- Toda la informacion (vehiculos, pagos, recibos, caja, usuarios, configuracion y auditoria) se
  guarda en **IndexedDB**, la base de datos interna del navegador. Nada sale del equipo.
- Las contrasenas de los usuarios se guardan protegidas con PBKDF2-SHA256, nunca en texto plano.
- La sesion dura mientras la pestana este abierta; al cerrar el navegador hay que volver a ingresar.
- Bootstrap, Font Awesome, SweetAlert2, Chart.js, SheetJS, jsPDF y QRCode se cargan por CDN, asi que
  el computador necesita **internet** para abrir la app (los datos igual quedan en el equipo).

> **Importante:** los datos viven en **ese navegador de ese computador**. Otro computador, otro
> navegador, otro perfil o una ventana de incognito ven la app vacia. Si se borra el historial
> del navegador ("datos de sitios") o se dana el equipo, se pierden. Descargue una copia de
> seguridad todos los dias (ver mas abajo).

## 1. Usarla en el computador

Los navegadores no permiten abrir esta app con doble clic sobre `index.html` (bloquean los
modulos de JavaScript en `file://`). Se abre con un servidor local de una sola linea:

**Mac o Linux** (Terminal):
```
cd ruta/a/parqueadero-el-manana
python3 -m http.server 8080
```
**Windows** (PowerShell, con Python instalado desde python.org):
```
cd ruta\a\parqueadero-el-manana
py -m http.server 8080
```
Luego abra **http://localhost:8080** en Chrome o Edge. Deje la ventana de la terminal abierta
mientras usa la app; para apagarla, presione `Ctrl + C`.

Use siempre la misma direccion (`http://localhost:8080`) y el mismo navegador: si cambia el
puerto o el navegador, la app arranca vacia porque el navegador guarda los datos por direccion.

## 2. Primer ingreso

La primera vez, la pantalla de inicio pide crear el **usuario administrador** (nombre, correo y
contrasena de minimo 8 caracteres). Anote esos datos: con ellos entrara siempre. Despues, desde
**Usuarios**, el administrador crea a los operadores y usuarios de consulta.

Si un usuario olvida su contrasena, el administrador le asigna una nueva con el boton de la
llave en **Usuarios**. Si el unico administrador olvida la suya, no hay forma de recuperarla:
habria que restaurar una copia de seguridad cuya contrasena si recuerde.

## 3. Copia de seguridad (hagala todos los dias)

En **Configuracion > Copia de seguridad**:
- **Descargar copia de seguridad**: genera un archivo `.json` con todos los datos. Guardelo fuera
  del computador (USB, correo o nube).
- **Restaurar**: reemplaza todo lo del navegador por el contenido de una copia. Sirve tambien para
  pasar la app a otro computador.

El archivo de copia contiene datos de residentes y del negocio: no lo suba a GitHub ni lo comparta.

## 4. Subir el codigo a GitHub

GitHub solo guarda el **codigo**; los datos nunca se suben, porque viven en el navegador.

1. Cree un repositorio en GitHub (recomendado: **Private**).
2. Suba la carpeta con GitHub Desktop (*File > Add local repository > Publish repository*) o con:
   ```
   git init
   git add .
   git commit -m "Version local sin Firebase"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
   git push -u origin main
   ```

**Opcional: abrirla desde GitHub Pages.** Como es un sitio estatico, tambien funciona publicada en
GitHub Pages (*Settings > Pages > Deploy from a branch > main / root*). Tenga en cuenta que:
- En cuentas gratuitas, GitHub Pages exige que el repositorio sea **publico** (el codigo queda
  visible; los datos no, porque siguen en cada navegador).
- Cada computador o celular que abra el link tendra **su propia base de datos separada**: no se
  comparten los datos entre equipos. Para un solo computador de caja, esto no es un problema.

## 5. Configurar la impresora termica

1. Conecte la impresora termica (58mm o 80mm) a la computadora de la caja como impresora normal
   del sistema operativo.
2. En **Configuracion > Datos del parqueadero**, defina el "Ancho de impresora termica por
   defecto" como `58mm` u `80mm`.
3. Al confirmar un pago en **Registrar salida**, use los botones **Imprimir (58mm)** o
   **Imprimir (80mm)**. En el dialogo del navegador elija la impresora termica y desactive
   encabezados/pies de pagina y margenes.
4. Puede reimprimir cualquier recibo desde **Recibos emitidos**.

---

## Roles y permisos

| Rol | Puede |
|---|---|
| **Administrador** | Todo: configurar tarifas/datos del negocio, crear y administrar usuarios, autorizar descuentos/anulaciones/ajustes, corregir registros, cerrar caja, ver todos los informes y la auditoria. |
| **Operador / Cajero** | Registrar ingresos y salidas, cobrar, abrir y cerrar su propio turno de caja, imprimir recibos, ver informes. NO puede autorizar descuentos/anulaciones, ni tocar usuarios/tarifas/configuracion. |
| **Consulta** | Solo puede ver informes. No puede registrar ni modificar nada. |

Cada accion relevante (login, logout, ingreso, salida, pago, anulacion, ajuste, apertura/cierre de
caja, cambios de configuracion/tarifas/usuarios) queda registrada en **Auditoria** con usuario,
fecha/hora y detalle, y la app no tiene ninguna opcion para editar o borrar esos registros, ni siquiera para el
administrador.

## Manual breve — Operador

1. Inicia sesion con tu correo y contrasena (los crea el administrador en **Usuarios**).
2. Si es tu primer movimiento del dia, ve a **Caja > Abrir caja** y registra la base inicial.
3. Para un vehiculo que entra: **Registrar ingreso**, elige carro o moto, escribe la placa,
   opcionalmente el espacio y la casa/cliente.
4. Para un vehiculo que sale: **Registrar salida**, busca la placa, revisa el detalle de la
   liquidacion que se muestra, elige el medio de pago y confirma. El recibo se genera e imprime
   automaticamente.
5. Al final del turno: **Caja > Cerrar**, cuenta el efectivo fisico y escribe el valor contado;
   el sistema te muestra la diferencia si la hay.

## Manual breve — Administrador

Ademas de todo lo anterior:
- **Configuracion**: datos del parqueadero (nombre, NIT, direccion, etc.) y tarifas.
- **Usuarios**: crear operadores/consultas, cambiar roles, desactivar usuarios y asignar una
  contrasena nueva (boton de la llave) si alguien la olvida.
- **Configuracion > Copia de seguridad**: descargar y restaurar todos los datos.
- **Casas / Clientes**: mantener el listado de casas/clientes/puntos de cobro.
- **Informes**: los 12 informes del encargo, con exportacion a Excel y PDF.
- **Auditoria**: historial completo de acciones de todos los usuarios.
- Autorizar descuentos/ajustes/anulaciones (solo el administrador ve esa opcion en Registrar
  salida y en el detalle de pagos).

---

## Regla de tarifa nocturna que cruza con horario diurno (LEER ANTES DE OPERAR)

El encargo original pide explicitamente que esta regla "quede configurable y documentada antes de
poner el sistema en operacion", porque es una decision de negocio y no un hecho objetivo. La regla
implementada por defecto (variante `ventana_plena_mas_horas`, en
`js/core/tarifas-engine.js`) es:

> Cada noche que la estadia toque, aunque sea parcialmente, la ventana nocturna configurada (22:00
> a 05:59 por defecto), se cobra **una sola vez** la tarifa nocturna plena completa por esa noche.
> El tiempo que quede **fuera** de toda ventana nocturna se cobra aparte, por hora, con el minuto
> de gracia configurado.

Ejemplo: un carro entra a las 9:00 p.m. y sale a las 11:30 p.m. Toca la ventana nocturna desde las
22:00 hasta las 23:30 (90 minutos nocturnos) y tiene 60 minutos diurnos (21:00 a 22:00). Se cobra:
1 tarifa nocturna plena ($6.000) + 1 hora diurna ($1.500) = **$7.500**.

**Esto es una decision de diseno que Giova / el administrador del conjunto debe validar antes de
usar el sistema en produccion.** Otras variantes razonables existen (por ejemplo, no cobrar tarifa
nocturna si la estadia dentro de esa ventana es muy corta, o prorratear por minutos en vez de
cobrar la tarifa plena completa). Si se decide otra regla, hay que ajustar la funcion
`calcularLiquidacion()` en `js/core/tarifas-engine.js` (esta aislada del resto del sistema
precisamente para que ese cambio sea sencillo y no afecte nada mas) y correr de nuevo las pruebas
de `tests/tarifa-engine.test.html`.

La regla de hora + minutos de gracia (no nocturna) SI quedo validada contra el recibo real que
Giova compartio como referencia (moto, 56 minutos, $1.500) y coincide exactamente.

## Pruebas realizadas

- `tests/tarifa-engine.test.html`: 12 casos del motor de liquidacion. Con la app abierta en
  `http://localhost:8080`, abra `http://localhost:8080/tests/tarifa-engine.test.html`. Todos pasan.
- Flujo completo probado en Chrome: creacion del primer administrador, apertura de caja, ingreso,
  bloqueo de placa duplicada, salida con pago y recibo, persistencia tras recargar, creacion de un
  operador sin cerrar la sesion del administrador, cambio de contrasena, permisos por rol,
  descarga de la copia de seguridad (sin contrasenas legibles) y restauracion en un navegador
  limpio.

## Datos de prueba

Solo para practicar, **nunca en el computador con datos reales**: abra
`http://localhost:8080/seed/seed-data.html` y haga clic en "Cargar datos de prueba". Crea casas de
ejemplo, la configuracion y tarifas por defecto y un registro de historial cerrado. Ejecutela una
sola vez (si la repite, se duplican los ejemplos).

---

## Decisiones tecnicas

1. **Sin Firebase**: `js/core/almacen-local.js` reemplaza a Firestore y a Firebase Authentication
   con IndexedDB y cuentas locales, exponiendo las mismas funciones (`doc`, `getDocs`, `query`,
   `runTransaction`, etc.); por eso el resto del codigo casi no cambio.
2. **Permisos**: se aplican en la interfaz segun el rol. Como no hay servidor, alguien con acceso
   al computador y conocimientos tecnicos podria leer o alterar los datos del navegador; proteja
   el equipo con contrasena y no deje la sesion abierta.
3. **Recibo termico**: replica el recibo de referencia con HTML/CSS para que funcione con
   cualquier impresora compatible con impresion desde navegador.
4. **Codigo QR del recibo**: opcional; solo se genera si se configura una "URL base para QR de
   consulta" en Configuracion.
5. **Regla de tarifa nocturna cruzada**: ver la seccion dedicada arriba; es la decision de negocio
   mas importante por validar antes de operar.

## Estructura del proyecto

```
index.html                    Pagina unica (SPA) con login y creacion del primer administrador
assets/css/styles.css         Estilos (incluye impresion termica)
js/app.js                     Arranque de la app, registro de pantallas y menu
js/core/almacen-local.js      Base de datos local (IndexedDB), cuentas y copias de seguridad
js/core/                      Motor de tarifas, sesion, router, estado, auditoria, utilidades
js/data/                      Operaciones de negocio (una funcion por operacion)
js/ui/                        Una pantalla por archivo (dashboard, ingreso, salida, caja, informes...)
seed/seed-data.html           Carga de datos de prueba
tests/tarifa-engine.test.html Pruebas del motor de liquidacion de tarifas
```
