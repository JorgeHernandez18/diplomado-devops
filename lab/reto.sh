#!/usr/bin/env bash
# Laboratorio 1 · La búsqueda del tesoro en Linux
# Crea el reto en ~/reto (o en la carpeta que se pase como primer argumento).
# Uso:  curl -fsSL <url-del-sitio>/lab/reto.sh | bash
set -eu

DESTINO="${1:-$HOME/reto}"

if [ -e "$DESTINO" ]; then
  echo "Ya existe $DESTINO."
  echo "Para empezar de nuevo:  rm -rf \"$DESTINO\"  y vuelve a ejecutar este comando."
  exit 1
fi

dec() { printf '%s' "$1" | base64 -d 2>/dev/null || printf '%s' "$1" | base64 -D; }

B1='RkxBR3twdW50b19vY3VsdG9fNDgyMX0='
B2='RkxBR3tydXRhc19wcm9mdW5kYXNfNzMxOX0='
B3='RkxBR3tncmVwX2xvX2VuY3VlbnRyYV8yNjU0fQ=='
B4='RkxBR3tndWlvbl9hbF9pbmljaW9fOTA4N30='
B5='RkxBR3t5YV9lc19lamVjdXRhYmxlXzM1NDJ9'
B6='RkxBR3tmaW5kX3Bvcl90YW1hbm9fNjE3MH0='

mkdir -p "$DESTINO"/nivel1 "$DESTINO"/nivel3 "$DESTINO"/nivel4 "$DESTINO"/nivel5 "$DESTINO"/nivel6

cat > "$DESTINO/LEEME.txt" <<'EOF'
==============================================================
  LA BÚSQUEDA DEL TESORO EN LINUX · Diplomado Cloud y DevOps
==============================================================

Hay 6 banderas escondidas en esta carpeta. Todas tienen la forma
FLAG{...}. Cuando encuentres una, pégala en la página del
laboratorio para verificarla.

  nivel1  Lo invisible        La bandera está aquí, pero ls no la muestra.
  nivel2  La bodega profunda  Estantes, cajas, sobres... solo uno la tiene.
  nivel3  Aguja en el pajar   5000 líneas de registro. Una es la buena.
  nivel4  El nombre tramposo  Un archivo cuyo nombre empieza con guion.
  nivel5  Permiso denegado    Un script que no se deja ejecutar.
  nivel6  El peso exacto      40 archivos; la bandera pesa 1337 bytes.

Reglas:
  - Solo terminal. Nada de interfaces gráficas.
  - Uno escribe, el otro lee el manual (man comando). Cambien de rol.
  - Si borras algo por accidente:  rm -rf ~/reto  y vuelve a crear el reto.

Empieza con:  cd nivel1
EOF

# Nivel 1: archivo oculto
printf 'Aquí no está la bandera.\n¿Seguro que viste TODO lo que hay en esta carpeta?\n' > "$DESTINO/nivel1/notas.txt"
printf 'pan\nleche\nhuevos\n' > "$DESTINO/nivel1/lista_mercado.txt"
printf '%s\n' "$(dec "$B1")" > "$DESTINO/nivel1/.bandera"

# Nivel 2: rutas profundas
for e in 1 2 3; do
  for c in 1 2 3; do
    for s in 1 2; do
      d="$DESTINO/nivel2/bodega/estante$e/caja$c/sobre$s"
      mkdir -p "$d"
      printf 'Sobre vacío. Sigue buscando.\n' > "$d/nota.txt"
    done
  done
done
printf '%s\n' "$(dec "$B2")" > "$DESTINO/nivel2/bodega/estante2/caja3/sobre1/bandera.txt"

# Nivel 3: registro de 5000 líneas
awk -v flag="$(dec "$B3")" 'BEGIN {
  srand(42)
  split("INFO INFO INFO WARN ERROR DEBUG", niv, " ")
  split("GET GET POST PUT DELETE", met, " ")
  split("/api/usuarios /api/pedidos /login /health /api/productos /api/pagos", rut, " ")
  split("200 200 200 201 304 404 500", cod, " ")
  for (i = 1; i <= 5000; i++) {
    t = 64800 + int(i * 2.8)
    h = int(t / 3600); m = int((t % 3600) / 60); s = t % 60
    if (i == 3721) {
      printf "2026-12-09 %02d:%02d:%02d [INFO] nota interna del administrador: %s\n", h, m, s, flag
      continue
    }
    printf "2026-12-09 %02d:%02d:%02d [%s] %s %s -> %s (%d ms)\n", h, m, s,
      niv[int(rand() * 6) + 1], met[int(rand() * 5) + 1], rut[int(rand() * 6) + 1],
      cod[int(rand() * 7) + 1], int(rand() * 900) + 5
  }
}' > "$DESTINO/nivel3/servidor.log"

# Nivel 4: nombre que empieza con guion
printf '%s\n' "$(dec "$B4")" > "$DESTINO/nivel4/-bandera"
printf 'El archivo que buscas se llama -bandera.\nPrueba: cat -bandera   ¿Qué pasa? ¿Por qué?\n' > "$DESTINO/nivel4/pista.txt"

# Nivel 5: script sin permiso de ejecución
cat > "$DESTINO/nivel5/revelar.sh" <<EOF
#!/usr/bin/env bash
echo "Verificando permisos... OK"
echo "Tu bandera es:"
printf '%s' '$B5' | base64 -d 2>/dev/null || printf '%s' '$B5' | base64 -D
echo
EOF
chmod 644 "$DESTINO/nivel5/revelar.sh"

# Nivel 6: un archivo de exactamente 1337 bytes
OBJETIVO=27
for i in $(seq -w 1 40); do
  f="$DESTINO/nivel6/archivo_$i.dat"
  if [ "$i" = "$OBJETIVO" ]; then
    contenido="Contenido codificado: $B6"
    tam=1337
  else
    contenido="Contenido codificado: $(printf 'Aqui no es, sigue buscando %s' "$i" | base64)"
    tam=$(( 900 + (RANDOM % 900) ))
    [ "$tam" -eq 1337 ] && tam=1338
  fi
  printf '%s\n' "$contenido" > "$f"
  head -c $(( tam - ${#contenido} - 1 )) /dev/zero | tr '\0' '.' >> "$f"
done

echo ""
echo "Reto creado en $DESTINO"
echo "Empieza con:  cd $DESTINO && cat LEEME.txt"
