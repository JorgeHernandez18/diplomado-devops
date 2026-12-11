# Diplomado en Infraestructura Cloud, Virtualización y DevOps · FESC

Sitio del curso: diapositivas interactivas, laboratorios y scripts. Es HTML estático, sin compilación.

## Estructura

| Ruta | Qué es |
|---|---|
| `index.html` | Portal con la lista de clases |
| `clase-01/index.html` | Diapositivas de la clase 1 (Bienvenida y Linux esencial) |
| `clase-01/laboratorio.html` | Laboratorio 1: búsqueda del tesoro, verificación de banderas |
| `clase-02/index.html` | Diapositivas de la clase 2 (Permisos y Bash scripting) |
| `clase-02/evaluacion.html` | Evaluación práctica individual de usuarios y permisos |
| `clase-02/laboratorio.html` | Laboratorio 2: seis scripts en Bash con revisión automática |
| `clase-03/index.html` | Diapositivas de la clase 3 (Redes y SSH), con figuras interactivas (`assets/js/redes-visual.js`) |
| `clase-03/laboratorio.html` | Laboratorio 3: redes, llaves SSH y ufw con revisión automática |
| `clase-03/quiz.html` | Quiz del módulo 1, **cifrado**: las preguntas solo se ven con la clave del docente |
| `lab/lab3.sh` | Crea `~/lab3`, servicios de práctica y `./revisar` (`\| sudo bash`; `-s reiniciar` para empezar de cero) |
| `proyecto/index.html` | Proyecto integrador por grupos: seis propuestas, roles, entregas por módulo y calificación |
| `lab/reto.sh` | Crea el reto en `~/reto` (`curl -fsSL <sitio>/lab/reto.sh \| bash`) |
| `lab/evaluacion.sh` | Crea el escenario de la evaluación en `/srv/tiendafesc` (variante al azar, tareas en `TAREAS.txt`) e instala `revisar` (`\| sudo bash`) |
| `lab/lab2.sh` | Crea `~/lab2` con datos y el comando `./revisar` (`\| bash`) |
| `lab/preparar_servidor.sh` | Solo docente: crea usuarios `estXX` con el reto en un servidor Ubuntu |
| `assets/` | Estilos y motor de diapositivas compartidos |

## Publicar en GitHub Pages

1. Crea un repositorio público en GitHub, por ejemplo `diplomado-devops`.
2. Desde esta carpeta:

```bash
git init
git add .
git commit -m "Clase 1: bienvenida y Linux esencial"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/diplomado-devops.git
git push -u origin main
```

3. En GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → main / (root) → Save**.
4. En uno o dos minutos el sitio queda en `https://TU_USUARIO.github.io/diplomado-devops/`.

Las diapositivas y el laboratorio calculan sus enlaces a partir de la dirección donde estén publicados: no hay que editar URLs.

## Teclas de las diapositivas

`→` o espacio avanza · `←` retrocede · `I` índice · `N` notas del presentador (ventana aparte) · `F` pantalla completa · `B` pantalla en negro · `Inicio`/`Fin`.

## Servidor del aula (opcional)

En un Ubuntu temporal (VM del aula o de la nube), copia la carpeta `lab/` y ejecuta:

```bash
sudo bash preparar_servidor.sh crear 30 'ClaveInicial2026'
```

Al terminar el módulo: `sudo bash preparar_servidor.sh borrar 30`.
