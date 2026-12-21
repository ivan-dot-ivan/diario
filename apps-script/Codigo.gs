/**
 * Recibe las entradas de la app Diario y las guarda en el Drive de quien despliega el script:
 *   Mi unidad / <CARPETA> / diario-AAAA-MM.jsonl   (una entrada por línea, en JSON)
 *
 * Solo escribe: nadie puede leer nada a través de este script. Cada envío lleva una clave
 * que se guarda en las propiedades del script (no en el código).
 *
 * Puesta en marcha (una sola vez, en la cuenta de Google donde deben quedar los datos):
 *   1. script.google.com → Proyecto nuevo → pegar este fichero.
 *   2. Ajustar CARPETA y, si se quiere, las listas de medicación de abajo.
 *   3. Ejecutar crearClave() y aceptar los permisos.
 *   4. Implementar → Nueva implementación → Aplicación web:
 *        Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario.
 *   5. Ejecutar enlaceParaElMovil(): deja el enlace de configuración en la carpeta y en el
 *      registro. Abrirlo en el móvil configura la app de un toque. Después, borrar ese fichero.
 */

// Ruta dentro de Mi unidad, separada por '/'. Se crea si no existe.
var CARPETA = 'Salud/Diario';
// Dirección pública de la app (GitHub Pages).
var APP = 'https://ivan-dot-ivan.github.io/diario/';
// La «URL de la aplicación web» que da Implementar (acaba en /exec). Si se deja vacía, se intenta
// sacar sola, pero según la cuenta puede salir la de pruebas (/dev), que no vale.
var URL_WEB = '';
// Listas que el enlace de configuración precarga en la app. Se pueden cambiar luego en Ajustes.
var MEDICACION_DIARIA = [];
var MEDICACION_PUNTUAL = [];

function doPost(e) {
  var p;
  try { p = JSON.parse(e.postData.contents); } catch (x) { return salida({ ok: false, error: 'formato' }); }
  var clave = PropertiesService.getScriptProperties().getProperty('CLAVE');
  if (!clave || !p || p.clave !== clave) return salida({ ok: false, error: 'clave' });
  if (p.probar) return salida({ ok: true, probado: true });

  var lote = Array.isArray(p.entradas) ? p.entradas : [];
  var porMes = {};
  lote.forEach(function (en) {
    if (!en || typeof en.id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(en.fecha || '')) return;
    var mes = en.fecha.slice(0, 7);
    (porMes[mes] = porMes[mes] || []).push(en);
  });

  var cerrojo = LockService.getScriptLock();
  cerrojo.waitLock(30000);
  var ids = [];
  try {
    var carpeta = carpetaDestino();
    var ahora = new Date().toISOString();
    Object.keys(porMes).forEach(function (mes) {
      var nombre = 'diario-' + mes + '.jsonl';
      var it = carpeta.getFilesByName(nombre);
      var fichero = it.hasNext() ? it.next() : null;
      var mapa = {};
      if (fichero) {
        fichero.getBlob().getDataAsString('UTF-8').split('\n').forEach(function (l) {
          if (!l.trim()) return;
          try { var o = JSON.parse(l); if (o && o.id) mapa[o.id] = o; } catch (x) {}
        });
      }
      porMes[mes].forEach(function (en) {
        var previo = mapa[en.id];
        // Gana la versión editada más tarde (si llegara una más vieja, no pisa).
        if (!previo || String(en.editado || '') >= String(previo.editado || '')) {
          en.recibido = ahora;
          mapa[en.id] = en;
        }
        ids.push(en.id);
      });
      var texto = Object.keys(mapa).map(function (k) { return mapa[k]; })
        .sort(function (a, b) {
          var ka = a.fecha + (a.creado || '') + a.id, kb = b.fecha + (b.creado || '') + b.id;
          return ka < kb ? -1 : ka > kb ? 1 : 0;
        })
        .map(function (o) { return JSON.stringify(o); }).join('\n') + '\n';
      if (fichero) fichero.setContent(texto);
      else carpeta.createFile(nombre, texto, MimeType.PLAIN_TEXT);
    });
  } finally {
    cerrojo.releaseLock();
  }
  return salida({ ok: true, ids: ids });
}

function doGet() {
  return salida({ ok: true, app: 'diario' });
}

function salida(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function carpetaDestino() {
  var carpeta = DriveApp.getRootFolder();
  CARPETA.split('/').filter(String).forEach(function (n) {
    var it = carpeta.getFoldersByName(n);
    carpeta = it.hasNext() ? it.next() : carpeta.createFolder(n);
  });
  return carpeta;
}

/** Crea (o cambia) la clave. Si se cambia, hay que volver a configurar la app. */
function crearClave() {
  var c = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('CLAVE', c);
  carpetaDestino();   // pide el permiso de Drive ya, no en el primer envío
  Logger.log('Clave creada. Ahora: Implementar → Nueva implementación, y después enlaceParaElMovil().');
}

/** Deja el enlace de configuración en la carpeta (enlace-diario.txt) y en el registro. */
function enlaceParaElMovil() {
  var url = URL_WEB || ScriptApp.getService().getUrl();
  var clave = PropertiesService.getScriptProperties().getProperty('CLAVE');
  if (!clave) throw new Error('Falta ejecutar crearClave().');
  if (!url || !/\/exec$/.test(url)) {
    throw new Error('Copia en URL_WEB la «URL de la aplicación web» de Implementar → Gestionar implementaciones (acaba en /exec).');
  }
  var config = { url: url, clave: clave, diarios: MEDICACION_DIARIA, rescate: MEDICACION_PUNTUAL };
  var b64 = Utilities.base64EncodeWebSafe(JSON.stringify(config), Utilities.Charset.UTF_8).replace(/=+$/, '');
  var enlace = APP + '#config=' + b64;
  var carpeta = carpetaDestino();
  var it = carpeta.getFilesByName('enlace-diario.txt');
  while (it.hasNext()) it.next().setTrashed(true);
  carpeta.createFile('enlace-diario.txt', enlace + '\n', MimeType.PLAIN_TEXT);
  Logger.log(enlace);
}

// ---------------------------------------------------------------- recordatorio de la noche
// Cada noche, a la hora de abajo, mira si ese día ya hay parte de la noche en el Drive. Si
// no lo hay, manda un correo a la propia cuenta («Te falta el parte de la noche») con un
// botón que abre la app. El correo no lleva ningún dato. Se activa una vez con
// instalarRecordatorio() y se quita con quitarRecordatorio().
var HORA_RECORDATORIO = 22;   // 22:30, hora de Madrid
var MINUTO_RECORDATORIO = 30;
var ZONA = 'Europe/Madrid';

function instalarRecordatorio() {
  quitarRecordatorio();
  ScriptApp.newTrigger('recordatorio').timeBased().everyDays(1)
    .atHour(HORA_RECORDATORIO).nearMinute(MINUTO_RECORDATORIO).inTimezone(ZONA).create();
  Logger.log('Recordatorio activado: cada día hacia las ' + HORA_RECORDATORIO + ':' + MINUTO_RECORDATORIO +
    ' (Google lo lanza dentro de ese cuarto de hora), solo si falta el parte.');
}

function quitarRecordatorio() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'recordatorio') ScriptApp.deleteTrigger(t);
  });
}

function recordatorio() {
  var hoy = Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd');
  if (hayParte(hoy)) return;
  enviarRecordatorio(false);
}

/** Manda el correo ahora, haya parte o no, para ver cómo llega. */
function probarRecordatorio() {
  enviarRecordatorio(true);
  Logger.log('Correo de prueba enviado a tu propia cuenta.');
}

function hayParte(dia) {
  var it = carpetaDestino().getFilesByName('diario-' + dia.slice(0, 7) + '.jsonl');
  if (!it.hasNext()) return false;
  var ultimo = {};
  it.next().getBlob().getDataAsString('UTF-8').split('\n').forEach(function (l) {
    if (!l.trim()) return;
    try {
      var o = JSON.parse(l);
      if (o && o.id && (!ultimo[o.id] || String(o.editado || '') >= String(ultimo[o.id].editado || ''))) ultimo[o.id] = o;
    } catch (x) {}
  });
  return Object.keys(ultimo).some(function (k) {
    var o = ultimo[k];
    return o.tipo === 'noche' && o.fecha === dia && !o.borrado;
  });
}

function enviarRecordatorio(prueba) {
  var html =
    '<div style="font-family:Arial,sans-serif;font-size:16px;color:#1f2a28">' +
    '<p>Hoy aún no has hecho el parte de la noche. Son 30 segundos.</p>' +
    '<p><a href="' + APP + '" style="display:inline-block;background:#c8693a;color:#fff;text-decoration:none;' +
    'padding:14px 22px;border-radius:12px;font-weight:bold">🌙 Abrir el Diario</a></p>' +
    '<p style="color:#5f6b68;font-size:13px">Si ya lo has hecho, ignora este correo.</p></div>';
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: (prueba ? '(Prueba) ' : '') + '🌙 Te falta el parte de la noche',
    htmlBody: html,
    body: 'Hoy aún no has hecho el parte de la noche: ' + APP,
    name: 'Diario',
  });
}
