#!/usr/bin/env bash
# Laboratorio 2 · Tu caja de herramientas en Bash
# Crea ~/lab2 con datos de práctica y el comando ./revisar que prueba tus scripts.
# Uso:  curl -fsSL <url-del-sitio>/lab/lab2.sh | bash
set -eu

DESTINO="${1:-$HOME/lab2}"

if [ -e "$DESTINO" ]; then
  echo "Ya existe $DESTINO. Tus scripts siguen ahí."
  echo "Para empezar de cero:  rm -rf \"$DESTINO\"  y vuelve a ejecutar este comando."
  exit 1
fi

mkdir -p "$DESTINO/datos/proyecto"

cat > "$DESTINO/LEEME.txt" <<'EOF'
==============================================================
  LABORATORIO 2 · Tu caja de herramientas en Bash
==============================================================

Escribe cada script en esta carpeta (~/lab2), con nano:
    nano saludo.sh
Guarda con Ctrl+O, Enter. Sal con Ctrl+X. Luego: chmod +x saludo.sh

  1  saludo.sh          ./saludo.sh Ana            → Hola, Ana ...
  2  par_impar.sh       ./par_impar.sh 7           → 7 es impar
  3  contar_errores.sh  ./contar_errores.sh datos/acceso.log  → un número
  4  tabla.sh           ./tabla.sh 7               → 7 x 1 = 7 ... 7 x 10 = 70
  5  respaldo.sh        ./respaldo.sh datos/proyecto  → ~/respaldos/proyecto_FECHA.tar.gz
  6  monitor.sh         ./monitor.sh 80            → disco, memoria y OK o ALERTA

Para saber cómo vas:       ./revisar
Para generar tu entrega:   ./revisar "Nombre 1 y Nombre 2"
EOF

# Registro de un servidor web: 400 líneas, algunas con ERROR
awk 'BEGIN {
  srand(2026);
  split("GET /|GET /login|POST /api/pedidos|GET /api/productos|GET /salud", r, "|");
  for (i = 1; i <= 400; i++) {
    nivel = (i % 9 == 4 || i % 23 == 0) ? "ERROR" : ((i % 5 == 0) ? "WARN" : "INFO");
    msg = (nivel == "ERROR") ? "fallo al conectar con la base de datos" : "petición atendida";
    printf "2026-12-10 %02d:%02d:%02d %s %s %s\n", 8 + int(i / 60), i % 60, int(rand() * 60), nivel, r[1 + int(rand() * 5)], msg;
  }
}' > "$DESTINO/datos/acceso.log"

printf '<!DOCTYPE html>\n<html><body><h1>Mi proyecto</h1></body></html>\n' > "$DESTINO/datos/proyecto/index.html"
printf 'print("Hola desde la app")\n' > "$DESTINO/datos/proyecto/app.py"
printf '# Proyecto de ejemplo\nArchivos para practicar respaldos.\n' > "$DESTINO/datos/proyecto/README.md"

cat > "$DESTINO/revisar" <<'REVISAR'
#!/usr/bin/env bash
# Revisa los scripts del Laboratorio 2. Uso: ./revisar   o   ./revisar "Nombres de la pareja"
cd "$(dirname "$0")" || exit 1
NOMBRES="${*:-}"
CLAVE='lab2-bash-2026-12'
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
LOGRADAS=0
RESUMEN=""

correr() { # ejecuta con límite de tiempo si existe `timeout`
  if command -v timeout >/dev/null 2>&1; then timeout 10 "$@"; else "$@"; fi
}

base() { # revisa que el script exista, sea ejecutable y tenga shebang
  local s="$1"
  if [ ! -f "$s" ]; then echo "todavía no existe $s"; return 1; fi
  if [ "$(head -c 2 "$s")" != "#!" ]; then echo "la primera línea debe ser #!/bin/bash"; return 1; fi
  if [ ! -x "$s" ]; then echo "no es ejecutable: chmod +x $s"; return 1; fi
  return 0
}

m1() {
  base saludo.sh || return 1
  local out; out=$(correr ./saludo.sh Ana 2>&1)
  echo "$out" | grep -q "Hola, Ana" || { echo "./saludo.sh Ana debe mostrar \"Hola, Ana\""; return 1; }
  out=$(correr ./saludo.sh Kevin 2>&1)
  echo "$out" | grep -q "Hola, Kevin" || { echo "usa \$1: con ./saludo.sh Kevin debe decir \"Hola, Kevin\""; return 1; }
  out=$(correr ./saludo.sh 2>&1); local rc=$?
  echo "$out" | grep -qi "uso" || { echo "sin argumento debe mostrar un mensaje con la palabra \"Uso\""; return 1; }
  [ "$rc" -ne 0 ] || { echo "sin argumento debe terminar con exit 1"; return 1; }
}

m2() {
  base par_impar.sh || return 1
  local n out
  for n in 7 13 0 10 42; do
    out=$(correr ./par_impar.sh "$n" 2>&1)
    if [ $((n % 2)) -eq 0 ]; then
      { echo "$out" | grep -qw "par" && ! echo "$out" | grep -q "impar"; } || { echo "./par_impar.sh $n debería decir que $n es par"; return 1; }
    else
      echo "$out" | grep -q "impar" || { echo "./par_impar.sh $n debería decir que $n es impar"; return 1; }
    fi
  done
}

m3() {
  base contar_errores.sh || return 1
  local esperado out
  esperado=$(grep -c ERROR datos/acceso.log)
  out=$(correr ./contar_errores.sh datos/acceso.log 2>&1 | tr -d '[:space:]')
  [ "$out" = "$esperado" ] || { echo "con datos/acceso.log debe mostrar solo el número de líneas con ERROR"; return 1; }
  printf 'INFO a\nERROR b\nERROR c\nWARN d\nERROR e\n' > "$TMP/prueba.log"
  out=$(correr ./contar_errores.sh "$TMP/prueba.log" 2>&1 | tr -d '[:space:]')
  [ "$out" = "3" ] || { echo "usa \$1: con otro archivo de 3 errores debe mostrar 3"; return 1; }
  correr ./contar_errores.sh "$TMP/no_existe.log" >/dev/null 2>&1 && { echo "si el archivo no existe debe avisar y terminar con exit 1"; return 1; }
  return 0
}

m4() {
  base tabla.sh || return 1
  local n i out esperado
  for n in 7 3 12; do
    out=$(correr ./tabla.sh "$n" 2>&1 | tr -s ' ' | sed 's/^ //; s/ $//')
    esperado=$(for i in 1 2 3 4 5 6 7 8 9 10; do echo "$n x $i = $((n * i))"; done)
    [ "$out" = "$esperado" ] || { echo "./tabla.sh $n debe mostrar 10 líneas: $n x 1 = $n ... $n x 10 = $((n * 10))"; return 1; }
  done
}

m5() {
  base respaldo.sh || return 1
  mkdir -p "$TMP/miweb"; echo hola > "$TMP/miweb/pagina.html"
  local antes despues nuevo
  antes=$(ls "$HOME"/respaldos/miweb_*.tar.gz 2>/dev/null | wc -l)
  correr ./respaldo.sh "$TMP/miweb" >/dev/null 2>&1
  despues=$(ls "$HOME"/respaldos/miweb_*.tar.gz 2>/dev/null | wc -l)
  [ "$despues" -gt "$antes" ] || { echo "./respaldo.sh carpeta debe crear ~/respaldos/carpeta_FECHA.tar.gz (usa basename y date)"; return 1; }
  nuevo=$(ls -t "$HOME"/respaldos/miweb_*.tar.gz | head -n 1)
  tar -tzf "$nuevo" 2>/dev/null | grep -q "pagina.html" || { echo "el .tar.gz no contiene los archivos de la carpeta (tar -czf)"; return 1; }
  rm -f "$HOME"/respaldos/miweb_*.tar.gz
  correr ./respaldo.sh "$TMP/no_existe" >/dev/null 2>&1 && { echo "si la carpeta no existe debe avisar y terminar con exit 1"; return 1; }
  return 0
}

m6() {
  base monitor.sh || return 1
  local out
  out=$(correr ./monitor.sh 0 2>&1)
  echo "$out" | grep -q "%" || { echo "debe mostrar el uso del disco en porcentaje (df)"; return 1; }
  echo "$out" | grep -q "ALERTA" || { echo "./monitor.sh 0 debe mostrar ALERTA: cualquier disco usa más de 0 %"; return 1; }
  out=$(correr ./monitor.sh 100 2>&1)
  { echo "$out" | grep -qw "OK" && ! echo "$out" | grep -q "ALERTA"; } || { echo "./monitor.sh 100 debe mostrar OK y no ALERTA"; return 1; }
}

titulos=("" "saludo.sh" "par_impar.sh" "contar_errores.sh" "tabla.sh" "respaldo.sh" "monitor.sh")
echo
echo "  Laboratorio 2 · Tu caja de herramientas en Bash"
echo
for i in 1 2 3 4 5 6; do
  motivo=$(m$i 2>&1); rc=$?
  if [ $rc -eq 0 ]; then
    printf '  \033[32m✔\033[0m %s  %s\n' "$i" "${titulos[$i]}"
    LOGRADAS=$((LOGRADAS + 1)); RESUMEN+="✔ $i ${titulos[$i]}"$'\n'
  else
    printf '  \033[31m✘\033[0m %s  %s  →  %s\n' "$i" "${titulos[$i]}" "$(echo "$motivo" | tail -n 1)"
    RESUMEN+="✘ $i ${titulos[$i]}"$'\n'
  fi
done
echo
echo "  Logradas: $LOGRADAS / 6"

if [ -z "$NOMBRES" ]; then
  echo "  Para generar tu entrega:  ./revisar \"Nombre 1 y Nombre 2\""
  exit 0
fi

FECHA=$(date '+%Y-%m-%d %H:%M:%S')
if command -v sha256sum >/dev/null 2>&1; then SUMA="sha256sum"; else SUMA="shasum -a 256"; fi
CODIGO=$(printf '%s' "$NOMBRES|$LOGRADAS|$FECHA|$CLAVE" | $SUMA | cut -c1-10)
{
  echo "LABORATORIO 2 · Tu caja de herramientas en Bash"
  echo "Pareja: $NOMBRES"
  echo "Fecha:  $FECHA"
  echo "Logradas: $LOGRADAS / 6    Código: $CODIGO"
  echo
  printf '%s' "$RESUMEN"
  for s in saludo.sh par_impar.sh contar_errores.sh tabla.sh respaldo.sh monitor.sh; do
    echo
    echo "==================== $s ===================="
    if [ -f "$s" ]; then cat "$s"; else echo "(no existe)"; fi
  done
} > entrega_lab2.txt
echo "  Código: $CODIGO"
echo
echo "  Entrega lista en ~/lab2/entrega_lab2.txt"
echo "  Muéstrala con:  cat ~/lab2/entrega_lab2.txt"
echo "  Copia todo el texto y pégalo en la tarea Laboratorio 2 de Classroom."
REVISAR
chmod +x "$DESTINO/revisar"

echo "Laboratorio 2 creado en $DESTINO"
echo "  cd ~/lab2 && cat LEEME.txt"
