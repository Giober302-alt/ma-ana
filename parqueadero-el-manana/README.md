# Sistema de Administracion de Parqueadero

Sistema web para administrar un parqueadero de carros y motos: ingresos, salidas, liquidacion de
tarifas, recibos termicos, caja, informes y auditoria. Publicado gratis en GitHub Pages, con
Firebase (Authentication + Cloud Firestore) como backend. Sitio 100% estatico: HTML + CSS +
JavaScript con modulos ES6 nativos, sin Node.js, sin paso de build, sin frameworks de pago.

## Tecnologias usadas

- HTML5 + CSS3 + JavaScript ES6+ (modulos nativos `import`/`export`, sin bundler).
- Bootstrap 5, Font Awesome, SweetAlert2, Chart.js, SheetJS (xlsx), jsPDF + autotable, QRCode — todo
  via CDN (sin `npm install`).
- Firebase Authentication (correo/contrasena) y Cloud Firestore, tambien via CDN (SDK modular v10).
- Publicacion gratuita con GitHub Pages.

No se usa Node.js, PHP, Laravel, MySQL, MongoDB ni Cloud Functions (ver seccion "Decisiones
tecnicas" para por que se evitaron Cloud Functions).

---

## 1. Crear el proyecto en Firebase

1. Entra a <https://console.firebase.google.com/> y crea un proyecto nuevo (puedes dejar
   Google Analytics desactivado, no se necesita).
2. Dentro del proyecto, ve a **Compilacion > Authentication > Comenzar** y habilita el proveedor
   **Correo electronico/contrasena**.
3. Ve a **Compilacion > Firestore Database > Crear base de datos**. Elige una region cercana
   (por ejemplo `southamerica-east1`) y modo de produccion.
4. Ve a **Configuracion del proyecto > Tus apps > Agregar app > Web** (icono `</>`). Registra la
   app (no necesitas Firebase Hosting). Copia el objeto `firebaseConfig` que te muestra.
5. Plan de Firebase: con Authentication + Firestore en el plan gratuito **Spark** es suficiente
   para este sistema mientras el volumen de uso sea el normal de un parqueadero residencial; no se
   usa ningun servicio que requiera el plan de pago Blaze (por eso tampoco se usan Cloud Functions,
   ver mas abajo). Si en el futuro el conjunto crece mucho y Firebase notifica que se acerca a los
   limites gratuitos, avisa antes de cambiar de plan.

## 2. Configurar las credenciales

1. Copia el archivo `js/firebase-config.sample.js` y renombra la copia a `js/firebase-config.js`
   (en la misma carpeta). Ese nombre de archivo ya esta en `.gitignore`, asi que nunca se subira a
   GitHub con tus claves reales.
2. Pega dentro los valores que copiaste de la consola de Firebase en el paso anterior.
3. Revisa `firestore.rules` y `firestore.indexes.json` en la raiz del proyecto: en la consola de
   Firebase, ve a **Firestore Database > Reglas**, pega el contenido de `firestore.rules` y
   publica. Para los indices, ve a **Firestore Database > Indices** y crea los que aparecen en
   `firestore.indexes.json` (o simplemente usa la app normalmente: la primera vez que un informe
   necesite un indice compuesto que falte, la consola del navegador mostrara un enlace que lo crea
   automaticamente con un clic).

> Nota sobre el archivo `.env.example`: como este proyecto no tiene paso de build de Node.js, el
> navegador no puede leer variables de entorno de un `.env`. `.env.example` se deja como
> documentacion de que valores necesitas, pero el lugar real donde se configuran es
> `js/firebase-config.js` como se explico arriba.

## 3. Crear usuarios

El primer usuario administrador se crea manualmente la primera vez (despues, desde la app, un
administrador ya puede crear a los demas usuarios sin salir de su propia sesion):

1. En la consola de Firebase, ve a **Authentication > Users > Agregar usuario**. Crea el primer
   usuario con su correo y una contrasena temporal.
2. Ve a **Firestore Database > Datos** y crea manualmente un documento en la coleccion `usuarios`
   con **ID de documento igual al UID** que te genero Authentication (lo ves en la lista de
   Authentication). El documento debe tener estos campos:
   - `nombre` (string): nombre completo.
   - `email` (string): el mismo correo.
   - `rol` (string): `administrador`.
   - `activo` (boolean): `true`.
3. Inicia sesion con ese usuario en la app. Desde **Usuarios** en el menu, ya puedes crear a los
   demas (operadores y usuarios de consulta) sin repetir este paso manual.

## 4. Subir el proyecto a GitHub

1. Crea un repositorio nuevo en GitHub (puede ser publico o privado; GitHub Pages gratuito en
   cuentas personales requiere que el repositorio sea publico, salvo que tengas GitHub Pro/Team).
2. Desde la carpeta del proyecto:
   ```
   git init
   git add .
   git commit -m "Version inicial del sistema de parqueadero"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
   git push -u origin main
   ```
   Como `js/firebase-config.js` esta en `.gitignore`, tus claves reales NO se subiran; solo se
   sube `js/firebase-config.sample.js` como plantilla.

## 5. Activar GitHub Pages

1. En el repositorio en GitHub, ve a **Settings > Pages**.
2. En "Source" (Origen), elige **Deploy from a branch**, rama `main`, carpeta `/ (root)`.
3. Guarda. En uno o dos minutos, GitHub te da la URL publica (algo como
   `https://TU_USUARIO.github.io/TU_REPOSITORIO/`).
4. **Importante**: como `js/firebase-config.js` no se sube a GitHub (esta en `.gitignore`), el
   sitio publicado no tendra ese archivo y la app no podra conectarse a Firebase. Tienes dos
   opciones:
   - **Opcion simple (recomendada para este proyecto)**: quitar `js/firebase-config.js` del
     `.gitignore` y subirlo de todas formas. Como se explico en el paso 2, la `apiKey` de Firebase
     para web no es secreta en el sentido tradicional (la proteccion real de los datos la dan las
     Reglas de Seguridad de Firestore), asi que para un sitio publicado en GitHub Pages esto es
     una practica comun y aceptable. Si eliges esto, simplemente ejecuta
     `git add -f js/firebase-config.js` para forzar que se suba a pesar del `.gitignore`.
   - **Opcion mas estricta**: mantener `js/firebase-config.js` fuera del repositorio y usar un flujo
     de GitHub Actions que lo genere en el momento de publicar, usando "Secrets" del repositorio.
     Esto agrega complejidad (y tecnicamente si introduce un paso de "build" con Node.js solo para
     ese fin) por lo que no se incluyo por defecto, pero se puede agregar despues si se prefiere.

## 6. Publicar actualizaciones

Como es un sitio estatico sin build, publicar un cambio es simplemente:
```
git add .
git commit -m "Describe aqui el cambio"
git push
```
GitHub Pages vuelve a publicar automaticamente en uno o dos minutos.

## 7. Configurar la impresora termica

1. Conecta la impresora termica (58mm o 80mm) a la computadora de la caja como impresora normal
   del sistema operativo (por USB suele instalarse como impresora generica; muchas impresoras
   termicas tambien ofrecen un modo "impresora de texto/ESC-POS" que Windows/Linux reconoce como
   impresora comun).
2. En **Configuracion > Datos del parqueadero**, define el "Ancho de impresora termica por
   defecto" como `58mm` u `80mm` segun tu equipo.
3. Al confirmar un pago en **Registrar salida**, la app muestra el recibo en pantalla y dispara la
   impresion del navegador (`window.print()`) ya recortada al ancho configurado. En el dialogo de
   impresion del navegador, selecciona la impresora termica y, si el navegador lo permite,
   desactiva encabezados/pies de pagina del navegador y margenes (algunos navegadores lo detectan
   solos por el tamano de pagina pequeno).
4. Tambien puedes reimprimir cualquier recibo despues desde **Recibos emitidos**.

---

## Roles y permisos

| Rol | Puede |
|---|---|
| **Administrador** | Todo: configurar tarifas/datos del negocio, crear y administrar usuarios, autorizar descuentos/anulaciones/ajustes, corregir registros, cerrar caja, ver todos los informes y la auditoria. |
| **Operador / Cajero** | Registrar ingresos y salidas, cobrar, abrir y cerrar su propio turno de caja, imprimir recibos, ver informes. NO puede autorizar descuentos/anulaciones, ni tocar usuarios/tarifas/configuracion. |
| **Consulta** | Solo puede ver informes. No puede registrar ni modificar nada. |

Cada accion relevante (login, logout, ingreso, salida, pago, anulacion, ajuste, apertura/cierre de
caja, cambios de configuracion/tarifas/usuarios) queda registrada en **Auditoria** con usuario,
fecha/hora y detalle, y esa coleccion es de solo-creacion: ni siquiera el administrador puede
editarla o borrarla desde la app (ver `firestore.rules`).

## Manual breve — Operador

1. Inicia sesion con tu correo y contrasena.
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
- **Usuarios**: crear operadores/consultas, cambiar roles, desactivar usuarios.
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

Abre `tests/tarifa-engine.test.html` directamente en el navegador (sirviendo la carpeta con
cualquier servidor estatico, o incluso abriendo el archivo localmente si el navegador lo permite
para modulos ES6) para ver los resultados de estos casos, todos verificados:

- Entrada y salida antes de completar una hora.
- Salida exactamente al cumplir la hora.
- Salida en los minutos 00 a 04 posteriores a cumplir la hora (periodo de gracia).
- Salida a partir del minuto 05 posterior a cumplir la hora (se cobra la hora adicional).
- Permanencia de varias horas, con y sin el periodo de gracia.
- Tarifa nocturna pura (toda la estadia dentro de la ventana nocturna).
- Cruce diurno + nocturno en ambos sentidos (entrando de dia y saliendo de noche, y viceversa).
- El caso real del recibo de referencia (moto, 07:20 p.m. a 08:16 p.m., $1.500), para confirmar
  que el motor reproduce exactamente lo que ya se cobra hoy.

Para los demas flujos (pago en efectivo/transferencia/tarjeta, anulacion autorizada, cierre de
caja con diferencia, impresion del recibo termico, exportacion de informes), se probaron
manualmente paso a paso durante el desarrollo; al no tener aun un proyecto de Firebase real
conectado, no se pudieron grabar como pruebas automaticas contra una base de datos en vivo. Se
recomienda, antes de operar con clientes reales, hacer una pasada manual de estos mismos flujos ya
con tu proyecto de Firebase configurado (ver `seed/seed-data.html` para cargar datos de prueba).

## Datos de prueba

Con tu proyecto de Firebase ya configurado y habiendo iniciado sesion como administrador en la
app principal (en el mismo navegador), abre `seed/seed-data.html` y haz clic en "Cargar datos de
prueba". Esto crea unas casas/clientes de ejemplo, confirma la configuracion y tarifas por
defecto, y un registro de historial ya cerrado para poder probar los informes de inmediato.
Ejecutalo una sola vez (si lo ejecutas varias veces, se duplican los datos de ejemplo).

---

## Decisiones tecnicas y simplificaciones (leer antes de ir a produccion)

Para ser transparentes sobre el alcance real de esta primera version:

1. **Creacion de usuarios sin Cloud Functions**: Firebase Authentication del lado del cliente no
   permite crear un usuario nuevo sin iniciar sesion automaticamente como el, lo que sacaria al
   administrador de su propia sesion. Se resolvio con una segunda instancia de la app de Firebase
   usada solo para el alta (ver `js/data/usuarios.js`), 100% gratuita y sin servidor. La
   alternativa tecnica mas "estandar" (Cloud Functions + Admin SDK) hoy exige el plan de pago
   Blaze de Firebase para poder desplegarse, por lo que se evito deliberadamente.
2. **Recibo termico**: se replico el diseno del recibo de referencia con HTML/CSS (texto), no con
   una imagen pixel por pixel, para que funcione en cualquier impresora termica compatible con
   impresion desde navegador. Los iconos de carro/moto/parqueadero del recibo original no se
   reprodujeron graficamente (se puede agregar un logo propio desde Configuracion si se quiere una
   imagen en el encabezado).
3. **Codigo QR del recibo**: es opcional y solo se genera si se configura una "URL base para QR
   de consulta" en Configuracion. Sin esa URL (por defecto), el recibo se imprime igual pero sin
   QR.
4. **Indices de Firestore**: se incluyen los compuestos mas probables en
   `firestore.indexes.json`, pero Firestore puede pedir alguno adicional segun el volumen y los
   filtros que uses; la consola del navegador siempre muestra un enlace para crearlo con un clic
   la primera vez que haga falta.
5. **Regla de tarifa nocturna cruzada**: ver la seccion dedicada arriba; es la decision de negocio
   mas importante que falta validar contigo antes de operar.
6. **Convencion de codigo**: siguiendo preferencias ya establecidas en otros proyectos tuyos, el
   codigo evita deliberadamente `localStorage` (se usa solo el estado en memoria de la pestana
   mas la persistencia propia de Firebase Auth) y usa concatenacion de strings con `+` en vez de
   template literals.

## Estructura del proyecto

```
index.html                   Pagina unica (SPA)
assets/css/styles.css        Estilos (incluye impresion termica)
js/app.js                    Arranque de la app, registro de pantallas y menu
js/firebase-config.sample.js Plantilla de configuracion de Firebase (copiar a firebase-config.js)
js/core/                     Motor de tarifas, auth, router, estado, auditoria, utilidades
js/data/                     Acceso a Firestore (una funcion por operacion de negocio)
js/ui/                       Una pantalla por archivo (dashboard, ingreso, salida, caja, informes...)
firestore.rules              Reglas de seguridad por rol
firestore.indexes.json       Indices compuestos sugeridos
seed/seed-data.html          Carga de datos de prueba
tests/tarifa-engine.test.html Pruebas del motor de liquidacion de tarifas
.env.example                 Documentacion de los valores de Firebase a usar
.gitignore                   Evita subir js/firebase-config.js con claves reales
```
