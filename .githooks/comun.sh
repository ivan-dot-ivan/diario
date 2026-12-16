#!/bin/sh
# Reglas comunes de los hooks: qué no puede entrar nunca en este repositorio.
#
# Dos listas:
#   - las palabras genéricas de salud, aquí mismo (no son datos de nadie);
#   - los términos personales (nombres, apellidos, cuentas), en bloqueo.local, que está en
#     .gitignore y no sale del PC. Una expresión regular extendida por línea; '#' comenta.
# Si bloqueo.local no existe o está vacío, se bloquea todo: mejor parar que dejar pasar.

export LC_ALL=C
RAIZ=$(git rev-parse --show-toplevel)
LOCAL="$RAIZ/bloqueo.local"

# Palabras genéricas: con «.{1,2}» en las vocales que llevan tilde para casar con y sin ella.
GENERICAS='diagn.{1,2}stic|ferritin|anal.{1,2}tica'

terminos_locales() {
  if [ ! -s "$LOCAL" ]; then
    echo "BLOQUEADO: falta bloqueo.local (o está vacío). Sin la lista de términos personales" >&2
    echo "no se puede comprobar nada, así que no se hace commit." >&2
    exit 1
  fi
  grep -v -E '^[[:space:]]*(#|$)' "$LOCAL" | tr -d '\r' | paste -s -d '|' -
}
