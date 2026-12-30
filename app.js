/* Diario: registro diario de salud que guarda en el propio móvil y envía a Google Drive.
 *
 * - Todo se guarda primero en el móvil (localStorage). Funciona sin conexión.
 * - Cada entrada pendiente se envía al script de Google del usuario (Apps Script, en su propia
 *   cuenta), que la escribe en un fichero de su Drive. Si no hay conexión, se reintenta sola.
 * - Este código no lleva ningún dato: la dirección del script, la clave y las listas de
 *   medicación se configuran en el propio móvil (Ajustes o enlace de configuración).
 */
'use strict';

const VERSION = '1.7.0';
const K = { entradas: 'diario.entradas.v1', ajustes: 'diario.ajustes.v1' };

// Iconos de línea de Tabler Icons (MIT, © Paweł Kuna, https://tabler.io/icons).
const ICONOS = {
 "luna": "<path d=\"M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z\" />",
 "estrellas": "<path d=\"M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z\" /> <path d=\"M17 4a2 2 0 0 0 2 2a2 2 0 0 0 -2 2a2 2 0 0 0 -2 -2a2 2 0 0 0 2 -2\" /> <path d=\"M19 11h2m-1 -1v2\" />",
 "globo": "<path d=\"M14 8a2 2 0 0 0 -2 -2\" /> <path d=\"M6 8a6 6 0 1 1 12 0c0 4.97 -2.686 9 -6 9s-6 -4.03 -6 -9\" /> <path d=\"M12 17v1a2 2 0 0 1 -2 2h-3a2 2 0 0 0 -2 2\" />",
 "cabeza": "<path d=\"M15.5 13a3.5 3.5 0 0 0 -3.5 3.5v1a3.5 3.5 0 0 0 7 0v-1.8\" /> <path d=\"M8.5 13a3.5 3.5 0 0 1 3.5 3.5v1a3.5 3.5 0 0 1 -7 0v-1.8\" /> <path d=\"M17.5 16a3.5 3.5 0 0 0 0 -7h-.5\" /> <path d=\"M19 9.3v-2.8a3.5 3.5 0 0 0 -7 0\" /> <path d=\"M6.5 16a3.5 3.5 0 0 1 0 -7h.5\" /> <path d=\"M5 9.3v-2.8a3.5 3.5 0 0 1 7 0v10\" />",
 "gota": "<path d=\"M7.502 19.423c2.602 2.105 6.395 2.105 8.996 0c2.602 -2.105 3.262 -5.708 1.566 -8.546l-4.89 -7.26c-.42 -.625 -1.287 -.803 -1.936 -.397a1.376 1.376 0 0 0 -.41 .397l-4.893 7.26c-1.695 2.838 -1.035 6.441 1.567 8.546z\" />",
 "pastilla": "<path d=\"M4.5 12.5l8 -8a4.94 4.94 0 0 1 7 7l-8 8a4.94 4.94 0 0 1 -7 -7\" /> <path d=\"M8.5 8.5l7 7\" />",
 "comida": "<path d=\"M4 11h16a1 1 0 0 1 1 1v.5c0 1.5 -2.517 5.573 -4 6.5v1a1 1 0 0 1 -1 1h-8a1 1 0 0 1 -1 -1v-1c-1.687 -1.054 -4 -5 -4 -6.5v-.5a1 1 0 0 1 1 -1z\" /> <path d=\"M18.5 11c.351 -1.017 .426 -2.236 .5 -3.714v-1.286h-2.256c-2.83 0 -4.616 .804 -5.64 2.076\" /> <path d=\"M5.255 11.008a12.204 12.204 0 0 1 -.255 -2.008v-1h1.755c.98 0 1.801 .124 2.479 .35\" /> <path d=\"M8 8l1 -4l4 2.5\" /> <path d=\"M13 11v-.5a2.5 2.5 0 1 0 -5 0v.5\" />",
 "peso": "<path d=\"M7 20l10 0\" /> <path d=\"M6 6l6 -1l6 1\" /> <path d=\"M12 3l0 17\" /> <path d=\"M9 12l-3 -6l-3 6a3 3 0 0 0 6 0\" /> <path d=\"M21 12l-3 -6l-3 6a3 3 0 0 0 6 0\" />",
 "inicio": "<path d=\"M5 12l-2 0l9 -9l9 9l-2 0\" /> <path d=\"M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7\" /> <path d=\"M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6\" />",
 "datos": "<path d=\"M3 3v18h18\" /> <path d=\"M9 9m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M19 7m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M14 15m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M10.16 10.62l2.34 2.88\" /> <path d=\"M15.088 13.328l2.837 -4.586\" />",
 "calendario": "<path d=\"M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12z\" /> <path d=\"M16 3v4\" /> <path d=\"M8 3v4\" /> <path d=\"M4 11h16\" /> <path d=\"M11 15h1\" /> <path d=\"M12 15v3\" />",
 "ajustes": "<path d=\"M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065z\" /> <path d=\"M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\" />",
 "atras": "<path d=\"M15 6l-6 6l6 6\" />",
 "hecho": "<path d=\"M5 12l5 5l10 -10\" />",
 "informe": "<path d=\"M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2\" /> <path d=\"M9 3m0 2a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v0a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2z\" /> <path d=\"M9 12h6\" /> <path d=\"M9 16h6\" />",
 "nube": "<path d=\"M11 18.004h-4.343c-2.572 -.004 -4.657 -2.011 -4.657 -4.487c0 -2.475 2.085 -4.482 4.657 -4.482c.393 -1.762 1.794 -3.2 3.675 -3.773c1.88 -.572 3.956 -.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.388 0 2.585 .82 3.138 2.007\" /> <path d=\"M15 19l2 2l4 -4\" />",
 "sinred": "<path d=\"M9.58 5.548c.24 -.11 .492 -.207 .752 -.286c1.88 -.572 3.956 -.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.913 0 3.464 1.56 3.464 3.486c0 .957 -.383 1.824 -1.003 2.454m-2.997 1.033h-11.343c-2.572 -.004 -4.657 -2.011 -4.657 -4.487c0 -2.475 2.085 -4.482 4.657 -4.482c.13 -.582 .37 -1.128 .7 -1.62\" /> <path d=\"M3 3l18 18\" />",
 "sol": "<path d=\"M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0\" /> <path d=\"M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7\" />",
 "reloj": "<path d=\"M6 9a3 3 0 0 1 3 -3h6a3 3 0 0 1 3 3v6a3 3 0 0 1 -3 3h-6a3 3 0 0 1 -3 -3v-6z\" /> <path d=\"M9 18v3h6v-3\" /> <path d=\"M9 6v-3h6v3\" />",
 "telegram": "<path d=\"M15 10l-4 4l6 6l4 -16l-18 7l4 2l2 6l3 -4\" />"
};
const icono = (n, clase = '') => `<svg class="ic ${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[n]}</svg>`;

// ---------------------------------------------------------------- almacenamiento

function leer(clave, defecto) {
  try { const v = JSON.parse(localStorage.getItem(clave)); return v == null ? defecto : v; }
  catch (e) { return defecto; }
}
function escribir(clave, valor) { localStorage.setItem(clave, JSON.stringify(valor)); }

let entradas = leer(K.entradas, []);
let ajustes = Object.assign({ url: '', clave: '', diarios: [], rescate: [] }, leer(K.ajustes, {}));
const guardarEntradas = () => escribir(K.entradas, entradas);
const guardarAjustes = () => escribir(K.ajustes, ajustes);

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

// ---------------------------------------------------------------- fechas

const dos = n => String(n).padStart(2, '0');
const fechaLocal = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const horaLocal = d => `${dos(d.getHours())}:${dos(d.getMinutes())}`;
const hoy = () => fechaLocal(new Date());
/** El parte de la noche es del día que acaba: de madrugada (antes de las 6) cuenta como el de ayer. */
function diaDelParte() {
  const d = new Date();
  if (d.getHours() < 6) d.setDate(d.getDate() - 1);
  return fechaLocal(d);
}
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];
function fechaBonita(f) {
  const [a, m, d] = f.split('-').map(Number);
  const dt = new Date(a, m - 1, d);
  if (f === hoy()) return 'Hoy';
  const ayer = new Date(); ayer.setDate(ayer.getDate() - 1);
  if (f === fechaLocal(ayer)) return 'Ayer';
  return `${DIAS[dt.getDay()]} ${d} de ${MESES[m - 1]}`;
}
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------- formularios
// Cada formulario es una lista de campos. Tipos: fecha, hora, escala, unica, multiple, numero,
// texto, bristol, meds (lista de medicación diaria), rescate (lista de medicación puntual).
// `si` decide si el campo se enseña según lo ya respondido.

const NADA_A_PEOR = ['nada', 'el peor'];

const FORMULARIOS = {
  noche: {
    titulo: 'Parte de la noche', icono: 'luna',
    campos: [
      { id: 'fecha', tipo: 'fecha', etiqueta: 'Día' },
      { id: 'dolor', tipo: 'escala', etiqueta: 'Dolor general hoy', min: 0, max: 10, extremos: NADA_A_PEOR },
      { id: 'cefalea', tipo: 'unica', etiqueta: '¿Dolor de cabeza hoy?',
        opciones: [['no', 'No'], ['si', 'Sí']] },
      { id: 'cefalea_max', tipo: 'escala', etiqueta: 'El dolor de cabeza, en su peor momento', min: 0, max: 10,
        extremos: NADA_A_PEOR, si: d => d.cefalea === 'si' },
      { id: 'sueno', tipo: 'unica', etiqueta: '¿Cómo dormiste anoche?',
        opciones: [[1, 'Muy mal'], [2, 'Mal'], [3, 'Regular'], [4, 'Bien'], [5, 'Muy bien']] },
      { id: 'somnolencia', tipo: 'unica', etiqueta: 'Sueño durante el día',
        opciones: [[0, 'Nada'], [1, 'Un poco'], [2, 'Bastante'], [3, 'Mucho']] },
      { id: 'animo', tipo: 'unica', etiqueta: 'Ánimo',
        opciones: [[1, 'Muy bajo'], [2, 'Bajo'], [3, 'Normal'], [4, 'Bueno'], [5, 'Muy bueno']] },
      { id: 'tripa', tipo: 'unica', etiqueta: 'Molestias de tripa hoy',
        opciones: [[0, 'Ninguna'], [1, 'Leves'], [2, 'Moderadas'], [3, 'Fuertes']] },
      { id: 'meds', tipo: 'meds', etiqueta: 'Medicación de hoy', ayuda: 'Marca lo que has tomado.' },
      { id: 'nota', tipo: 'texto', etiqueta: 'Algo más', opcional: true },
    ],
  },
  cefalea: {
    titulo: 'Dolor de cabeza', icono: 'cabeza',
    campos: [
      { id: 'fecha', tipo: 'fecha', etiqueta: 'Día' },
      { id: 'inicio', tipo: 'hora', etiqueta: 'Empezó a las' },
      { id: 'intensidad', tipo: 'escala', etiqueta: 'Intensidad', min: 0, max: 10, extremos: NADA_A_PEOR },
      { id: 'donde', tipo: 'multiple', etiqueta: 'Dónde', opcional: true,
        opciones: [['un_lado', 'Un lado'], ['dos_lados', 'Los dos lados'], ['frente', 'Frente'],
          ['nuca', 'Nuca'], ['ojo', 'Detrás del ojo']] },
      { id: 'con', tipo: 'multiple', etiqueta: 'Con', opcional: true,
        opciones: [['nauseas', 'Náuseas'], ['luz', 'Molesta la luz'], ['ruido', 'Molesta el ruido'],
          ['aura', 'Aura o visión rara'], ['movimiento', 'Empeora al moverme']] },
      { id: 'toma', tipo: 'rescate', etiqueta: '¿Tomaste algo?', opcional: true },
      { id: 'toma_hora', tipo: 'hora', etiqueta: 'A qué hora lo tomaste', opcional: true,
        si: d => Array.isArray(d.toma) && d.toma.length > 0 },
      { id: 'alivio', tipo: 'unica', etiqueta: '¿Te alivió?', opcional: true,
        si: d => Array.isArray(d.toma) && d.toma.length > 0,
        opciones: [['todo', 'Del todo'], ['parte', 'En parte'], ['no', 'No'], ['nose', 'Aún no sé']] },
      { id: 'fin', tipo: 'hora', etiqueta: 'Se fue a las', opcional: true, ayuda: 'Puedes volver y ponerlo luego.' },
      { id: 'nota', tipo: 'texto', etiqueta: 'Algo más', opcional: true },
    ],
  },
  deposicion: {
    titulo: 'Deposición', icono: 'gota',
    campos: [
      { id: 'fecha', tipo: 'fecha', etiqueta: 'Día' },
      { id: 'hora', tipo: 'hora', etiqueta: 'Hora' },
      { id: 'bristol', tipo: 'bristol', etiqueta: 'Forma (escala de Bristol)' },
      { id: 'color', tipo: 'unica', etiqueta: 'Color', opcional: true,
        opciones: [['marron', 'Marrón'], ['amarillo', 'Amarillo'], ['verde', 'Verde'], ['negro', 'Negro'],
          ['sangre', 'Con sangre roja'], ['otro', 'Otro']] },
      { id: 'cantidad', tipo: 'unica', etiqueta: 'Cantidad', opcional: true,
        opciones: [['poca', 'Poca'], ['media', 'Media'], ['mucha', 'Mucha']] },
      { id: 'extras', tipo: 'multiple', etiqueta: 'Además', opcional: true,
        opciones: [['urgencia', 'Con urgencia'], ['dolor', 'Con dolor'], ['moco', 'Moco'],
          ['flota', 'Flota'], ['incompleta', 'Sensación de no vaciar']] },
      { id: 'nota', tipo: 'texto', etiqueta: 'Algo más', opcional: true },
    ],
  },
  toma: {
    titulo: 'Tomé algo', icono: 'pastilla',
    campos: [
      { id: 'fecha', tipo: 'fecha', etiqueta: 'Día' },
      { id: 'hora', tipo: 'hora', etiqueta: 'Hora' },
      { id: 'medicamento', tipo: 'rescate', etiqueta: 'Qué tomaste' },
      { id: 'dosis', tipo: 'texto', etiqueta: 'Dosis', opcional: true, corto: true, ayuda: 'Por ejemplo, 1 comprimido o 600 mg.' },
      { id: 'motivo', tipo: 'unica', etiqueta: 'Por qué',
        opciones: [['cabeza', 'Dolor de cabeza'], ['tripa', 'Tripa'], ['otro_dolor', 'Otro dolor'], ['otro', 'Otro']] },
      { id: 'para_que', tipo: 'texto', etiqueta: '¿Para qué?', opcional: true, corto: true, si: d => d.motivo === 'otro' },
      { id: 'nota', tipo: 'texto', etiqueta: 'Algo más', opcional: true },
    ],
  },
  comida: {
    titulo: 'Comida', icono: 'comida',
    campos: [
      { id: 'fecha', tipo: 'fecha', etiqueta: 'Día' },
      { id: 'hora', tipo: 'hora', etiqueta: 'Hora' },
      { id: 'alimento', tipo: 'texto', etiqueta: 'Qué comiste', corto: true },
      { id: 'cantidad', tipo: 'unica', etiqueta: 'Cantidad', opcional: true,
        opciones: [['poca', 'Poca'], ['media', 'Media'], ['mucha', 'Mucha']] },
      { id: 'reaccion', tipo: 'unica', etiqueta: 'Cómo te sentó (en las 24 h siguientes)', opcional: true,
        ayuda: 'Puedes volver y ponerlo al día siguiente.',
        opciones: [['nada', 'Bien'], ['moderada', 'Regular'], ['fuerte', 'Mal']], antiguas: [['leve', 'Algo']] },
      { id: 'sintomas', tipo: 'multiple', etiqueta: 'Qué notaste', opcional: true,
        si: d => d.reaccion && d.reaccion !== 'nada',
        opciones: [['hinchazon', 'Hinchazón'], ['gases', 'Gases'], ['dolor', 'Dolor'], ['diarrea', 'Diarrea'],
          ['estrenimiento', 'Estreñimiento'], ['cabeza', 'Dolor de cabeza']] },
      { id: 'nota', tipo: 'texto', etiqueta: 'Algo más', opcional: true },
    ],
  },
  hinchazon: {
    titulo: 'Hinchazón', icono: 'globo',
    campos: [
      { id: 'fecha', tipo: 'fecha', etiqueta: 'Día' },
      { id: 'hora', tipo: 'hora', etiqueta: 'Hora' },
      { id: 'intensidad', tipo: 'unica', etiqueta: 'Cuánta',
        opciones: [[1, 'Leve'], [2, 'Media'], [3, 'Fuerte']] },
      { id: 'nota', tipo: 'texto', etiqueta: 'Algo más', opcional: true },
    ],
  },
  peso: {
    titulo: 'Peso', icono: 'peso',
    campos: [
      { id: 'fecha', tipo: 'fecha', etiqueta: 'Día' },
      { id: 'hora', tipo: 'hora', etiqueta: 'Hora' },
      { id: 'kg', tipo: 'numero', etiqueta: 'Kilos', min: 25, max: 250, paso: 0.1 },
      { id: 'ayunas', tipo: 'unica', etiqueta: 'En ayunas', opcional: true, opciones: [['si', 'Sí'], ['no', 'No']] },
    ],
  },
};

const BRISTOL = [
  [1, 'Bolitas duras sueltas'], [2, 'Salchicha grumosa'], [3, 'Salchicha con grietas'],
  [4, 'Lisa y blanda'], [5, 'Trozos blandos'], [6, 'Pastosa, sin forma'], [7, 'Líquida'],
];

function dibujoBristol(n) {
  const c = 'fill="#7a4e2d"';
  const formas = {
    1: `<circle cx="14" cy="17" r="6" ${c}/><circle cx="32" cy="15" r="6" ${c}/><circle cx="50" cy="18" r="6" ${c}/><circle cx="68" cy="16" r="6" ${c}/>`,
    2: `<circle cx="16" cy="17" r="8" ${c}/><circle cx="28" cy="15" r="8" ${c}/><circle cx="40" cy="18" r="8" ${c}/><circle cx="52" cy="15" r="8" ${c}/><circle cx="64" cy="17" r="8" ${c}/>`,
    3: `<rect x="6" y="9" width="72" height="16" rx="8" ${c}/><path d="M24 9v6M40 25v-6M56 9v6" stroke="#f6f3ee" stroke-width="2"/>`,
    4: `<path d="M8 20c10-10 20 4 32-4s22-6 36 2" stroke="#7a4e2d" stroke-width="10" fill="none" stroke-linecap="round"/>`,
    5: `<ellipse cx="16" cy="18" rx="9" ry="6" ${c}/><ellipse cx="40" cy="16" rx="10" ry="6" ${c}/><ellipse cx="64" cy="19" rx="9" ry="6" ${c}/>`,
    6: `<path d="M8 22c6-10 12 2 18-6s10 6 16-2 10 8 16 0 10 4 16-2v10H8z" ${c}/>`,
    7: `<path d="M6 22c8-4 14 4 22 0s14-4 22 0 14 4 22 0v6H6z" fill="#9b6b45" opacity=".8"/>`,
  };
  return `<svg viewBox="0 0 84 34" aria-hidden="true">${formas[n]}</svg>`;
}

// ---------------------------------------------------------------- vista

const $vista = document.getElementById('vista');
const $titulo = document.getElementById('titulo');
const $atras = document.getElementById('atras');
const $estado = document.getElementById('estado');
const $aviso = document.getElementById('aviso');

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let temporizadorAviso;
function avisar(texto, ms = 2600) {
  $aviso.textContent = texto; $aviso.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { $aviso.hidden = true; }, ms);
}

// Las cuatro pantallas de la barra de abajo (inicio, datos, historial, ajustes) no llevan «volver»;
// el resto (formularios, hoja para el médico) sí, y tapan la barra.
const PESTANAS = ['inicio', 'datos', 'historial', 'ajustes'];
const $pestanas = document.getElementById('pestanas');
const $subtitulo = document.getElementById('subtitulo');
$atras.innerHTML = icono('atras');
$pestanas.querySelectorAll('[data-ic]').forEach(s => { s.outerHTML = icono(s.dataset.ic); });
let pestanaActual = 'inicio';

function pantalla(titulo, html, pestana = null, subtitulo = '') {
  $titulo.textContent = titulo;
  $subtitulo.textContent = subtitulo;
  $atras.hidden = !!pestana;
  $pestanas.hidden = !pestana;
  document.body.classList.toggle('con-pestanas', !!pestana);
  if (pestana) {
    pestanaActual = pestana;
    $pestanas.querySelectorAll('button').forEach(b => b.setAttribute('aria-current', b.dataset.pestana === pestana ? 'page' : 'false'));
  }
  $vista.innerHTML = html;
  window.scrollTo(0, 0);
}
$atras.addEventListener('click', () => history.back());
// Desde inicio, una pestaña se apila (atrás vuelve a inicio); entre las demás, se sustituye.
$pestanas.addEventListener('click', e => {
  const b = e.target.closest('[data-pestana]');
  if (!b || b.dataset.pestana === pestanaActual) return;
  if (b.dataset.pestana === 'inicio') return history.back();
  ir(b.dataset.pestana, pestanaActual !== 'inicio');
});
function saludo() {
  const h = new Date().getHours();
  return h < 6 || h >= 21 ? 'Buenas noches' : h < 14 ? 'Buenos días' : 'Buenas tardes';
}

// Navegación con el botón atrás de Android: cada pantalla es un estado del historial.
function ir(ruta, reemplazar = false) {
  if (reemplazar) history.replaceState({ ruta }, '', '#' + ruta);
  else history.pushState({ ruta }, '', '#' + ruta);
  pintar(ruta);
}
window.addEventListener('popstate', e => pintar((e.state && e.state.ruta) || 'inicio'));

function pintar(ruta) {
  const [nombre, arg] = ruta.split('/');
  if (nombre === 'nuevo' && FORMULARIOS[arg]) return pintarFormulario(arg, null);
  if (nombre === 'editar') {
    const e = entradas.find(x => x.id === arg && !x.borrado);
    if (e) return pintarFormulario(e.tipo, e);
  }
  if (nombre === 'historial') return pintarHistorial();
  if (nombre === 'datos') return pintarDatos(arg);
  if (nombre === 'medico') return pintarMedico();
  if (nombre === 'ajustes') return pintarAjustes();
  if (nombre === 'samsung') return pintarSamsung();
  return pintarInicio();
}

// ---------------------------------------------------------------- resumen de una entrada

const etiquetaDe = (campo, valor) => {
  const o = [...(campo.opciones || []), ...(campo.antiguas || [])].find(x => String(x[0]) === String(valor));
  return o ? o[1] : valor;
};
function resumen(e) {
  const d = e.datos;
  switch (e.tipo) {
    case 'noche': {
      const p = [`dolor ${d.dolor ?? '–'}`];
      if (d.cefalea === 'si') p.push(`cabeza ${d.cefalea_max ?? 'sí'}`);
      if (d.sueno != null) p.push(`durmió ${etiquetaDe(FORMULARIOS.noche.campos.find(c => c.id === 'sueno'), d.sueno).toLowerCase()}`);
      return 'Parte de la noche: ' + p.join(' · ');
    }
    case 'cefalea': return `Dolor de cabeza ${d.intensidad ?? ''}/10` + (d.toma && d.toma.length ? ` · tomó ${d.toma.join(', ')}` : '');
    case 'deposicion': return `Deposición · Bristol ${d.bristol ?? '–'}` + (d.extras && d.extras.includes('dolor') ? ' · con dolor' : '');
    case 'toma': return `Tomó ${(d.medicamento || []).join(', ') || '–'}` + (d.dosis ? ` (${d.dosis})` : '');
    case 'comida': return `Comió ${d.alimento || '–'}` + (d.reaccion ? ` · ${etiquetaDe(FORMULARIOS.comida.campos.find(c => c.id === 'reaccion'), d.reaccion).toLowerCase()}` : '');
    case 'hinchazon': return `Hinchazón ${etiquetaDe(FORMULARIOS.hinchazon.campos.find(c => c.id === 'intensidad'), d.intensidad).toString().toLowerCase()}`;
    case 'peso': return `Peso ${d.kg == null ? '–' : String(d.kg).replace('.', ',')} kg`;
    default: return e.tipo;
  }
}
function horaDe(e) { return e.datos.inicio || e.datos.hora || ''; }

function itemLista(e) {
  return `<li data-id="${esc(e.id)}"><span class="hora">${esc(horaDe(e))}</span>` +
    `<span class="mini-ic cat-${e.tipo}">${icono(FORMULARIOS[e.tipo].icono)}</span><span class="txt">${esc(resumen(e))}</span>` +
    (e.sinc ? '' : '<span class="pend">sin enviar</span>') + '</li>';
}
function enlazarLista() {
  $vista.querySelectorAll('.lista li[data-id]').forEach(li =>
    li.addEventListener('click', () => ir('editar/' + li.dataset.id)));
}

// ---------------------------------------------------------------- inicio

function vivas() { return entradas.filter(e => !e.borrado); }

function pintarInicio() {
  const dia = diaDelParte();
  const parte = vivas().find(e => e.tipo === 'noche' && e.datos.fecha === dia);
  const deHoy = vivas().filter(e => e.datos.fecha === hoy())
    .sort((a, b) => horaDe(b).localeCompare(horaDe(a)));
  const sinConfigurar = !ajustes.url || !ajustes.clave;
  const fechaLarga = (() => { const d = new Date(); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; })();
  pantalla(saludo(), `
    ${sinConfigurar ? `<div class="caja alerta"><p><b>Falta conectar con Drive.</b> Lo que apuntes se guarda en el móvil y se enviará cuando esté configurado.</p><button class="btn" id="ir-ajustes">Configurar</button></div>` : ''}
    <button class="principal cat-noche ${parte ? 'hecho' : ''}" id="parte">
      <span class="burbuja">${icono(parte ? 'hecho' : 'estrellas')}</span>
      <span><b>${parte ? 'Parte de la noche hecho' : 'Parte de la noche'}</b>
      <small>${parte ? 'Toca para revisarlo' : `${fechaBonita(dia)} · 30 segundos`}</small></span>
    </button>
    <div class="rapido cat-hinchazon">
      <p class="rapido-tit">${icono('globo')}<span><b>Hinchazón</b><small>Toca cuánta notas ahora y queda apuntada</small></span></p>
      <div class="rapido-botones">
      ${FORMULARIOS.hinchazon.campos.find(c => c.id === 'intensidad').opciones.map(([n, txt]) =>
        `<button data-hinchazon="${n}" class="nivel-${n}" aria-label="Hinchazón ${txt.toLowerCase()}">` +
        `<span class="globos">${icono('globo', 'g' + n)}</span>` +
        `<span class="barras">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>` +
        `<span class="nivel-txt">${txt}</span></button>`).join('')}
      </div>
    </div>
    ${htmlSinReaccion()}
    ${tocaSamsung() ? `<button class="tarea cat-reloj" id="ir-samsung"><span class="burbuja">${icono('reloj')}</span>
      <span><b>Toca enviar los datos del reloj</b><small>Una vez al mes · unos 5 minutos</small></span></button>` : ''}
    <div class="rejilla">
      ${['cefalea', 'deposicion', 'toma', 'comida', 'peso'].map(t =>
        `<button class="boton-grande cat-${t}" data-nuevo="${t}">${icono(FORMULARIOS[t].icono)}${FORMULARIOS[t].titulo}</button>`).join('')}
      <button class="boton-grande cat-datos" id="ir-datos">${icono('datos')}Mis datos</button>
    </div>
    <h2>Hoy</h2>
    ${deHoy.length ? `<ul class="lista">${deHoy.map(itemLista).join('')}</ul>` : '<p class="suave">Nada apuntado todavía.</p>'}
  `, 'inicio', fechaLarga[0].toUpperCase() + fechaLarga.slice(1));
  document.getElementById('parte').addEventListener('click', () =>
    ir(parte ? 'editar/' + parte.id : 'nuevo/noche'));
  $vista.querySelectorAll('[data-nuevo]').forEach(b => b.addEventListener('click', () => ir('nuevo/' + b.dataset.nuevo)));
  $vista.querySelectorAll('[data-hinchazon]').forEach(b => b.addEventListener('click', () => apuntarHinchazon(Number(b.dataset.hinchazon), b.querySelector('.nivel-txt').textContent)));
  document.getElementById('ir-datos').addEventListener('click', () => ir('datos'));
  const s = document.getElementById('ir-samsung');
  if (s) s.addEventListener('click', () => ir('samsung'));
  $vista.querySelectorAll('[data-reaccion]').forEach(b => b.addEventListener('click', () => {
    const e = entradas.find(x => x.id === b.dataset.id);
    if (!e) return;
    if (navigator.vibrate) navigator.vibrate(40);
    guardarEntrada('comida', Object.assign({}, e.datos, { reaccion: b.dataset.reaccion }), e);
    avisar(b.dataset.reaccion === 'nada' ? '✓ Apuntado: te sentó bien'
      : '✓ Apuntado. Si quieres, toca la comida en «Hoy» o en Historial para decir qué notaste');
    pintarInicio();
  }));
  const a = document.getElementById('ir-ajustes');
  if (a) a.addEventListener('click', () => ir('ajustes'));
  enlazarLista();
}

// Datos del reloj: Samsung Health no los pasa a Health Connect (VFC, estrés, temperatura,
// puntuación de sueño), así que una vez al mes se descargan y se mandan por Telegram.
// El primer aviso sale el día 1 del mes siguiente a instalar esta versión; después, a los 30 días
// de «Ya lo he enviado». «Mañana» lo aplaza un día.
if (!ajustes.samsungEnviado && !ajustes.samsungDesde) {
  const d = new Date(); ajustes.samsungDesde = fechaLocal(new Date(d.getFullYear(), d.getMonth() + 1, 1)); guardarAjustes();
}
function tocaSamsung() {
  const desde = ajustes.samsungEnviado ? sumarDias(ajustes.samsungEnviado, 30) : ajustes.samsungDesde;
  return hoy() >= desde && !(ajustes.samsungAplazado && hoy() < ajustes.samsungAplazado);
}
function pintarSamsung() {
  const paso = (n, tit, txt) => `<li class="paso"><span class="num">${n}</span><div><b>${tit}</b><p>${txt}</p></div></li>`;
  pantalla('Datos del reloj', `
    <p class="suave">Una vez al mes. Lo que el reloj mide de noche (variabilidad del pulso, estrés, temperatura) solo sale así.</p>
    <ol class="pasos">
      ${paso(1, 'Descárgalos', 'Abre <b>Samsung Health</b> › los tres puntos de arriba › <b>Ajustes</b> › baja hasta <b>Descargar datos personales</b> › <b>Descargar</b>. Si te pide la cuenta Samsung, entra. Espera a que diga que ha terminado.')}
      ${paso(2, 'Comprímelos', 'Abre la app <b>Archivos</b> › <b>Descargas</b> › carpeta <b>Samsung Health</b>. En la carpeta de hoy, toca sus tres puntos › <b>Comprimir</b>. Sale un fichero que acaba en <b>.zip</b>.')}
      ${paso(3, 'Envíalos', 'Mantén pulsado el <b>.zip</b> › <b>Compartir</b> › <b>Telegram</b> › <b>Iván</b>.')}
    </ol>
    <p class="suave">Si algún paso no aparece igual en tu móvil, mándale una captura a Iván.</p>
    <div class="acciones">
      <button class="btn" id="s-manana" type="button">Mañana</button>
      <button class="btn prim" id="s-hecho" type="button">Ya lo he enviado</button>
    </div>`);
  document.getElementById('s-hecho').addEventListener('click', () => {
    ajustes.samsungEnviado = hoy(); delete ajustes.samsungAplazado; guardarAjustes();
    avisar('¡Gracias! Te lo recordaré dentro de un mes'); history.back();
  });
  document.getElementById('s-manana').addEventListener('click', () => {
    ajustes.samsungAplazado = sumarDias(hoy(), 1); guardarAjustes();
    avisar('Te lo recuerdo mañana'); history.back();
  });
}

// Comidas de los últimos 3 días a las que les falta «cómo te sentó», pasadas 2 horas.
// Se pregunta de una en una, la más antigua primero, y se contesta con un toque.
function htmlSinReaccion() {
  const limite = sumarDias(hoy(), -3);
  const pend = vivas().filter(e => e.tipo === 'comida' && !e.datos.reaccion && e.datos.fecha >= limite &&
    Date.now() - new Date(e.creado).getTime() > 2 * 3600e3)
    .sort((a, b) => (a.datos.fecha + horaDe(a)).localeCompare(b.datos.fecha + horaDe(b)));
  if (!pend.length) return '';
  const e = pend[0];
  const cuando = e.datos.fecha === hoy() ? 'hoy' : e.datos.fecha === sumarDias(hoy(), -1) ? 'ayer' : fechaBonita(e.datos.fecha).toLowerCase();
  const que = (e.datos.alimento || '').length > 60 ? e.datos.alimento.slice(0, 57) + '…' : (e.datos.alimento || 'lo que comiste');
  const ops = FORMULARIOS.comida.campos.find(c => c.id === 'reaccion').opciones;
  return `<div class="pregunta cat-comida">
    <p class="rapido-tit">${icono('comida')}<span><b>¿Qué tal te sentó?</b><small>${esc(que)} · ${esc(cuando)}${pend.length > 1 ? ` · y ${pend.length - 1} más` : ''}</small></span></p>
    <div class="pregunta-botones">${ops.map(([v, txt]) =>
      `<button data-reaccion="${v}" data-id="${e.id}" class="reac-${v}">${txt}</button>`).join('')}</div>
  </div>`;
}

// Hinchazón con un solo toque: se guarda al momento con la hora de ahora. Para corregirla o
// borrarla, se toca en la lista de «Hoy». Un segundo toque seguido (menos de 3 s) no duplica.
let ultimoToque = 0;
function apuntarHinchazon(n, texto) {
  if (Date.now() - ultimoToque < 3000) return;
  ultimoToque = Date.now();
  if (navigator.vibrate) navigator.vibrate(40);
  guardarEntrada('hinchazon', { fecha: hoy(), hora: horaLocal(new Date()), intensidad: n, nota: '' }, null);
  avisar(`✓ Hinchazón ${texto.toLowerCase()} apuntada a las ${horaLocal(new Date())}`);
  pintarInicio();
}

// ---------------------------------------------------------------- formulario

function valoresIniciales(tipo) {
  const ahora = new Date();
  const d = { fecha: tipo === 'noche' ? diaDelParte() : hoy() };
  for (const c of FORMULARIOS[tipo].campos) {
    if (c.tipo === 'hora' && !c.opcional) d[c.id] = horaLocal(ahora);
    if (c.tipo === 'multiple' || c.tipo === 'meds' || c.tipo === 'rescate') d[c.id] = [];
  }
  return d;
}

function htmlCampo(c, d) {
  const v = d[c.id];
  const ayuda = c.ayuda ? `<p class="ayuda">${esc(c.ayuda)}</p>` : '';
  const cab = `<span class="etiqueta">${esc(c.etiqueta)}${c.opcional ? ' <span class="suave">(si quieres)</span>' : ''}</span>${ayuda}`;
  switch (c.tipo) {
    case 'fecha':
      return `<div class="campo"><label for="c-${c.id}">${esc(c.etiqueta)}</label><input type="date" id="c-${c.id}" data-campo="${c.id}" value="${esc(v)}" max="${hoy()}"></div>`;
    case 'hora':
      return `<div class="campo"><label for="c-${c.id}">${esc(c.etiqueta)}${c.opcional ? ' <span class="suave">(si quieres)</span>' : ''}</label>${ayuda}<input type="time" id="c-${c.id}" data-campo="${c.id}" value="${esc(v || '')}"></div>`;
    case 'numero':
      return `<div class="campo"><label for="c-${c.id}">${esc(c.etiqueta)}</label><input type="text" inputmode="decimal" autocomplete="off" id="c-${c.id}" data-campo="${c.id}" value="${esc(v == null ? '' : String(v).replace('.', ','))}" placeholder="Por ejemplo, 58,4"></div>`;
    case 'texto':
      return `<div class="campo"><label for="c-${c.id}">${esc(c.etiqueta)}${c.opcional ? ' <span class="suave">(si quieres)</span>' : ''}</label>${ayuda}` +
        (c.corto ? `<input type="text" id="c-${c.id}" data-campo="${c.id}" value="${esc(v || '')}" maxlength="200">`
          : `<textarea id="c-${c.id}" data-campo="${c.id}" maxlength="2000">${esc(v || '')}</textarea>`) + '</div>';
    case 'escala': {
      let b = '';
      for (let i = c.min; i <= c.max; i++) b += `<button type="button" class="op" data-campo="${c.id}" data-valor="${i}" aria-pressed="${v === i}">${i}</button>`;
      return `<div class="campo">${cab}<div class="escala">${b}</div><div class="extremos"><span>${c.min} ${esc(c.extremos[0])}</span><span>${c.max} ${esc(c.extremos[1])}</span></div></div>`;
    }
    case 'unica':
      return `<div class="campo">${cab}<div class="opciones">${c.opciones.map(([val, txt]) =>
        `<button type="button" class="op" data-campo="${c.id}" data-valor="${esc(val)}" aria-pressed="${String(v) === String(val)}">${esc(txt)}</button>`).join('')}</div></div>`;
    case 'multiple':
      return `<div class="campo">${cab}<div class="opciones">${c.opciones.map(([val, txt]) =>
        `<button type="button" class="op" data-multi="${c.id}" data-valor="${esc(val)}" aria-pressed="${(v || []).includes(val)}">${esc(txt)}</button>`).join('')}</div></div>`;
    case 'meds':
    case 'rescate': {
      const lista = c.tipo === 'meds' ? ajustes.diarios : ajustes.rescate;
      // Lo ya marcado se enseña aunque se haya quitado de la lista en Ajustes.
      const todas = Array.from(new Set([...(lista || []), ...(v || [])]));
      if (!todas.length) {
        if (c.tipo === 'meds') {
          if (ajustes.sinDiaria) return '';
          return `<div class="campo"><span class="etiqueta">Medicación de cada día</span><p class="ayuda">Si tomas algo todos los días, escríbelo una vez: se queda guardado y desde mañana solo tendrás que marcarlo.</p>` +
            `<input type="text" data-otro="${c.id}" placeholder="Por ejemplo, el nombre y la dosis" maxlength="80">` +
            `<p></p><button type="button" class="op" id="sin-diaria">No tomo nada a diario</button></div>`;
        }
        return `<div class="campo">${cab}<input type="text" data-otro="${c.id}" placeholder="Escribe qué" maxlength="80"><p class="suave">Puedes guardar tu lista en Ajustes para elegirla con un toque.</p></div>`;
      }
      return `<div class="campo">${cab}<div class="opciones">${todas.map(m =>
        `<button type="button" class="op" data-multi="${c.id}" data-valor="${esc(m)}" aria-pressed="${(v || []).includes(m)}">${esc(m)}</button>`).join('')}</div>` +
        `<p></p><input type="text" data-otro="${c.id}" placeholder="${c.tipo === 'meds' ? 'Añadir otra de cada día' : 'Otra cosa (escribe y pulsa Guardar)'}" maxlength="80"></div>`;
    }
    case 'bristol':
      return `<div class="campo">${cab}<div class="bristol">${BRISTOL.map(([n, txt]) =>
        `<button type="button" class="op" data-campo="${c.id}" data-valor="${n}" aria-pressed="${v === n}">${dibujoBristol(n)}<span><b>${n}</b> · ${esc(txt)}</span></button>`).join('')}</div></div>`;
  }
  return '';
}

function pintarFormulario(tipo, existente) {
  const f = FORMULARIOS[tipo];
  const d = existente ? JSON.parse(JSON.stringify(existente.datos)) : valoresIniciales(tipo);

  const dibujar = () => {
    const visibles = f.campos.filter(c => !c.si || c.si(d));
    const scroll = window.scrollY;
    pantalla(f.titulo, `
      <form id="form" novalidate>${visibles.map(c => htmlCampo(c, d)).join('')}</form>
      <div class="acciones">
        ${existente ? '<button class="btn peligro" id="borrar" type="button">Borrar</button>' : ''}
        <button class="btn prim" id="guardar" type="button">Guardar</button>
      </div>`);
    window.scrollTo(0, scroll);
    enlazar();
  };

  const leerTextos = () => {
    $vista.querySelectorAll('[data-campo]').forEach(el => {
      if (el.tagName === 'BUTTON') return;
      const c = f.campos.find(x => x.id === el.dataset.campo);
      let v = el.value.trim();
      if (c.tipo === 'numero') { v = v === '' ? null : Number(v.replace(',', '.')); if (Number.isNaN(v)) v = null; }
      d[c.id] = v === '' ? null : v;
    });
    $vista.querySelectorAll('[data-otro]').forEach(el => {
      const v = el.value.trim();
      if (v) {
        const lista = d[el.dataset.otro] || (d[el.dataset.otro] = []);
        if (!lista.includes(v)) lista.push(v);
        el.value = '';
      }
    });
  };

  const enlazar = () => {
    $vista.querySelectorAll('button[data-campo]').forEach(b => b.addEventListener('click', () => {
      leerTextos();
      const c = f.campos.find(x => x.id === b.dataset.campo);
      const val = (c.tipo === 'escala' || c.tipo === 'bristol') ? Number(b.dataset.valor)
        : (c.opciones.find(o => String(o[0]) === b.dataset.valor) || [b.dataset.valor])[0];
      d[c.id] = String(d[c.id]) === String(val) ? null : val;   // tocar otra vez lo quita
      dibujar();
    }));
    $vista.querySelectorAll('button[data-multi]').forEach(b => b.addEventListener('click', () => {
      leerTextos();
      const lista = d[b.dataset.multi] || (d[b.dataset.multi] = []);
      const i = lista.indexOf(b.dataset.valor);
      if (i >= 0) lista.splice(i, 1); else lista.push(b.dataset.valor);
      dibujar();
    }));
    const sinDiaria = document.getElementById('sin-diaria');
    if (sinDiaria) sinDiaria.addEventListener('click', () => {
      leerTextos();
      ajustes.sinDiaria = true; guardarAjustes();
      avisar('Entendido: no se volverá a preguntar. Si empiezas algo, añádelo en Ajustes.');
      dibujar();
    });
    document.getElementById('guardar').addEventListener('click', () => {
      leerTextos();
      const faltan = f.campos.filter(c => (!c.si || c.si(d)) && !c.opcional && c.tipo !== 'meds' &&
        (d[c.id] == null || d[c.id] === '' || (Array.isArray(d[c.id]) && !d[c.id].length)));
      if (faltan.length) { avisar('Falta: ' + faltan.map(c => c.etiqueta.toLowerCase()).join(', ')); return; }
      for (const c of f.campos) if (c.tipo === 'numero' && d[c.id] != null && (d[c.id] < c.min || d[c.id] > c.max)) { avisar('Revisa: ' + c.etiqueta.toLowerCase()); return; }
      // Lo que ya no se enseña (por una respuesta que cambió) no se guarda.
      for (const c of f.campos) if (c.si && !c.si(d)) delete d[c.id];
      // Lo escrito como medicación diaria pasa a la lista de Ajustes para marcarlo con un toque.
      if (tipo === 'noche') {
        const nuevas = (d.meds || []).filter(m => !(ajustes.diarios || []).includes(m));
        if (nuevas.length) { ajustes.diarios = [...(ajustes.diarios || []), ...nuevas]; ajustes.sinDiaria = false; guardarAjustes(); }
        if (!(ajustes.diarios || []).length && ajustes.sinDiaria) d.sin_diaria = true;
      }
      guardarEntrada(tipo, d, existente);
      avisar(existente ? 'Guardado' : 'Apuntado ✓');
      history.back();
    });
    const borrar = document.getElementById('borrar');
    if (borrar) borrar.addEventListener('click', () => {
      if (!confirm('¿Borrar esta entrada?')) return;
      existente.borrado = true; existente.editado = new Date().toISOString();
      existente.rev = (existente.rev || 0) + 1; existente.sinc = false;
      guardarEntradas(); sincronizar();
      avisar('Borrado');
      history.back();
    });
  };
  dibujar();
}

function guardarEntrada(tipo, datos, existente) {
  const ahora = new Date().toISOString();
  if (existente) {
    existente.datos = datos; existente.fecha = datos.fecha; existente.editado = ahora;
    existente.rev = (existente.rev || 0) + 1; existente.sinc = false;
  } else {
    entradas.push({ id: uuid(), tipo, fecha: datos.fecha, datos, creado: ahora, editado: ahora, rev: 1, sinc: false, v: 1 });
  }
  guardarEntradas();
  sincronizar();
}

// ---------------------------------------------------------------- historial

function pintarHistorial() {
  const porDia = {};
  vivas().forEach(e => { (porDia[e.fecha] = porDia[e.fecha] || []).push(e); });
  const dias = Object.keys(porDia).sort().reverse().slice(0, 60);
  pantalla('Historial', dias.length ? dias.map(f =>
    `<h2>${esc(fechaBonita(f))}</h2><ul class="lista">${porDia[f].sort((a, b) => horaDe(a).localeCompare(horaDe(b))).map(itemLista).join('')}</ul>`
  ).join('') : '<p class="suave">Todavía no hay nada.</p>', 'historial');
  enlazarLista();
}

// ---------------------------------------------------------------- mis datos
// Todo se calcula en el móvil con lo apuntado aquí: no se pide nada a ningún servidor.
// Frases neutras, sin alarmas: es para ver patrones, no para vigilarse.

const sumarDias = (f, n) => { const [a, m, d] = f.split('-').map(Number); return fechaLocal(new Date(a, m - 1, d + n)); };
const rango = (desde, hasta) => { const r = []; for (let f = desde; f <= hasta; f = sumarDias(f, 1)) r.push(f); return r; };
const media = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const coma = (x, dec = 1) => x == null ? '–' : (Math.round(x * 10 ** dec) / 10 ** dec).toLocaleString('es-ES');
const num = v => typeof v === 'number' && !isNaN(v);

/** Lo de cada día en un solo objeto: parte, cabeza, tripa, rescate, deposiciones, comidas. */
function porDia() {
  const dias = {};
  const dia = f => (dias[f] = dias[f] || { cabeza: false, cabezaMax: null, tripa: null, hinchazon: 0, hinchazonMax: 0, rescate: [], depos: [], comidas: [] });
  for (const e of vivas()) {
    const d = e.datos, x = dia(e.fecha);
    if (e.tipo === 'noche') {
      x.parte = d;
      if (d.cefalea === 'si') { x.cabeza = true; if (num(d.cefalea_max)) x.cabezaMax = Math.max(x.cabezaMax ?? 0, d.cefalea_max); }
      if (num(d.tripa)) x.tripa = d.tripa;
    } else if (e.tipo === 'cefalea') {
      x.cabeza = true;
      if (num(d.intensidad)) x.cabezaMax = Math.max(x.cabezaMax ?? 0, d.intensidad);
      (d.toma || []).forEach(m => x.rescate.push(m));
    } else if (e.tipo === 'toma') {
      (d.medicamento && d.medicamento.length ? d.medicamento : ['sin nombre']).forEach(m => x.rescate.push(m));
    } else if (e.tipo === 'hinchazon') {
      x.hinchazon++; if (num(d.intensidad)) x.hinchazonMax = Math.max(x.hinchazonMax, d.intensidad);
    } else if (e.tipo === 'deposicion') {
      x.depos.push(d);
    } else if (e.tipo === 'comida') {
      x.comidas.push(d);
    }
  }
  return dias;
}
const tripaDia = x => !!x && ((x.tripa ?? 0) >= 2 || x.hinchazonMax >= 2);

function cifras(dias, fechas) {
  const xs = fechas.map(f => dias[f]).filter(Boolean);
  const partes = xs.filter(x => x.parte).map(x => x.parte);
  return {
    partes: partes.length,
    dolor: media(partes.map(p => p.dolor).filter(num)),
    dolorMax: Math.max(...partes.map(p => p.dolor).filter(num), -1),
    duermeBien: partes.filter(p => num(p.sueno) && p.sueno >= 4).length,
    conSueno: partes.filter(p => num(p.sueno)).length,
    animo: media(partes.map(p => p.animo).filter(num)),
    cabeza: xs.filter(x => x.cabeza).length,
    cabezaMax: media(xs.filter(x => x.cabeza && num(x.cabezaMax)).map(x => x.cabezaMax)),
    tripa: xs.filter(tripaDia).length,
    hinchazon: xs.filter(x => x.hinchazon).length,
    rescate: xs.filter(x => x.rescate.length).length,
    meds: xs.flatMap(x => x.rescate),
    depos: xs.flatMap(x => x.depos),
    malas: xs.flatMap(x => x.comidas).filter(c => c.reaccion === 'moderada' || c.reaccion === 'fuerte'),
  };
}

function comparar(ahora, antes, mejorSiSube) {
  if (antes == null || ahora == null) return '';
  const dif = ahora - antes;
  if (Math.abs(dif) < 0.5) return ', como la semana pasada';
  return (dif > 0) === mejorSiSube ? ', mejor que la semana pasada' : ', algo peor que la semana pasada';
}

function frasesSemana(dias) {
  const h = hoy();
  const esta = cifras(dias, rango(sumarDias(h, -6), h));
  const antes = cifras(dias, rango(sumarDias(h, -13), sumarDias(h, -7)));
  const hayAntes = antes.partes >= 3;
  const f = [];
  if (!esta.partes && !esta.cabeza && !esta.depos.length) return ['Esta semana todavía no hay nada apuntado.'];
  f.push(`Has hecho el parte de la noche <b>${esta.partes} de 7 días</b>.`);
  if (esta.conSueno) f.push(`Dormiste bien o muy bien <b>${esta.duermeBien} de ${esta.conSueno} noches</b>` +
    (hayAntes && antes.conSueno ? comparar(esta.duermeBien / esta.conSueno * 7, antes.duermeBien / antes.conSueno * 7, true) : '') + '.');
  if (esta.dolor != null) f.push(`Dolor general de media <b>${coma(esta.dolor)} sobre 10</b>` +
    (hayAntes ? comparar(esta.dolor, antes.dolor, false) : '') + '.');
  f.push(esta.cabeza
    ? `Dolor de cabeza <b>${esta.cabeza} ${esta.cabeza === 1 ? 'día' : 'días'}</b>` + (hayAntes ? ` (la semana pasada, ${antes.cabeza})` : '') + '.'
    : 'Ningún día con dolor de cabeza.');
  if (esta.tripa || esta.hinchazon) f.push(`La tripa: ${esta.tripa} ${esta.tripa === 1 ? 'día' : 'días'} con molestias moderadas o fuertes` +
    (esta.hinchazon ? ` y hinchazón ${esta.hinchazon} ${esta.hinchazon === 1 ? 'día' : 'días'}` : '') + '.');
  if (esta.malas.length) f.push(`Lo que te sentó regular o mal: ${[...new Set(esta.malas.map(c => c.alimento).filter(Boolean))].map(a => `<mark>${esc(a)}</mark>`).join(', ')}.`);
  return f;
}

function htmlCalendario(dias, mes) {
  const [a, m] = mes.split('-').map(Number);
  const primero = new Date(a, m - 1, 1), ultimo = new Date(a, m, 0).getDate();
  const hueco = (primero.getDay() + 6) % 7;
  let celdas = '<span></span>'.repeat(hueco);
  for (let d = 1; d <= ultimo; d++) {
    const f = `${a}-${dos(m)}-${dos(d)}`, x = dias[f];
    const marcas = (x && x.cabeza ? '<i class="pt cab"></i>' : '') + (tripaDia(x) ? '<i class="pt tri"></i>' : '') +
      (x && x.rescate.length ? '<i class="pt res"></i>' : '');
    celdas += `<span class="dia${f === hoy() ? ' hoy' : ''}${x && x.parte ? ' con-parte' : ''}">${d}<span class="pts">${marcas}</span></span>`;
  }
  const mesesCon = Object.keys(dias).map(f => f.slice(0, 7));
  const anterior = sumarDias(`${mes}-01`, -1).slice(0, 7), siguiente = sumarDias(`${mes}-01`, 32).slice(0, 7);
  return `
    <div class="caja calendario">
      <div class="cal-cab">
        <button class="btn mini" data-mes="${anterior}" ${mesesCon.some(x => x <= anterior) ? '' : 'disabled'} aria-label="Mes anterior">‹</button>
        <b>${MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1)} ${a}</b>
        <button class="btn mini" data-mes="${siguiente}" ${siguiente <= hoy().slice(0, 7) ? '' : 'disabled'} aria-label="Mes siguiente">›</button>
      </div>
      <div class="cal-sem"><span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span></div>
      <div class="cal-dias">${celdas}</div>
      <div class="leyenda"><span><i class="pt cab"></i> cabeza</span><span><i class="pt tri"></i> tripa (moderada o más)</span><span><i class="pt res"></i> tomó algo</span><span><b class="con-parte-muestra"></b> parte hecho</span></div>
    </div>`;
}

function pintarDatos(mes) {
  const dias = porDia();
  mes = /^\d{4}-\d{2}$/.test(mes || '') ? mes : hoy().slice(0, 7);
  const delMes = cifras(dias, rango(`${mes}-01`, sumarDias(sumarDias(`${mes}-01`, 32).slice(0, 7) + '-01', -1)));
  pantalla('Mis datos', `
    <div class="caja resumen">
      <p class="res-tit">Tu semana</p>
      ${frasesSemana(dias).map(t => `<p>${t}</p>`).join('')}
    </div>
    <h2>El mes</h2>
    ${htmlCalendario(dias, mes)}
    <div class="cifras">
      <div><small>Días con cabeza</small><b>${delMes.cabeza}</b></div>
      <div><small>Días que tomó algo</small><b>${delMes.rescate}</b></div>
      <div><small>Días con tripa</small><b>${delMes.tripa}</b></div>
    </div>
    <button class="btn ancho con-ic" id="ir-medico">${icono('informe')} Para el médico · últimos 30 días</button>
  `, 'datos');
  $vista.querySelectorAll('[data-mes]').forEach(b => b.addEventListener('click', () => ir('datos/' + b.dataset.mes, true)));
  document.getElementById('ir-medico').addEventListener('click', () => ir('medico'));
}

function pintarMedico() {
  const h = hoy(), dias = porDia();
  // Si el Diario empezó hace menos de 30 días, cuenta desde el primer día apuntado.
  const primero = Object.keys(dias).sort()[0] || h;
  const desde = primero > sumarDias(h, -29) ? primero : sumarDias(h, -29);
  const total = rango(desde, h).length;
  const c = cifras(dias, rango(desde, h));
  const cuenta = xs => Object.entries(xs.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]);
  const bristol = cuenta(c.depos.map(d => d.bristol).filter(num)).sort((a, b) => a[0] - b[0]);
  const fila = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`;
  const desdeTxt = `${Number(desde.slice(8))} de ${MESES[Number(desde.slice(5, 7)) - 1]}`;
  const hastaTxt = `${Number(h.slice(8))} de ${MESES[Number(h.slice(5, 7)) - 1]}`;
  pantalla('Para el médico', `
    <p class="suave">Del ${desdeTxt} al ${hastaTxt}, con lo apuntado en el Diario.</p>
    <table class="informe">
      ${fila('Partes de la noche', `${c.partes} de ${total} días`)}
      ${fila('Dolor general', c.dolor == null ? '–' : `media ${coma(c.dolor)}/10 · máximo ${c.dolorMax}/10`)}
      ${fila('Días con dolor de cabeza', c.cabeza + (c.cabezaMax != null ? ` · intensidad media ${coma(c.cabezaMax)}/10` : ''))}
      ${fila('Días que tomó medicación puntual', c.rescate)}
      ${c.meds.length ? fila('Qué tomó', cuenta(c.meds).map(([k, n]) => `${esc(k)} (${n})`).join(', ')) : ''}
      ${fila('Sueño', c.conSueno ? `bien o muy bien ${c.duermeBien} de ${c.conSueno} noches` : '–')}
      ${fila('Ánimo', c.animo == null ? '–' : `media ${coma(c.animo)} (1 muy bajo, 5 muy bueno)`)}
      ${fila('Días con tripa moderada o fuerte', c.tripa)}
      ${fila('Días con hinchazón', c.hinchazon)}
      ${fila('Deposiciones', c.depos.length ? `${c.depos.length} · Bristol: ${bristol.map(([k, n]) => `tipo ${k} (${n})`).join(', ')}` : '–')}
      ${c.malas.length ? fila('Comidas que sentaron regular o mal', [...new Set(c.malas.map(x => x.alimento).filter(Boolean))].map(esc).join(', ')) : ''}
    </table>
    <p class="suave">Para enseñarlo en la consulta, basta con una captura de pantalla.</p>
  `);
}

// ---------------------------------------------------------------- ajustes

function pintarAjustes() {
  const pend = entradas.filter(e => !e.sinc).length;
  pantalla('Ajustes', `
    <div class="campo"><label for="a-enlace">Enlace de configuración</label>
      <p class="ayuda">Si te han pasado un enlace que empieza por la dirección de esta app, pégalo aquí y se rellena todo solo.</p>
      <input type="text" id="a-enlace" placeholder="Pega el enlace" autocomplete="off"></div>
    <div class="campo"><label for="a-url">Dirección del script de Google</label>
      <input type="url" id="a-url" value="${esc(ajustes.url)}" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off"></div>
    <div class="campo"><label for="a-clave">Clave</label>
      <input type="password" id="a-clave" value="${esc(ajustes.clave)}" autocomplete="off"></div>
    <div class="campo"><label for="a-diarios">Medicación diaria</label>
      <p class="ayuda">Una por línea. Sale en el parte de la noche para marcarla.</p>
      <textarea id="a-diarios">${esc((ajustes.diarios || []).join('\n'))}</textarea></div>
    <div class="campo"><label for="a-rescate">Medicación puntual</label>
      <p class="ayuda">Una por línea: lo que tomas cuando duele algo.</p>
      <textarea id="a-rescate">${esc((ajustes.rescate || []).join('\n'))}</textarea></div>
    <div class="caja"><p><b>Datos del reloj</b><br><span class="suave">${ajustes.samsungEnviado ? `Último envío: ${esc(fechaBonita(ajustes.samsungEnviado))}` : 'Todavía sin enviar desde la app'}</span></p>
      <button class="btn" id="a-samsung" type="button">Cómo enviarlos</button></div>
    <div class="caja"><p>${pend ? `<b>${pend}</b> ${pend === 1 ? 'entrada pendiente' : 'entradas pendientes'} de enviar.` : 'Todo enviado.'}</p>
      <p class="suave">Versión ${VERSION}</p>
      <div class="fila"><button class="btn" id="a-probar" type="button">Probar conexión</button>
      <button class="btn" id="a-copia" type="button">Bajar copia</button></div></div>
    <div class="acciones"><button class="btn prim" id="a-guardar" type="button">Guardar ajustes</button></div>
  `, 'ajustes');
  document.getElementById('a-samsung').addEventListener('click', () => ir('samsung'));
  const lista = id => document.getElementById(id).value.split('\n').map(s => s.trim()).filter(Boolean);
  const recoger = () => {
    const enlace = document.getElementById('a-enlace').value.trim();
    if (enlace && !aplicarEnlace(enlace)) { avisar('Ese enlace no vale'); return false; }
    if (!enlace) {
      ajustes.url = document.getElementById('a-url').value.trim();
      ajustes.clave = document.getElementById('a-clave').value.trim();
      ajustes.diarios = lista('a-diarios');
      ajustes.rescate = lista('a-rescate');
    }
    if (ajustes.url && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(ajustes.url)) {
      avisar('La dirección debe ser la del script (…/exec)'); return false;
    }
    guardarAjustes();
    return true;
  };
  document.getElementById('a-guardar').addEventListener('click', () => {
    if (!recoger()) return;
    avisar('Ajustes guardados'); sincronizar(); history.back();
  });
  document.getElementById('a-probar').addEventListener('click', async () => {
    if (!recoger()) return;
    avisar('Probando…');
    const r = await enviar({ probar: true });
    avisar(r.ok ? 'Conexión correcta ✓' : 'No conecta: ' + r.error, 4000);
    if (r.ok) sincronizar();
  });
  document.getElementById('a-copia').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ exportado: new Date().toISOString(), entradas }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `diario-copia-${hoy()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
}

/** Enlace de configuración: …/#config=<base64url de {url, clave, diarios, rescate}>.
 *  Va en el fragmento (#), que el navegador no envía a ningún servidor. */
function aplicarEnlace(texto) {
  const m = /#config=([A-Za-z0-9_-]+)/.exec(texto);
  if (!m) return false;
  try {
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
    const json = new TextDecoder().decode(Uint8Array.from(bin, ch => ch.charCodeAt(0)));
    const c = JSON.parse(json);
    if (typeof c.url !== 'string' || typeof c.clave !== 'string') return false;
    ajustes.url = c.url; ajustes.clave = c.clave;
    if (Array.isArray(c.diarios)) ajustes.diarios = c.diarios.map(String);
    if (Array.isArray(c.rescate)) ajustes.rescate = c.rescate.map(String);
    guardarAjustes();
    return true;
  } catch (e) { return false; }
}

// ---------------------------------------------------------------- envío a Drive

async function enviar(cuerpo) {
  if (!ajustes.url || !ajustes.clave) return { ok: false, error: 'sin configurar' };
  if (!navigator.onLine) return { ok: false, error: 'sin conexión' };
  try {
    // text/plain evita la consulta previa (CORS) que Apps Script no contesta.
    const r = await fetch(ajustes.url, {
      method: 'POST', redirect: 'follow', cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ clave: ajustes.clave, version: VERSION }, cuerpo)),
    });
    if (!r.ok) return { ok: false, error: 'HTTP ' + r.status };
    const j = await r.json();
    return j.ok ? j : { ok: false, error: j.error || 'respuesta rara' };
  } catch (e) {
    return { ok: false, error: 'red' };
  }
}

let enviando = false;
async function sincronizar() {
  pintarEstado();
  if (enviando || !ajustes.url || !ajustes.clave) return;
  const pendientes = entradas.filter(e => !e.sinc);
  if (!pendientes.length) return;
  enviando = true; pintarEstado();
  try {
    // Se envía una foto de cada entrada con su revisión: si se edita mientras viaja, sigue pendiente.
    const lote = pendientes.slice(0, 200).map(e => ({ rev: e.rev, e: limpia(e) }));
    const r = await enviar({ entradas: lote.map(x => x.e) });
    if (r.ok && Array.isArray(r.ids)) {
      const recibidos = new Set(r.ids);
      lote.forEach(x => {
        const e = entradas.find(y => y.id === x.e.id);
        if (e && recibidos.has(e.id) && e.rev === x.rev) e.sinc = true;
      });
      guardarEntradas();
      if (entradas.some(e => !e.sinc) && lote.length === 200) setTimeout(sincronizar, 500);
    }
  } finally {
    enviando = false; pintarEstado();
    const ruta = (history.state && history.state.ruta) || 'inicio';
    if (ruta === 'inicio' || ruta === 'historial') pintar(ruta);
  }
}
function limpia(e) {
  return { id: e.id, tipo: e.tipo, fecha: e.fecha, datos: e.datos, creado: e.creado, editado: e.editado,
    borrado: !!e.borrado, v: e.v || 1 };
}
function pintarEstado() {
  const pend = entradas.filter(e => !e.sinc).length;
  if (!ajustes.url || !ajustes.clave) $estado.textContent = pend ? `${pend} en el móvil` : '';
  else if (enviando) $estado.textContent = 'Enviando…';
  else if (pend) $estado.textContent = navigator.onLine ? `${pend} sin enviar` : `Sin conexión · ${pend}`;
  else $estado.textContent = 'Enviado ✓';
}

window.addEventListener('online', sincronizar);
window.addEventListener('offline', pintarEstado);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
setInterval(() => { if (!document.hidden) sincronizar(); }, 60000);

// ---------------------------------------------------------------- arranque

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  let recargado = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recargado) return; recargado = true; location.reload();
  });
}

function configurarDesdeEnlace() {
  const ok = aplicarEnlace(location.hash);
  history.replaceState({ ruta: 'inicio' }, '', location.pathname);
  pintar('inicio');
  avisar(ok ? 'Configurada ✓ Ya envía a tu Drive' : 'El enlace de configuración no vale', 4000);
  if (ok) sincronizar();
}
// Si la app ya estaba abierta, abrir el enlace solo cambia el «#»: no recarga la página.
window.addEventListener('hashchange', () => { if (location.hash.startsWith('#config=')) configurarDesdeEnlace(); });

(function arrancar() {
  if (location.hash.startsWith('#config=')) {
    configurarDesdeEnlace();
  } else {
    const ruta = location.hash.slice(1) || 'inicio';
    history.replaceState({ ruta: 'inicio' }, '', location.pathname);
    pintar('inicio');
    if (ruta !== 'inicio') ir(ruta);
  }
  sincronizar();
})();
