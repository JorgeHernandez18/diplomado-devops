#!/usr/bin/env bash
# Evaluación práctica · Usuarios y permisos · Clase 2
# Crea el servidor de "TiendaFESC" en /srv/tiendafesc con una variante al azar (A, B, C o D),
# escribe las tareas en /srv/tiendafesc/TAREAS.txt e instala el comando `revisar`.
# Uso:  curl -fsSL <url-del-sitio>/lab/evaluacion.sh | sudo bash
#       curl -fsSL <url-del-sitio>/lab/evaluacion.sh | sudo bash -s -- reiniciar   (empezar de cero)
# Úsalo solo en una máquina de práctica (Killercoda, WSL o una VM): crea usuarios y carpetas en /srv.
set -eu

BASE=/srv/tiendafesc
ESTADO=/var/lib/tiendafesc
MODO="${1:-crear}"

if [ "$(uname -s)" != "Linux" ]; then
  echo "Esta evaluación necesita Linux (Killercoda o WSL)."; exit 1
fi
if [ "$(id -u)" -ne 0 ]; then
  echo "Necesitas permisos de administrador. Ejecuta el comando con sudo:"
  echo "  curl -fsSL <url>/lab/evaluacion.sh | sudo bash"; exit 1
fi

# Variante: grupo, integrante, exempleado y permisos pedidos.
variante() {
  case "$1" in
    A) G=ventas;  U=laura; X=carlos; M1=750; M2=600; M3=770 ;;
    B) G=soporte; U=mateo; X=julian; M1=740; M2=640; M3=750 ;;
    C) G=backend; U=sofia; X=camila; M1=754; M2=400; M3=775 ;;
    D) G=infra;   U=diego; X=andres; M1=710; M2=440; M3=770 ;;
  esac
}

limpiar() {
  if [ -f "$ESTADO/variante" ]; then
    variante "$(cat "$ESTADO/variante")"
    userdel -r "$U" >/dev/null 2>&1 || true
    userdel -r "$X" >/dev/null 2>&1 || true
    groupdel "$G" >/dev/null 2>&1 || true
  fi
  rm -rf "$BASE" "$ESTADO" /usr/local/bin/revisar
}

case "$MODO" in
  reiniciar) limpiar ;;
  crear)
    if [ -e "$BASE" ] || [ -e "$ESTADO" ]; then
      echo "La evaluación ya existe en esta máquina:  cat $BASE/TAREAS.txt"
      echo "Para empezar de cero:  curl -fsSL <url>/lab/evaluacion.sh | sudo bash -s -- reiniciar"
      exit 1
    fi ;;
  *) echo "Modo desconocido: $MODO (usa crear o reiniciar)"; exit 1 ;;
esac

V=$(printf 'ABCD' | cut -c$(( $(od -An -N1 -tu1 /dev/urandom | tr -d ' ') % 4 + 1 )))
variante "$V"
for n in "$U" "$X"; do
  if getent passwd "$n" >/dev/null; then echo "El usuario $n ya existe en esta máquina. Usa otra terminal limpia."; exit 1; fi
done
if getent group "$G" >/dev/null; then echo "El grupo $G ya existe en esta máquina. Usa otra terminal limpia."; exit 1; fi

mkdir -p "$ESTADO"; chmod 700 "$ESTADO"; echo "$V" > "$ESTADO/variante"

# rwx 750 -> rwxr-x---
rwx() {
  local s="" d
  for d in $(echo "$1" | fold -w1); do
    [ $((d & 4)) -ne 0 ] && s="${s}r" || s="${s}-"
    [ $((d & 2)) -ne 0 ] && s="${s}w" || s="${s}-"
    [ $((d & 1)) -ne 0 ] && s="${s}x" || s="${s}-"
  done
  echo "$s"
}

# El exempleado ya existe y todavía puede entrar.
useradd -m -s /bin/bash -c "Exempleado de TiendaFESC" "$X"

mkdir -p "$BASE"/tienda/config "$BASE"/equipo "$BASE"/publico "$BASE"/logs/.rotados

cat > "$BASE/LEEME.txt" <<'EOF'
==============================================================
  TIENDAFESC · Auditoría de permisos · Evaluación individual
==============================================================

TiendaFESC abre su tienda en línea el viernes. La auditoría
encontró problemas: un exempleado todavía puede entrar, las
credenciales las puede leer cualquiera y hay archivos que
cualquier usuario podría modificar.

Tus 10 tareas están en TAREAS.txt (en esta misma carpeta).
Cuando quieras ver cómo vas:

    sudo revisar "Tu nombre completo"

Puedes revisar las veces que quieras. Vale la captura que subas.
No borres archivos: arregla sus dueños y permisos.
EOF

cat > "$BASE/TAREAS.txt" <<EOF
==============================================================
  TIENDAFESC · Variante $V · Las 10 tareas (0.5 cada una)
==============================================================
Todas las rutas están dentro de $BASE

 1. Crea el grupo $G.
 2. Crea el usuario $U con carpeta personal en /home/$U
    y shell /bin/bash.
 3. Agrega a $U al grupo $G.
 4. $X ya no trabaja aquí: bloquéale el inicio de sesión
    cambiando su shell a /usr/sbin/nologin. NO lo borres.
 5. La carpeta tienda/ y todo lo que contiene deben pertenecer
    al usuario $U y al grupo $G.
 6. tienda/publicar.sh debe quedar exactamente así:  $(rwx "$M1")
 7. tienda/.credenciales debe quedar exactamente así:  $(rwx "$M2")
 8. La carpeta equipo/ debe pertenecer al grupo $G
    y quedar exactamente así:  $(rwx "$M3")
 9. tienda/limpiar_bd.sh: nadie (dueño, grupo ni otros) puede
    ejecutarlo, y solo el dueño puede modificarlo.
10. En todo $BASE no puede quedar ningún archivo
    que los demás (otros) puedan modificar. Hay algunos ocultos.
EOF

cat > "$BASE/tienda/publicar.sh" <<'EOF'
#!/usr/bin/env bash
echo "Publicando TiendaFESC..."
EOF

cat > "$BASE/tienda/.credenciales" <<'EOF'
DB_USUARIO=tiendafesc
DB_CLAVE=Viernes2026!
PASARELA_PAGOS=tf_live_no_compartir
EOF

cat > "$BASE/tienda/limpiar_bd.sh" <<'EOF'
#!/usr/bin/env bash
# Borra la base de datos de pruebas. Peligroso en producción.
echo "Si esto fuera real, acabarías de borrar todos los pedidos."
EOF

printf 'tienda: tiendafesc\npuerto: 8080\nentorno: produccion\n' > "$BASE/tienda/config/tienda.yml"
printf -- '- Revisar permisos antes del viernes\n- Quitarle el acceso al exempleado\n' > "$BASE/equipo/.pendientes.txt"
printf 'Reunión del equipo: jueves 7 a.m.\n' > "$BASE/equipo/reunion.txt"
printf '<!DOCTYPE html>\n<html><body><h1>TiendaFESC</h1><p>Abrimos el viernes.</p></body></html>\n' > "$BASE/publico/index.html"
printf 'body { font-family: sans-serif; }\n' > "$BASE/publico/estilos.css"
printf 'Options -Indexes\n' > "$BASE/publico/.htaccess"
printf '2026-12-09 10:00:01 pedido 1001 pagado\n2026-12-09 10:04:37 pedido 1002 pagado\n' > "$BASE/logs/pedidos.log"
printf '2026-12-01 08:00:00 pedido 0001 de prueba\n' > "$BASE/logs/.rotados/pedidos.1.log"

chown -R root:root "$BASE"
chmod 755 "$BASE" "$BASE"/tienda "$BASE"/tienda/config "$BASE"/publico "$BASE"/logs "$BASE"/logs/.rotados
chmod 777 "$BASE"/equipo
chmod 644 "$BASE/LEEME.txt" "$BASE/TAREAS.txt" "$BASE/tienda/config/tienda.yml" "$BASE/publico/estilos.css" "$BASE/equipo/reunion.txt"
chmod 666 "$BASE/tienda/publicar.sh" "$BASE/tienda/.credenciales" "$BASE/publico/index.html" "$BASE/publico/.htaccess" \
  "$BASE/equipo/.pendientes.txt" "$BASE/logs/.rotados/pedidos.1.log"
chmod 646 "$BASE/logs/pedidos.log"
chmod 777 "$BASE/tienda/limpiar_bd.sh"

cat > /usr/local/bin/revisar <<'REVISAR'
#!/usr/bin/env bash
# Revisa la evaluación de usuarios y permisos de TiendaFESC.
BASE=/srv/tiendafesc
CLAVE='tiendafesc-2026-12'
if [ "$(id -u)" -ne 0 ]; then echo 'Ejecuta:  sudo revisar "Tu nombre completo"'; exit 1; fi
NOMBRE="${*:-}"
if [ -z "$NOMBRE" ]; then echo 'Escribe tu nombre:  sudo revisar "Tu nombre completo"'; exit 1; fi
V=$(cat /var/lib/tiendafesc/variante 2>/dev/null)
case "$V" in
  A) G=ventas;  U=laura; X=carlos; M1=750; M2=600; M3=770 ;;
  B) G=soporte; U=mateo; X=julian; M1=740; M2=640; M3=750 ;;
  C) G=backend; U=sofia; X=camila; M1=754; M2=400; M3=775 ;;
  D) G=infra;   U=diego; X=andres; M1=710; M2=440; M3=770 ;;
  *) echo "No encuentro la evaluación en esta máquina. Créala de nuevo con el comando de la página."; exit 1 ;;
esac

modo() { stat -c '%a' "$1" 2>/dev/null | sed 's/.*\(...\)$/\1/'; }
PUNTOS=0
item() { # número, descripción, resultado (0 = bien)
  if [ "$3" -eq 0 ]; then printf '  \033[32m✔\033[0m %2s  %s\n' "$1" "$2"; PUNTOS=$((PUNTOS + 1))
  else printf '  \033[31m✘\033[0m %2s  %s\n' "$1" "$2"; fi
}
ARCHIVOS="LEEME.txt TAREAS.txt tienda/publicar.sh tienda/.credenciales tienda/limpiar_bd.sh tienda/config/tienda.yml
equipo/.pendientes.txt equipo/reunion.txt publico/index.html publico/estilos.css publico/.htaccess
logs/pedidos.log logs/.rotados/pedidos.1.log"
completos=0; for f in $ARCHIVOS; do [ -f "$BASE/$f" ] || completos=1; done

t1=1; getent group "$G" >/dev/null 2>&1 && t1=0
t2=1; if getent passwd "$U" >/dev/null && [ -d "/home/$U" ] && [ "$(getent passwd "$U" | cut -d: -f7)" = /bin/bash ]; then t2=0; fi
t3=1; if id -nG "$U" 2>/dev/null | tr ' ' '\n' | grep -qx "$G"; then t3=0; fi
t4=1; if [ -d "/home/$X" ]; then case "$(getent passwd "$X" | cut -d: -f7)" in
  /usr/sbin/nologin|/sbin/nologin|/bin/false|/usr/bin/false) t4=0 ;; esac; fi
t5=1; if [ -d "$BASE/tienda" ] && getent passwd "$U" >/dev/null && getent group "$G" >/dev/null \
  && [ -z "$(find "$BASE/tienda" \( ! -user "$U" -o ! -group "$G" \) -print -quit 2>/dev/null)" ]; then t5=0; fi
t6=1; [ "$(modo "$BASE/tienda/publicar.sh")" = "$M1" ] && t6=0
t7=1; [ "$(modo "$BASE/tienda/.credenciales")" = "$M2" ] && t7=0
t8=1; if [ "$(stat -c '%G' "$BASE/equipo" 2>/dev/null)" = "$G" ] && [ "$(modo "$BASE/equipo")" = "$M3" ]; then t8=0; fi
t9=1; if [ -f "$BASE/tienda/limpiar_bd.sh" ] && [ -z "$(find "$BASE/tienda/limpiar_bd.sh" -perm /133 2>/dev/null)" ]; then t9=0; fi
t10=1; if [ "$completos" -eq 0 ] && [ -z "$(find "$BASE" -type f -perm -o+w -print -quit 2>/dev/null)" ]; then t10=0; fi

FECHA=$(date '+%Y-%m-%d %H:%M:%S')
echo
echo "  TiendaFESC · Evaluación de usuarios y permisos · Variante $V"
echo "  Estudiante: $NOMBRE"
echo "  Fecha:      $FECHA"
echo
item 1  "Existe el grupo $G" "$t1"
item 2  "Existe $U, con carpeta personal y shell /bin/bash" "$t2"
item 3  "$U pertenece al grupo $G" "$t3"
item 4  "$X sigue existiendo y ya no puede iniciar sesión" "$t4"
item 5  "Todo tienda/ pertenece a $U y al grupo $G" "$t5"
item 6  "Permisos de tienda/publicar.sh" "$t6"
item 7  "Permisos de tienda/.credenciales" "$t7"
item 8  "Grupo y permisos de equipo/" "$t8"
item 9  "limpiar_bd.sh: nadie lo ejecuta, solo el dueño lo modifica" "$t9"
item 10 "Ningún archivo modificable por otros (y ninguno borrado)" "$t10"
NOTA=$(awk -v p="$PUNTOS" 'BEGIN { printf "%.1f", p / 2 }')
CODIGO=$(printf '%s' "$NOMBRE|$PUNTOS|$V|$FECHA|$CLAVE" | sha256sum | cut -c1-10)
echo
echo "  Puntaje: $PUNTOS / 10    Nota: $NOTA"
echo "  Código de verificación: $CODIGO"
echo
echo "  Toma una captura de esta pantalla completa y súbela a Classroom."
REVISAR
chmod 755 /usr/local/bin/revisar

echo
echo "Listo. Te tocó la variante $V. El servidor de TiendaFESC quedó en $BASE"
echo
cat "$BASE/TAREAS.txt"
echo
echo "Para volver a ver las tareas:  cat $BASE/TAREAS.txt"
echo "Para revisar tu nota:          sudo revisar \"Tu nombre completo\""
