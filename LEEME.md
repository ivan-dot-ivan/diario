# Diario

App web sencilla para apuntar cada día lo que ninguna otra app registra bien: un parte de la
noche de 30 segundos, los dolores de cabeza con lo que se tomó y si alivió, las deposiciones
(escala de Bristol), las tomas puntuales de medicación, la hinchazón con un toque, las comidas con cómo sentaron y el peso.

En «Mis datos» se ve, calculado en el propio móvil con lo apuntado: un resumen escrito de la
semana comparada con la anterior, el calendario del mes (cabeza, tripa y tomas) y una hoja
«Para el médico» con los últimos 30 días.

Para que los datos sirvan para buscar patrones, la app pregunta lo que suele quedarse en blanco:
«¿Qué tal te sentó?» en el inicio para las comidas sin respuesta (a las 2 horas, con un toque),
la medicación de cada día dentro del propio parte (o «No tomo nada a diario» si la lista está
vacía; con lista, una casilla para añadir otra, que se queda guardada) y «¿Para qué?» cuando una toma se marca como «Otro».

Una vez al mes avisa en el inicio de que toca enviar los datos del reloj (lo que Samsung Health no
pasa a Health Connect) y enseña los pasos: descargarlos, comprimirlos y mandarlos por Telegram.
El primer aviso sale el día 1 del mes siguiente a instalarla; después, a los 30 días de «Ya lo he
enviado». Desde Ajustes › Datos del reloj se puede abrir en cualquier momento.

## Dónde van los datos

- **Primero, al propio móvil** (almacenamiento del navegador). La app funciona sin conexión.
- **Después, al Drive de quien la usa**, a través de un script de Google que vive en su propia
  cuenta (`apps-script/Codigo.gs`). El script solo escribe: guarda un fichero por mes,
  `Mi unidad/Salud/Diario/diario-AAAA-MM.jsonl`, y no deja leer nada.
- **Este repositorio solo tiene código.** No hay datos, ni nombres, ni la dirección del script,
  ni la clave, ni la medicación: todo eso se configura dentro del móvil.
- Lo pendiente de enviar se reintenta solo al abrir la app, al recuperar la conexión y cada
  minuto mientras está abierta.

## Puesta en marcha

1. En la cuenta de Google donde deben quedar los datos, abrir script.google.com → Proyecto
   nuevo, pegar `apps-script/Codigo.gs` y guardar.
2. Opcional: rellenar `MEDICACION_DIARIA` y `MEDICACION_PUNTUAL` en el script (solo en esa
   cuenta, nunca en este repositorio).
3. Ejecutar `crearClave` y aceptar los permisos (Drive).
4. Implementar → Nueva implementación → tipo «Aplicación web» → Ejecutar como: «Yo» → Quién
   tiene acceso: «Cualquier usuario» → Implementar. Copiar la URL que acaba en `/exec` en
   `URL_WEB` y guardar.
5. Ejecutar `enlaceParaElMovil`. Deja `enlace-diario.txt` en la carpeta del Drive.
6. En el móvil, abrir ese enlace en Chrome: la app se configura sola. Menú ⋮ → «Instalar
   aplicación» (o «Añadir a pantalla de inicio»). Después, borrar `enlace-diario.txt`.

Si se cambia el script, hay que publicar una nueva versión en Implementar → Gestionar
implementaciones (la URL no cambia).

## Recordatorio

Una app web no puede mandar notificaciones sin un servidor de avisos, así que lo hace el propio
script: cada noche, hacia las 22:30 (hora de Madrid), mira si ese día ya hay parte de la noche y,
si falta, manda un correo a la misma cuenta con un botón que abre la app. Gmail lo enseña como
notificación en el móvil. El correo no lleva ningún dato.

- Activarlo: ejecutar `instalarRecordatorio` (pide el permiso de enviar correo).
- Ver cómo llega: `probarRecordatorio`. Quitarlo: `quitarRecordatorio`.
- La hora se cambia en `HORA_RECORDATORIO` y `MINUTO_RECORDATORIO`, y después se vuelve a
  ejecutar `instalarRecordatorio`.

## Desarrollo

Sin dependencias ni compilación: `index.html`, `app.js`, `estilo.css`, `sw.js` y
`manifest.webmanifest`. Para probarlo en local basta un servidor estático. Al cambiar algo,
subir `CACHE` en `sw.js` y `VERSION` en `app.js`.
