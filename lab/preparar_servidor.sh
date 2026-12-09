#!/usr/bin/env bash
# Prepara un servidor Ubuntu compartido para el Laboratorio 1 (solo para el docente).
#
#   sudo bash preparar_servidor.sh crear 30 'ClaveInicial2026'
#       Crea est01..est30 con esa contraseña inicial (se cambia en el primer ingreso),
#       habilita el ingreso por contraseña en SSH y crea el reto en cada carpeta personal.
#
#   sudo bash preparar_servidor.sh borrar 30
#       Borra los usuarios, sus carpetas y vuelve a dejar SSH como estaba.
#
# Necesita reto.sh en la misma carpeta. Úsalo solo en un servidor temporal de laboratorio.
set -eu

[ "$(id -u)" -eq 0 ] || { echo "Ejecuta con sudo."; exit 1; }

ACCION="${1:-}"
N="${2:-30}"
CLAVE="${3:-}"
DIR="$(cd "$(dirname "$0")" && pwd)"
CONF_SSH=/etc/ssh/sshd_config.d/01-laboratorio-fesc.conf

recargar_ssh() { systemctl reload ssh 2>/dev/null || systemctl reload sshd; }

case "$ACCION" in
  crear)
    [ -n "$CLAVE" ] || { echo "Falta la contraseña inicial: sudo bash $0 crear $N 'Clave'"; exit 1; }
    [ -f "$DIR/reto.sh" ] || { echo "No encuentro $DIR/reto.sh"; exit 1; }
    install -m 755 "$DIR/reto.sh" /usr/local/bin/crear-reto-lab1

    # El archivo 01-... se lee antes que 50-cloud-init.conf, y en sshd gana el primer valor.
    printf 'PasswordAuthentication yes\nKbdInteractiveAuthentication yes\n' > "$CONF_SSH"
    recargar_ssh

    for i in $(seq -w 1 "$N"); do
      u="est$i"
      id "$u" >/dev/null 2>&1 || useradd -m -s /bin/bash -c "Estudiante $i" "$u"
      echo "$u:$CLAVE" | chpasswd
      chage -d 0 "$u"
      chmod 750 "/home/$u"
      [ -d "/home/$u/reto" ] || runuser -u "$u" -- bash /usr/local/bin/crear-reto-lab1 "/home/$u/reto" >/dev/null
      echo "Listo: $u"
    done

    echo ""
    echo "Conexión para el tablero:"
    for ip in $(hostname -I); do echo "  ssh estXX@$ip"; done
    echo "  Contraseña inicial: la que pasaste. El sistema pide cambiarla al entrar."
    ;;
  borrar)
    for i in $(seq -w 1 "$N"); do
      u="est$i"
      if id "$u" >/dev/null 2>&1; then userdel -r "$u" 2>/dev/null || true; echo "Borrado: $u"; fi
    done
    rm -f "$CONF_SSH" /usr/local/bin/crear-reto-lab1
    recargar_ssh
    ;;
  *)
    echo "Uso:"
    echo "  sudo bash $0 crear 30 'ClaveInicial'"
    echo "  sudo bash $0 borrar 30"
    exit 1
    ;;
esac
