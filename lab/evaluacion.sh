#!/usr/bin/env bash
# Evaluación práctica · Usuarios y permisos · Clase 2
# Crea el servidor desordenado de "NubeFESC" en /srv/nubefesc e instala el comando `revisar`.
# Uso:  curl -fsSL <url-del-sitio>/lab/evaluacion.sh | sudo bash
#       curl -fsSL <url-del-sitio>/lab/evaluacion.sh | sudo bash -s -- reiniciar   (empezar de cero)
# Úsalo solo en una máquina de práctica (Killercoda, WSL o una VM): crea usuarios y carpetas en /srv.
set -eu

BASE=/srv/nubefesc
MODO="${1:-crear}"

if [ "$(uname -s)" != "Linux" ]; then
  echo "Esta evaluación necesita Linux (Killercoda o WSL)."; exit 1
fi
if [ "$(id -u)" -ne 0 ]; then
  echo "Necesitas permisos de administrador. Ejecuta el comando con sudo:"
  echo "  curl -fsSL <url>/lab/evaluacion.sh | sudo bash"; exit 1
fi

limpiar() {
  rm -rf "$BASE" /usr/local/bin/revisar
  userdel -r ana >/dev/null 2>&1 || true
  userdel webapp >/dev/null 2>&1 || true
  groupdel devops >/dev/null 2>&1 || true
}

case "$MODO" in
  reiniciar) limpiar ;;
  crear)
    if [ -e "$BASE" ] || getent passwd ana >/dev/null || getent group devops >/dev/null; then
      echo "La evaluación ya existe en esta máquina."
      echo "Para empezar de cero:  curl -fsSL <url>/lab/evaluacion.sh | sudo bash -s -- reiniciar"
      exit 1
    fi ;;
  *) echo "Modo desconocido: $MODO (usa crear o reiniciar)"; exit 1 ;;
esac

mkdir -p "$BASE"/app "$BASE"/publico "$BASE"/compartido "$BASE"/logs "$BASE"/respaldos/.viejo

cat > "$BASE/LEEME.txt" <<'EOF'
==============================================================
  NUBEFESC · Rescate de permisos · Evaluación individual
==============================================================

La startup NubeFESC lanza su producto mañana. Quien administraba
el servidor se fue y dejó los permisos en desorden: cualquiera
puede leer las contraseñas y hasta borrar la página web.

Tu trabajo: dejar el servidor en orden. Las 10 tareas están en la
página de la evaluación. Cuando quieras ver cómo vas:

    sudo revisar "Tu nombre completo"

Puedes revisar las veces que quieras. Vale el último resultado.
No borres archivos: arregla sus permisos.
EOF

cat > "$BASE/app/deploy.sh" <<'EOF'
#!/usr/bin/env bash
echo "Desplegando NubeFESC en producción..."
EOF

cat > "$BASE/app/.env" <<'EOF'
DB_USER=nubefesc
DB_PASSWORD=SuperSecreta2026
API_KEY=nf_live_no_compartir
EOF

cat > "$BASE/app/borrar_todo.sh" <<'EOF'
#!/usr/bin/env bash
# Script peligroso de pruebas viejas. Nadie debería poder ejecutarlo.
echo "Si esto fuera real, acabarías de borrar la base de datos."
EOF

printf 'app: nubefesc\npuerto: 8080\nentorno: produccion\n' > "$BASE/app/config.yml"
printf '<!DOCTYPE html>\n<html><body><h1>NubeFESC</h1><p>Muy pronto.</p></body></html>\n' > "$BASE/publico/index.html"
printf 'body { font-family: sans-serif; }\n' > "$BASE/publico/estilos.css"
printf '2026-12-09 10:00:01 GET / 200\n2026-12-09 10:00:07 GET /login 200\n' > "$BASE/logs/acceso.log"
printf '2026-12-09 10:03:12 ERROR conexión rechazada\n' > "$BASE/logs/errores.log"
head -c 2048 /dev/urandom > "$BASE/respaldos/.viejo/respaldo_2025.tar"

chown -R root:root "$BASE"
chmod 755 "$BASE" "$BASE"/app "$BASE"/publico "$BASE"/logs "$BASE"/respaldos "$BASE"/respaldos/.viejo
chmod 777 "$BASE"/compartido
chmod 644 "$BASE/LEEME.txt" "$BASE/app/deploy.sh" "$BASE/app/config.yml" "$BASE/publico/estilos.css" "$BASE/logs/errores.log"
chmod 666 "$BASE/app/.env" "$BASE/logs/acceso.log" "$BASE/respaldos/.viejo/respaldo_2025.tar"
chmod 777 "$BASE/app/borrar_todo.sh" "$BASE/publico/index.html"

cat > /usr/local/bin/revisar <<'REVISAR'
#!/usr/bin/env bash
# Revisa la evaluación de usuarios y permisos de NubeFESC.
BASE=/srv/nubefesc
CLAVE='nubefesc-2026-12'
if [ "$(id -u)" -ne 0 ]; then echo 'Ejecuta:  sudo revisar "Tu nombre completo"'; exit 1; fi
NOMBRE="${*:-}"
if [ -z "$NOMBRE" ]; then echo 'Escribe tu nombre:  sudo revisar "Tu nombre completo"'; exit 1; fi

modo() { stat -c '%a' "$1" 2>/dev/null | sed 's/.*\(...\)$/\1/'; }
existe() { [ -e "$1" ]; }
PUNTOS=0
item() { # número, descripción, resultado (0 = bien)
  if [ "$3" -eq 0 ]; then printf '  \033[32m✔\033[0m %2s  %s\n' "$1" "$2"; PUNTOS=$((PUNTOS + 1))
  else printf '  \033[31m✘\033[0m %2s  %s\n' "$1" "$2"; fi
}
ok() { "$@" >/dev/null 2>&1; echo $?; }

t1=$(ok getent group devops)
t2=1; if getent passwd ana >/dev/null && [ -d /home/ana ] && [ "$(getent passwd ana | cut -d: -f7)" = /bin/bash ]; then t2=0; fi
t3=1; if id -nG ana 2>/dev/null | tr ' ' '\n' | grep -qx devops; then t3=0; fi
t4=1; case "$(getent passwd webapp | cut -d: -f7)" in /usr/sbin/nologin|/sbin/nologin|/bin/false|/usr/bin/false) t4=0 ;; esac
t5=1; if existe "$BASE/app" && getent passwd ana >/dev/null && getent group devops >/dev/null \
  && [ -z "$(find "$BASE/app" \( ! -user ana -o ! -group devops \) -print -quit 2>/dev/null)" ]; then t5=0; fi
t6=1; [ "$(modo "$BASE/app/deploy.sh")" = 750 ] && t6=0
t7=1; [ "$(modo "$BASE/app/.env")" = 600 ] && t7=0
t8=1; if existe "$BASE/app/borrar_todo.sh" && [ -z "$(find "$BASE/app/borrar_todo.sh" -perm /111 2>/dev/null)" ]; then t8=0; fi
t9=1; if [ "$(stat -c '%G' "$BASE/compartido" 2>/dev/null)" = devops ] && [ "$(modo "$BASE/compartido")" = 770 ]; then t9=0; fi
t10=1; if [ "$(modo "$BASE/publico/index.html")" = 644 ] && existe "$BASE/respaldos/.viejo/respaldo_2025.tar" \
  && existe "$BASE/logs/acceso.log" && [ -z "$(find "$BASE" -type f -perm -o+w -print -quit 2>/dev/null)" ]; then t10=0; fi

FECHA=$(date '+%Y-%m-%d %H:%M:%S')
echo
echo "  NubeFESC · Evaluación de usuarios y permisos"
echo "  Estudiante: $NOMBRE"
echo "  Fecha:      $FECHA"
echo
item 1  "Existe el grupo devops" "$t1"
item 2  "Existe ana, con carpeta personal y shell /bin/bash" "$t2"
item 3  "ana pertenece al grupo devops" "$t3"
item 4  "webapp existe y no puede iniciar sesión" "$t4"
item 5  "Todo app/ pertenece a ana y al grupo devops" "$t5"
item 6  "deploy.sh: rwxr-x--- (750)" "$t6"
item 7  ".env: solo el dueño lee y escribe (600)" "$t7"
item 8  "borrar_todo.sh: nadie puede ejecutarlo" "$t8"
item 9  "compartido/: grupo devops, rwxrwx--- (770)" "$t9"
item 10 "index.html en 644 y ningún archivo escribible por otros" "$t10"
NOTA=$(awk -v p="$PUNTOS" 'BEGIN { printf "%.1f", p / 2 }')
CODIGO=$(printf '%s' "$NOMBRE|$PUNTOS|$FECHA|$CLAVE" | sha256sum | cut -c1-10)
echo
echo "  Puntaje: $PUNTOS / 10    Nota: $NOTA"
echo "  Código de verificación: $CODIGO"
echo
echo "  Toma una captura de esta pantalla completa y súbela a Classroom."
REVISAR
chmod 755 /usr/local/bin/revisar

echo
echo "Listo. El servidor de NubeFESC quedó en $BASE"
echo "  cat $BASE/LEEME.txt"
echo "  sudo revisar \"Tu nombre completo\""
