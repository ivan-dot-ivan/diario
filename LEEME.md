# Diario

App web sencilla para apuntar cada día lo que ninguna otra app registra bien: un parte de la
noche de 30 segundos, los dolores de cabeza con lo que se tomó y si alivió, las deposiciones
(escala de Bristol), las tomas puntuales de medicación, las pruebas de comida (FODMAP) y el peso.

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

Una app web no puede programar avisos sin un servidor de notificaciones. Para el parte de la
noche, una alarma diaria del reloj del móvil con la etiqueta «Diario» cumple la misma función.

## Desarrollo

Sin dependencias ni compilación: `index.html`, `app.js`, `estilo.css`, `sw.js` y
`manifest.webmanifest`. Para probarlo en local basta un servidor estático. Al cambiar algo,
subir `CACHE` en `sw.js` y `VERSION` en `app.js`.
