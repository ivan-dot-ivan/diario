/* Diario: registro diario de salud que guarda en el propio móvil y envía a Google Drive.
 *
 * - Todo se guarda primero en el móvil (localStorage). Funciona sin conexión.
 * - Cada entrada pendiente se envía al script de Google del usuario (Apps Script, en su propia
 *   cuenta), que la escribe en un fichero de su Drive. Si no hay conexión, se reintenta sola.
 * - Este código no lleva ningún dato: la dirección del script, la clave y las listas de
 *   medicación se configuran en el propio móvil (Ajustes o enlace de configuración).
 */
'use strict';

const VERSION = '1.1.0';
const K = { entradas: 'diario.entradas.v1', ajustes: 'diario.ajustes.v1' };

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
    titulo: 'Parte de la noche', icono: '🌙',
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
    titulo: 'Dolor de cabeza', icono: '🤕',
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
    titulo: 'Deposición', icono: '🚽',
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
    titulo: 'Tomé algo', icono: '💊',
    campos: [
      { id: 'fecha', tipo: 'fecha', etiqueta: 'Día' },
      { id: 'hora', tipo: 'hora', etiqueta: 'Hora' },
      { id: 'medicamento', tipo: 'rescate', etiqueta: 'Qué tomaste' },
      { id: 'dosis', tipo: 'texto', etiqueta: 'Dosis', opcional: true, corto: true, ayuda: 'Por ejemplo, 1 comprimido o 600 mg.' },
      { id: 'motivo', tipo: 'unica', etiqueta: 'Por qué',
        opciones: [['cabeza', 'Dolor de cabeza'], ['tripa', 'Tripa'], ['otro_dolor', 'Otro dolor'], ['otro', 'Otro']] },
      { id: 'nota', tipo: 'texto', etiqueta: 'Algo más', opcional: true },
    ],
  },
  comida: {
    titulo: 'Prueba de comida', icono: '🍽️',
    campos: [
      { id: 'fecha', tipo: 'fecha', etiqueta: 'Día' },
      { id: 'hora', tipo: 'hora', etiqueta: 'Hora' },
      { id: 'alimento', tipo: 'texto', etiqueta: 'Qué probaste', corto: true },
      { id: 'grupo', tipo: 'unica', etiqueta: 'Grupo FODMAP', opcional: true,
        opciones: [['fructanos', 'Fructanos'], ['gos', 'GOS'], ['lactosa', 'Lactosa'], ['fructosa', 'Fructosa'],
          ['sorbitol', 'Sorbitol'], ['manitol', 'Manitol'], ['nose', 'No sé']] },
      { id: 'cantidad', tipo: 'unica', etiqueta: 'Cantidad', opcional: true,
        opciones: [['poca', 'Poca'], ['media', 'Media'], ['mucha', 'Mucha']] },
      { id: 'reaccion', tipo: 'unica', etiqueta: 'Cómo te sentó (en las 24 h siguientes)', opcional: true,
        ayuda: 'Puedes volver y ponerlo al día siguiente.',
        opciones: [['nada', 'Bien'], ['leve', 'Algo'], ['moderada', 'Regular'], ['fuerte', 'Mal']] },
      { id: 'sintomas', tipo: 'multiple', etiqueta: 'Qué notaste', opcional: true,
        si: d => d.reaccion && d.reaccion !== 'nada',
        opciones: [['hinchazon', 'Hinchazón'], ['gases', 'Gases'], ['dolor', 'Dolor'], ['diarrea', 'Diarrea'],
          ['estrenimiento', 'Estreñimiento'], ['cabeza', 'Dolor de cabeza']] },
      { id: 'nota', tipo: 'texto', etiqueta: 'Algo más', opcional: true },
    ],
  },
  hinchazon: {
    titulo: 'Hinchazón', icono: '🎈',
    campos: [
      { id: 'fecha', tipo: 'fecha', etiqueta: 'Día' },
      { id: 'hora', tipo: 'hora', etiqueta: 'Hora' },
      { id: 'intensidad', tipo: 'unica', etiqueta: 'Cuánta',
        opciones: [[1, 'Leve'], [2, 'Media'], [3, 'Fuerte']] },
      { id: 'nota', tipo: 'texto', etiqueta: 'Algo más', opcional: true },
    ],
  },
  peso: {
    titulo: 'Peso', icono: '⚖️',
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

function pantalla(titulo, html, conAtras = true) {
  $titulo.textContent = titulo;
  $atras.hidden = !conAtras;
  $vista.innerHTML = html;
  window.scrollTo(0, 0);
}
$atras.addEventListener('click', () => history.back());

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
  if (nombre === 'ajustes') return pintarAjustes();
  return pintarInicio();
}

// ---------------------------------------------------------------- resumen de una entrada

const etiquetaDe = (campo, valor) => {
  const o = (campo.opciones || []).find(x => String(x[0]) === String(valor));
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
    case 'comida': return `Probó ${d.alimento || '–'}` + (d.reaccion ? ` · ${etiquetaDe(FORMULARIOS.comida.campos.find(c => c.id === 'reaccion'), d.reaccion).toLowerCase()}` : '');
    case 'hinchazon': return `Hinchazón ${etiquetaDe(FORMULARIOS.hinchazon.campos.find(c => c.id === 'intensidad'), d.intensidad).toString().toLowerCase()}`;
    case 'peso': return `Peso ${d.kg == null ? '–' : String(d.kg).replace('.', ',')} kg`;
    default: return e.tipo;
  }
}
function horaDe(e) { return e.datos.inicio || e.datos.hora || ''; }

function itemLista(e) {
  return `<li data-id="${esc(e.id)}"><span class="hora">${esc(horaDe(e))}</span>` +
    `<span class="txt">${FORMULARIOS[e.tipo].icono} ${esc(resumen(e))}</span>` +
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
  pantalla('Diario', `
    ${sinConfigurar ? `<div class="caja alerta"><p><b>Falta conectar con Drive.</b> Lo que apuntes se guarda en el móvil y se enviará cuando esté configurado.</p><button class="btn" id="ir-ajustes">Configurar</button></div><h2>&nbsp;</h2>` : ''}
    <button class="principal ${parte ? 'hecho' : ''}" id="parte">
      ${parte ? '✓ Parte de la noche hecho' : '🌙 Parte de la noche'}
      <small>${parte ? 'Toca para revisarlo' : `${fechaBonita(dia)} · 30 segundos`}</small>
    </button>
    <div class="rapido">
      <span>🎈 Hinchazón</span>
      ${FORMULARIOS.hinchazon.campos.find(c => c.id === 'intensidad').opciones.map(([n, txt]) =>
        `<button data-hinchazon="${n}">${txt}</button>`).join('')}
    </div>
    <div class="rejilla">
      ${['cefalea', 'deposicion', 'toma', 'comida', 'peso'].map(t =>
        `<button class="boton-grande" data-nuevo="${t}"><span>${FORMULARIOS[t].icono}</span>${FORMULARIOS[t].titulo}</button>`).join('')}
      <button class="boton-grande" id="ir-historial"><span>📅</span>Historial</button>
    </div>
    <h2>Hoy</h2>
    ${deHoy.length ? `<ul class="lista">${deHoy.map(itemLista).join('')}</ul>` : '<p class="suave">Nada apuntado todavía.</p>'}
    <div class="pie"><button class="btn" id="ir-ajustes2">Ajustes</button></div>
  `, false);
  document.getElementById('parte').addEventListener('click', () =>
    ir(parte ? 'editar/' + parte.id : 'nuevo/noche'));
  $vista.querySelectorAll('[data-nuevo]').forEach(b => b.addEventListener('click', () => ir('nuevo/' + b.dataset.nuevo)));
  $vista.querySelectorAll('[data-hinchazon]').forEach(b => b.addEventListener('click', () => apuntarHinchazon(Number(b.dataset.hinchazon), b.textContent)));
  document.getElementById('ir-historial').addEventListener('click', () => ir('historial'));
  document.getElementById('ir-ajustes2').addEventListener('click', () => ir('ajustes'));
  const a = document.getElementById('ir-ajustes');
  if (a) a.addEventListener('click', () => ir('ajustes'));
  enlazarLista();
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
        if (c.tipo === 'meds') return '';
        return `<div class="campo">${cab}<input type="text" data-otro="${c.id}" placeholder="Escribe qué" maxlength="80"><p class="suave">Puedes guardar tu lista en Ajustes para elegirla con un toque.</p></div>`;
      }
      return `<div class="campo">${cab}<div class="opciones">${todas.map(m =>
        `<button type="button" class="op" data-multi="${c.id}" data-valor="${esc(m)}" aria-pressed="${(v || []).includes(m)}">${esc(m)}</button>`).join('')}</div>` +
        (c.tipo === 'rescate' ? `<p></p><input type="text" data-otro="${c.id}" placeholder="Otra cosa (escribe y pulsa Guardar)" maxlength="80">` : '') + '</div>';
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
    document.getElementById('guardar').addEventListener('click', () => {
      leerTextos();
      const faltan = f.campos.filter(c => (!c.si || c.si(d)) && !c.opcional && c.tipo !== 'meds' &&
        (d[c.id] == null || d[c.id] === '' || (Array.isArray(d[c.id]) && !d[c.id].length)));
      if (faltan.length) { avisar('Falta: ' + faltan.map(c => c.etiqueta.toLowerCase()).join(', ')); return; }
      for (const c of f.campos) if (c.tipo === 'numero' && d[c.id] != null && (d[c.id] < c.min || d[c.id] > c.max)) { avisar('Revisa: ' + c.etiqueta.toLowerCase()); return; }
      // Lo que ya no se enseña (por una respuesta que cambió) no se guarda.
      for (const c of f.campos) if (c.si && !c.si(d)) delete d[c.id];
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
  ).join('') : '<p class="suave">Todavía no hay nada.</p>');
  enlazarLista();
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
    <div class="caja"><p>${pend ? `<b>${pend}</b> ${pend === 1 ? 'entrada pendiente' : 'entradas pendientes'} de enviar.` : 'Todo enviado.'}</p>
      <p class="suave">Versión ${VERSION}</p>
      <div class="fila"><button class="btn" id="a-probar" type="button">Probar conexión</button>
      <button class="btn" id="a-copia" type="button">Bajar copia</button></div></div>
    <div class="acciones"><button class="btn prim" id="a-guardar" type="button">Guardar ajustes</button></div>
  `);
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
