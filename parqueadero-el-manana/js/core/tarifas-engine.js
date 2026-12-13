// ============================================================================
// MOTOR DE LIQUIDACION DE TARIFAS
// ============================================================================
// Esta es la pieza mas delicada del sistema: calcula cuanto debe pagar un
// vehiculo al salir. Esta aislada en este archivo (sin tocar el almacen de datos ni la
// interfaz) para poder probarla de forma independiente -> ver
// tests/tarifa-engine.test.html con los casos de prueba pedidos en el
// encargo.
//
// ----------------------------------------------------------------------------
// REGLA DE HORA + MINUTOS DE GRACIA
// ----------------------------------------------------------------------------
// "La siguiente hora se cobra a partir del minuto 05 posterior al
//  cumplimiento de la hora anterior."
// Es decir, con minutosGracia = 5:
//   - Si la estadia completa una hora exacta (minuto 00), se cobra esa hora.
//   - Minutos 00 a 04 posteriores a cada hora cumplida: NO se cobra hora
//     adicional (periodo de gracia).
//   - Minuto 05 en adelante: se cobra la hora adicional completa.
// Ejemplo del encargo: si el vehiculo completa una hora a las 10:00 a.m.,
// puede salir hasta las 10:04 a.m. sin pagar una hora adicional. Desde las
// 10:05 a.m. se cobra la siguiente hora.
//
// ----------------------------------------------------------------------------
// REGLA DE TARIFA NOCTURNA Y SU CRUCE CON LA TARIFA DIURNA (DECISION DE
// DISENO QUE DEBE VALIDAR EL ADMINISTRADOR ANTES DE OPERAR, tal como lo pide
// el encargo: "El sistema debe permitir definir claramente como se aplicara
// la tarifa nocturna cuando una estadia cruce el horario diurno y
// nocturno... debe quedar configurable y documentada").
//
// Algoritmo por defecto implementado aqui (id: "ventana_plena_mas_horas"):
//   1. Se construyen las "ventanas nocturnas" de cada noche involucrada en la
//      estadia: desde tarifas.nocturnaInicio (22:00 por defecto) hasta
//      tarifas.nocturnaFin (05:59 por defecto) del dia siguiente.
//   2. Por cada ventana nocturna que la estadia TOQUE (asi sea parcialmente),
//      se cobra UNA VEZ la tarifa nocturna plena completa (tarifas.tarifaNocturna,
//      $6.000 por defecto) -> por eso se llama "plena": cubre toda esa noche
//      sin importar cuantos minutos exactos se haya estado dentro de ella.
//   3. El tiempo de la estadia que queda FUERA de toda ventana nocturna
//      (la porcion diurna) se cobra aparte con la regla de hora + gracia
//      de arriba.
//   4. Total a pagar = (ventanas nocturnas tocadas x tarifa nocturna)
//                       + (horas diurnas cobradas x tarifa por hora segun
//                          tipo de vehiculo).
//
// Ejemplo: un carro entra a las 9:00 p.m. y sale a las 11:30 p.m. el mismo
// dia. Toca la ventana nocturna de esa noche (22:00 -> 05:59) desde las
// 22:00 hasta las 23:30 (90 min nocturnos) y tiene 60 min diurnos (21:00 a
// 22:00). Se cobra: 1 tarifa nocturna plena ($6.000) + 1 hora diurna
// ($1.500) = $7.500.
//
// Este algoritmo es la opcion mas simple y transparente de explicar a un
// cliente, pero ES UNA DECISION DE NEGOCIO, no un hecho objetivo: por
// ejemplo, podria preferirse en cambio NO cobrar tarifa nocturna si la
// estadia nocturna es muy corta (p. ej. menos de 1 hora dentro de la
// ventana), o prorratear. Por eso tarifas.reglaCruceNocturno queda guardado
// en la base de datos y visible en el panel de Configuracion > Tarifas,
// para que quede documentado cual variante esta activa, y en el futuro se
// puedan programar variantes adicionales si el administrador decide otra
// regla distinta a la de "ventana plena mas horas" aqui implementada.
// ============================================================================

export var REGLA_CRUCE_NOCTURNO_DEFECTO = 'ventana_plena_mas_horas';

export var TARIFAS_POR_DEFECTO = {
  tarifaHoraCarro: 1500,
  tarifaHoraMoto: 1500,
  minutosGracia: 5,
  tarifaNocturna: 6000,
  nocturnaInicio: '22:00',
  nocturnaFin: '05:59',
  reglaCruceNocturno: REGLA_CRUCE_NOCTURNO_DEFECTO
};

function horaAMinutosLocal(horaStr) {
  var partes = String(horaStr).split(':');
  var h = parseInt(partes[0], 10) || 0;
  var m = parseInt(partes[1], 10) || 0;
  return h * 60 + m;
}

// Calcula las horas cobradas (numero entero) dada una duracion en minutos,
// aplicando la regla de hora + minutos de gracia.
export function horasCobradasPorGracia(minutos, minutosGracia) {
  if (minutos <= 0) { return 0; }
  var horasCompletas = Math.floor(minutos / 60);
  var resto = minutos % 60;
  var horas = horasCompletas;
  if (resto >= minutosGracia) {
    horas = horasCompletas + 1;
  }
  if (horas < 1) { horas = 1; } // toda estadia > 0 min cobra minimo 1 hora
  return horas;
}

// Construye el listado de ventanas nocturnas candidatas que podrian solapar
// con el intervalo [inicio, fin]. Cada ventana es [desde, hasta] como Date.
function construirVentanasNocturnas(inicio, fin, nocturnaInicioStr, nocturnaFinStr) {
  var minInicioNocturna = horaAMinutosLocal(nocturnaInicioStr); // ej 22:00 -> 1320
  var minFinNocturna = horaAMinutosLocal(nocturnaFinStr); // ej 05:59 -> 359

  var unDia = 24 * 60 * 60 * 1000;
  var cursor = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
  cursor = new Date(cursor.getTime() - unDia); // un dia antes por seguridad
  var limite = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate() + 2);

  var ventanas = [];
  while (cursor.getTime() < limite.getTime()) {
    var desde = new Date(cursor.getTime() + minInicioNocturna * 60000);
    var hasta = new Date(cursor.getTime() + (24 * 60 + minFinNocturna + 1) * 60000); // +1 min para incluir el minuto 05:59 completo
    ventanas.push([desde, hasta]);
    cursor = new Date(cursor.getTime() + unDia);
  }
  return ventanas;
}

// ----------------------------------------------------------------------------
// Funcion principal: calcula la liquidacion completa de una estadia.
// ----------------------------------------------------------------------------
// Parametros:
//   fechaIngreso, fechaSalida : objetos Date
//   tipoVehiculo              : 'carro' | 'moto'
//   tarifas                   : objeto con la forma de TARIFAS_POR_DEFECTO
// Retorna un objeto con el detalle completo para mostrar al operador antes
// de confirmar el pago (ver spec: "Mostrar siempre al operador el detalle
// de la liquidacion antes de confirmar el pago").
export function calcularLiquidacion(fechaIngreso, fechaSalida, tipoVehiculo, tarifas) {
  tarifas = tarifas || TARIFAS_POR_DEFECTO;
  var totalMinutos = Math.max(0, Math.round((fechaSalida.getTime() - fechaIngreso.getTime()) / 60000));

  var ventanas = construirVentanasNocturnas(fechaIngreso, fechaSalida, tarifas.nocturnaInicio, tarifas.nocturnaFin);

  var minutosNocturnos = 0;
  var ventanasTocadas = [];
  for (var i = 0; i < ventanas.length; i++) {
    var desde = ventanas[i][0];
    var hasta = ventanas[i][1];
    var ini = fechaIngreso.getTime() > desde.getTime() ? fechaIngreso : desde;
    var fin = fechaSalida.getTime() < hasta.getTime() ? fechaSalida : hasta;
    var solapeMin = Math.round((fin.getTime() - ini.getTime()) / 60000);
    if (solapeMin > 0) {
      minutosNocturnos += solapeMin;
      ventanasTocadas.push({ desde: desde, hasta: hasta, minutos: solapeMin });
    }
  }

  var minutosDiurnos = Math.max(0, totalMinutos - minutosNocturnos);
  var horasDiurnasCobradas = horasCobradasPorGracia(minutosDiurnos, tarifas.minutosGracia);

  var tarifaHora = tipoVehiculo === 'moto' ? tarifas.tarifaHoraMoto : tarifas.tarifaHoraCarro;
  var valorDiurno = horasDiurnasCobradas * tarifaHora;
  var valorNocturno = ventanasTocadas.length * tarifas.tarifaNocturna;
  var valorTotal = valorDiurno + valorNocturno;

  return {
    totalMinutos: totalMinutos,
    minutosDiurnos: minutosDiurnos,
    minutosNocturnos: minutosNocturnos,
    horasDiurnasCobradas: horasDiurnasCobradas,
    ventanasNocturnasTocadas: ventanasTocadas.length,
    tarifaHoraAplicada: tarifaHora,
    tarifaNocturnaAplicada: tarifas.tarifaNocturna,
    valorDiurno: valorDiurno,
    valorNocturno: valorNocturno,
    valorTotal: valorTotal,
    reglaCruceNocturno: tarifas.reglaCruceNocturno || REGLA_CRUCE_NOCTURNO_DEFECTO,
    detalleVentanas: ventanasTocadas
  };
}
