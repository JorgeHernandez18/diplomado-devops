#!/usr/bin/env bash
# Laboratorio 3 · Redes y SSH
# Crea ~/lab3 con las misiones, levanta unos servicios de práctica y deja el comando ./revisar.
# Uso:            curl -fsSL <url-del-sitio>/lab/lab3.sh | sudo bash
# Empezar de 0:   curl -fsSL <url-del-sitio>/lab/lab3.sh | sudo bash -s reiniciar
set -u
# Todo va entre llaves para que bash lea el script completo antes de ejecutarlo (seguro con curl | bash).
{
if [ "$(id -u)" -ne 0 ]; then
  echo "Este laboratorio instala servicios: ejecútalo con sudo."
  echo "  curl -fsSL <url>/lab/lab3.sh | sudo bash"
  exit 1
fi

USUARIO="${SUDO_USER:-root}"
CASA=$(getent passwd "$USUARIO" | cut -d: -f6)
DESTINO="$CASA/lab3"
ESTADO=/var/lib/lab3
OPT=/opt/lab3

if [ "${1:-}" = "reiniciar" ]; then
  pkill -f "$OPT/servicio.py" 2>/dev/null
  rm -rf "$DESTINO" "$ESTADO" "$OPT"
  if grep -q 'tienda\.fesc\.local' /etc/hosts; then
    grep -v 'tienda\.fesc\.local' /etc/hosts > /tmp/hosts.lab3 && cat /tmp/hosts.lab3 > /etc/hosts; rm -f /tmp/hosts.lab3
  fi
  echo "Laboratorio 3 borrado. Vuelve a ejecutar el comando sin 'reiniciar' para crearlo de nuevo."
  echo "(El usuario deploy, tus llaves y las reglas de ufw no se tocan.)"
  exit 0
fi

if [ -e "$DESTINO" ]; then
  echo "Ya existe $DESTINO. Tu avance sigue ahí:  cd ~/lab3 && cat LEEME.txt"
  echo "Para empezar de cero:  curl -fsSL <url>/lab/lab3.sh | sudo bash -s reiniciar"
  exit 1
fi

# ---------- 1. Herramientas ----------
FALTAN=()
command -v ip >/dev/null 2>&1      || FALTAN+=(iproute2)
command -v python3 >/dev/null 2>&1 || FALTAN+=(python3)
command -v ssh >/dev/null 2>&1     || FALTAN+=(openssh-client)
[ -x /usr/sbin/sshd ]              || FALTAN+=(openssh-server)
command -v ufw >/dev/null 2>&1     || FALTAN+=(ufw)
command -v dig >/dev/null 2>&1     || FALTAN+=(dnsutils)
command -v curl >/dev/null 2>&1    || FALTAN+=(curl)
if [ ${#FALTAN[@]} -gt 0 ]; then
  echo "Instalando: ${FALTAN[*]} (puede tardar un minuto)..."
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq </dev/null >/dev/null 2>&1
  apt-get install -y -qq "${FALTAN[@]}" </dev/null >/dev/null 2>&1 || { echo "No se pudo instalar ${FALTAN[*]}. ¿Hay internet?"; exit 1; }
fi

# ---------- 2. Servidor SSH encendido ----------
escucha22() { ss -tln 2>/dev/null | grep -qE '[:.]22[[:space:]]'; }
if ! escucha22; then
  ssh-keygen -A >/dev/null 2>&1
  if [ -d /run/systemd/system ]; then systemctl start ssh >/dev/null 2>&1 || systemctl start sshd >/dev/null 2>&1; fi
  if ! escucha22; then mkdir -p /run/sshd; /usr/sbin/sshd >/dev/null 2>&1 || service ssh start >/dev/null 2>&1; fi
fi
escucha22 || echo "Aviso: el servidor SSH no quedó encendido. Las misiones 5 y 6 lo necesitan; avisa al docente."

# ---------- 3. Servicios de práctica ----------
mkdir -p "$ESTADO" "$OPT"
chmod 700 "$ESTADO"

libre() { ! ss -tln 2>/dev/null | grep -qE "[:.]$1[[:space:]]"; }
puerto() {
  local p
  while :; do
    p=$((20000 + RANDOM % 10000))
    libre "$p" && ! grep -q "=$p\$" "$ESTADO/estado" 2>/dev/null && { echo "$p"; return; }
  done
}
bandera() { printf 'FESC-%s' "$(od -An -N3 -tx1 /dev/urandom | tr -d ' \n' | tr 'a-f' 'A-F')"; }

: > "$ESTADO/estado"
for v in PUERTO_API PUERTO_TIENDA PUERTO_TRAMPA1 PUERTO_TRAMPA2; do
  echo "$v=$(puerto)" >> "$ESTADO/estado"
done
{
  echo "BANDERA_API=$(bandera)"
  echo "BANDERA_TIENDA=$(bandera)"
  echo "USUARIO=$USUARIO"
} >> "$ESTADO/estado"

cat > "$OPT/servicio.py" <<'PY'
# Servicios web de práctica del Laboratorio 3. Uso: servicio.py MODO PUERTO DATO [EXTRA]
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

MODO, PUERTO, DATO = sys.argv[1], int(sys.argv[2]), sys.argv[3]
EXTRA = sys.argv[4] if len(sys.argv) > 4 else ""

class Manejador(BaseHTTPRequestHandler):
    def do_GET(self):
        if MODO == "api":
            texto = ("API de inventario de TiendaFESC\n"
                     f"BANDERA_API={DATO}\n"
                     f"Para la misión 3: la tienda atiende en http://tienda.fesc.local:{EXTRA}\n")
        elif MODO == "tienda":
            nombre = self.headers.get("Host", "").split(":")[0]
            if nombre == "tienda.fesc.local":
                texto = f"Bienvenido a la tienda de TiendaFESC\nBANDERA_TIENDA={DATO}\n"
            else:
                texto = (f"Esta tienda solo atiende por su nombre: http://tienda.fesc.local:{PUERTO}\n"
                         "Tu máquina todavía no sabe qué IP tiene ese nombre. Pista: /etc/hosts\n")
        else:
            texto = "Aquí no es: este servicio es una trampa. Sigue buscando.\n"
        cuerpo = texto.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def log_message(self, *args):
        pass

HTTPServer(("127.0.0.1", PUERTO), Manejador).serve_forever()
PY

cat > "$OPT/iniciar-servicios" <<'SH'
#!/usr/bin/env bash
# Enciende los servicios de práctica que estén apagados (por ejemplo, después de reiniciar WSL).
. /var/lib/lab3/estado
arrancar() { # modo puerto dato extra
  ss -tln 2>/dev/null | grep -qE "[:.]$2[[:space:]]" && return
  setsid nohup python3 /opt/lab3/servicio.py "$@" >/dev/null 2>&1 < /dev/null &
}
arrancar api    "$PUERTO_API"    "$BANDERA_API" "$PUERTO_TIENDA"
arrancar tienda "$PUERTO_TIENDA" "$BANDERA_TIENDA"
arrancar trampa "$PUERTO_TRAMPA1" x
arrancar trampa "$PUERTO_TRAMPA2" x
sleep 1
SH
chmod 755 "$OPT/iniciar-servicios"
"$OPT/iniciar-servicios"

# ---------- 4. Carpeta del estudiante ----------
mkdir -p "$DESTINO"
cat > "$DESTINO/LEEME.txt" <<'EOF'
==============================================================
  LABORATORIO 3 · Redes y SSH
==============================================================

Anota tus respuestas en ~/lab3/respuestas.txt (nano respuestas.txt).
Para saber cómo vas:      sudo ./revisar
Para generar tu entrega:  sudo ./revisar "Nombre 1 y Nombre 2"
(En Killercoda ya eres root: si sudo no existe, quítalo.)

--- PARTE A · REDES -------------------------------------------

1  ¿DÓNDE ESTOY?
   Averigua la IP de tu máquina y su puerta de enlace (gateway).
   Comandos: ip a   ·   ip route
   Anota MI_IP y MI_GATEWAY.

2  EL SERVICIO ESCONDIDO
   En esta máquina hay tres servicios web escuchando en puertos
   entre 20000 y 29999. Uno es la API de la tienda; los otros
   dos son trampas.
   Comandos: sudo ss -tlnp   ·   curl http://localhost:PUERTO
   Anota PUERTO_API y BANDERA_API.

3  DNS CASERO
   La API te dice en qué puerto vive la tienda, pero la tienda
   solo atiende si la llamas por su nombre: tienda.fesc.local
   Enséñale a tu máquina que ese nombre es 127.0.0.1
   (pista: sudo nano /etc/hosts) y luego visítala con curl.
   Anota BANDERA_TIENDA.

--- PARTE B · SSH Y FIREWALL ----------------------------------

4  TU PAR DE LLAVES
   Crea tu par de llaves ed25519 (Enter a todas las preguntas):
   ssh-keygen -t ed25519
   Deben quedar ~/.ssh/id_ed25519 (privada) y ~/.ssh/id_ed25519.pub (pública).

5  ENTRAR SIN CONTRASEÑA
   Crea el usuario deploy (con carpeta y bash), copia TU llave
   pública a /home/deploy/.ssh/authorized_keys y deja la carpeta
   y el archivo con dueño deploy y permisos 700 y 600.
   Debe funcionar sin pedir contraseña:  ssh deploy@localhost

6  EL PORTERO (firewall)
   Agrega estas reglas a ufw SIN activarlo (no uses ufw enable):
   permitir 22/tcp, 80/tcp y 443/tcp · denegar 3306/tcp
   Compruébalas con:  sudo ufw show added

EXTRA (no cuenta para la nota)
   a) En ~/.ssh/config crea el alias "servidor" para entrar con: ssh servidor
   b) Agrega tu llave pública a GitHub y prueba: ssh -T git@github.com
EOF

cat > "$DESTINO/respuestas.txt" <<'EOF'
# Laboratorio 3 · escribe cada respuesta después del =, sin espacios
# Misión 1
MI_IP=
MI_GATEWAY=
# Misión 2
PUERTO_API=
BANDERA_API=
# Misión 3
BANDERA_TIENDA=
EOF

cat > "$DESTINO/revisar" <<'REVISAR'
#!/usr/bin/env bash
# Revisa el Laboratorio 3. Uso: sudo ./revisar   o   sudo ./revisar "Nombres de la pareja"
if [ "$(id -u)" -ne 0 ]; then
  echo "Ejecútalo con sudo:  sudo ./revisar"
  exit 1
fi
cd "$(dirname "$0")" || exit 1
NOMBRES="${*:-}"
CLAVE='lab3-redes-2026-12'
[ -f /var/lib/lab3/estado ] || { echo "No encuentro el laboratorio. Vuelve a ejecutar el comando curl del inicio."; exit 1; }
. /var/lib/lab3/estado
/opt/lab3/iniciar-servicios
CASA=$(getent passwd "$USUARIO" | cut -d: -f6)
LOGRADAS=0
RESUMEN=""

valor() { # lee CLAVE=valor de respuestas.txt, sin espacios ni comillas
  grep -E "^[[:space:]]*$1[[:space:]]*=" respuestas.txt 2>/dev/null | tail -n 1 | cut -d= -f2- | tr -d " \t\r\"'"
}
como_usuario() {
  if [ "$USUARIO" = "root" ]; then "$@"; else sudo -u "$USUARIO" -H "$@"; fi
}

m1() {
  local ip gw ips gws
  ip=$(valor MI_IP); gw=$(valor MI_GATEWAY)
  [ -n "$ip" ] || { echo "escribe MI_IP en respuestas.txt"; return 1; }
  ips=$(ip -4 -o addr show scope global | awk '{print $4}' | cut -d/ -f1)
  echo "$ips" | grep -qxF "$ip" || {
    [ "${ip#127.}" != "$ip" ] && { echo "127.x.x.x es la de loopback (lo); busca la de la otra tarjeta en ip a"; return 1; }
    echo "MI_IP no es una IP de esta máquina: mira las líneas inet de ip a"; return 1; }
  gws=$(ip -4 route show default | awk '{print $3}')
  [ -n "$gw" ] || { echo "escribe MI_GATEWAY en respuestas.txt"; return 1; }
  echo "$gws" | grep -qxF "$gw" || { echo "MI_GATEWAY no coincide: es la IP que sale después de 'default via' en ip route"; return 1; }
}

m2() {
  local p b
  p=$(valor PUERTO_API); b=$(valor BANDERA_API)
  [ -n "$p" ] || { echo "escribe PUERTO_API en respuestas.txt"; return 1; }
  if [ "$p" = "$PUERTO_TRAMPA1" ] || [ "$p" = "$PUERTO_TRAMPA2" ]; then echo "ese puerto es una trampa: prueba los otros con curl"; return 1; fi
  [ "$p" = "$PUERTO_TIENDA" ] && { echo "ese puerto es el de la tienda (misión 3), no el de la API"; return 1; }
  [ "$p" = "$PUERTO_API" ] || { echo "PUERTO_API no es correcto: usa sudo ss -tlnp y prueba cada puerto con curl"; return 1; }
  [ "$b" = "$BANDERA_API" ] || { echo "BANDERA_API no coincide: cópiala tal cual la muestra curl"; return 1; }
}

m3() {
  local r b
  r=$(getent hosts tienda.fesc.local | awk '{print $1}' | head -n 1)
  [ -n "$r" ] || { echo "tu máquina no conoce tienda.fesc.local: agrega la línea '127.0.0.1 tienda.fesc.local' a /etc/hosts"; return 1; }
  [ "$r" = "127.0.0.1" ] || { echo "tienda.fesc.local apunta a $r; debe ser 127.0.0.1"; return 1; }
  curl -s --max-time 5 "http://tienda.fesc.local:$PUERTO_TIENDA/" | grep -q "BANDERA_TIENDA" || { echo "la tienda no responde por su nombre; ¿usaste el puerto que dio la API?"; return 1; }
  b=$(valor BANDERA_TIENDA)
  [ "$b" = "$BANDERA_TIENDA" ] || { echo "BANDERA_TIENDA no coincide: cópiala tal cual la muestra curl"; return 1; }
}

m4() {
  local k="$CASA/.ssh/id_ed25519"
  [ -f "$k" ] || { echo "no existe ~/.ssh/id_ed25519: ejecuta ssh-keygen -t ed25519 (como tu usuario, sin sudo)"; return 1; }
  [ -f "$k.pub" ] || { echo "falta la llave pública ~/.ssh/id_ed25519.pub"; return 1; }
  [ "$(stat -c %U "$k")" = "$USUARIO" ] || { echo "tu llave privada debe ser tuya (la creaste con sudo): bórrala y créala sin sudo"; return 1; }
  [ "$(stat -c %a "$k")" = "600" ] || { echo "la llave privada debe tener permisos 600"; return 1; }
  grep -q "^ssh-ed25519 " "$k.pub" || { echo "la llave pública no es ed25519"; return 1; }
}

m5() {
  local d k pub
  getent passwd deploy >/dev/null || { echo "no existe el usuario deploy: sudo useradd -m -s /bin/bash deploy"; return 1; }
  d=$(getent passwd deploy | cut -d: -f6)
  [ -d "$d" ] || { echo "deploy no tiene carpeta personal (usa useradd -m)"; return 1; }
  [ "$(getent passwd deploy | cut -d: -f7)" = "/bin/bash" ] || { echo "deploy debe tener la shell /bin/bash"; return 1; }
  pub="$CASA/.ssh/id_ed25519.pub"
  [ -f "$pub" ] || { echo "primero completa la misión 4"; return 1; }
  k="$d/.ssh/authorized_keys"
  [ -f "$k" ] || { echo "no existe $k"; return 1; }
  grep -qF "$(awk '{print $2}' "$pub")" "$k" || { echo "authorized_keys no tiene TU llave pública (cat ~/.ssh/id_ed25519.pub)"; return 1; }
  [ "$(stat -c %U "$d/.ssh")" = "deploy" ] && [ "$(stat -c %U "$k")" = "deploy" ] || { echo "la carpeta .ssh y authorized_keys deben ser de deploy: sudo chown -R deploy:deploy $d/.ssh"; return 1; }
  [ "$(stat -c %a "$d/.ssh")" = "700" ] || { echo "la carpeta $d/.ssh debe tener permisos 700"; return 1; }
  [ "$(stat -c %a "$k")" = "600" ] || { echo "authorized_keys debe tener permisos 600"; return 1; }
  local quien
  quien=$(como_usuario ssh -n -o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
          -o LogLevel=ERROR -o ConnectTimeout=5 -i "$CASA/.ssh/id_ed25519" deploy@localhost whoami 2>/dev/null </dev/null)
  [ "$quien" = "deploy" ] || { echo "todo parece en orden, pero ssh deploy@localhost no entra; ¿está encendido el servidor SSH? (sudo ss -tlnp | grep :22)"; return 1; }
}

m6() {
  local reglas
  reglas=$(ufw show added 2>/dev/null | grep -E '^ufw ' | sed 's/^ufw //; s/ (v6)//')
  [ -n "$reglas" ] || { echo "no hay reglas en ufw todavía: sudo ufw allow 22/tcp"; return 1; }
  echo "$reglas" | grep -qiE '^(allow|limit)( in)? (22(/tcp)?|openssh|ssh)$' || { echo "falta permitir SSH: sudo ufw allow 22/tcp"; return 1; }
  echo "$reglas" | grep -qiE '^allow( in)? (80(/tcp)?|http|nginx http)$'      || { echo "falta permitir HTTP: sudo ufw allow 80/tcp"; return 1; }
  echo "$reglas" | grep -qiE '^allow( in)? (443(/tcp)?|https|nginx https)$'   || { echo "falta permitir HTTPS: sudo ufw allow 443/tcp"; return 1; }
  echo "$reglas" | grep -qiE '^allow( in)? 3306' && { echo "¡estás permitiendo 3306! bórrala con: sudo ufw delete allow 3306/tcp"; return 1; }
  echo "$reglas" | grep -qiE '^(deny|reject)( in)? 3306(/tcp)?$'              || { echo "falta denegar la base de datos: sudo ufw deny 3306/tcp"; return 1; }
}

titulos=("" "¿Dónde estoy?" "El servicio escondido" "DNS casero" "Tu par de llaves" "Entrar sin contraseña" "El portero (firewall)")
echo
echo "  Laboratorio 3 · Redes y SSH"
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
  echo "  Para generar tu entrega:  sudo ./revisar \"Nombre 1 y Nombre 2\""
  exit 0
fi

FECHA=$(date '+%Y-%m-%d %H:%M:%S')
CODIGO=$(printf '%s' "$NOMBRES|$LOGRADAS|$FECHA|$CLAVE" | sha256sum | cut -c1-10)
{
  echo "LABORATORIO 3 · Redes y SSH"
  echo "Pareja: $NOMBRES"
  echo "Fecha:  $FECHA"
  echo "Logradas: $LOGRADAS / 6    Código: $CODIGO"
  echo
  printf '%s' "$RESUMEN"
  echo
  echo "==================== respuestas.txt ===================="
  grep -v '^#' respuestas.txt
  echo "==================== /etc/hosts (tienda) ===================="
  grep tienda /etc/hosts
  echo "==================== ls -la /home/deploy/.ssh ===================="
  ls -la "$(getent passwd deploy | cut -d: -f6)/.ssh" 2>/dev/null || echo "(no existe)"
  echo "==================== ufw show added ===================="
  ufw show added 2>/dev/null | grep '^ufw'
} > entrega_lab3.txt
chown "$USUARIO" entrega_lab3.txt
echo "  Código: $CODIGO"
echo
echo "  Entrega lista en ~/lab3/entrega_lab3.txt"
echo "  Muéstrala con:  cat ~/lab3/entrega_lab3.txt"
echo "  Copia todo el texto y pégalo en la tarea Laboratorio 3 de Classroom."
REVISAR
chmod 755 "$DESTINO/revisar"
chown -R "$USUARIO" "$DESTINO"

echo
echo "Laboratorio 3 creado en $DESTINO"
echo "  cd ~/lab3 && cat LEEME.txt"
}
