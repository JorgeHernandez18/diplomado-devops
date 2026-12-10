// Figuras interactivas de usuarios, grupos y permisos (Clase 2):
//   .sim-usuarios     → los comandos crean personas y grupos en un "servidor" dibujado
//   .quien-puede      → un archivo, tres personas: quién puede leer, escribir o ejecutar
//   .sim-descuidos    → ls -laR, find -perm -o+w y chmod o-w sobre una carpeta
(() => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // "-rwxr-x---" con cada tríada pintada: dueño, grupo, otros
  function pintarModo(m, resaltar) {
    const t = [m.slice(1, 4), m.slice(4, 7), m.slice(7, 10)];
    return `<span class="pv-tipo">${m[0]}</span>` + ['u', 'g', 'o'].map((k, i) =>
      `<span class="pv-t pv-${k}${resaltar === k ? ' pv-luz' : ''}">${t[i]}</span>`).join('');
  }

  function avatar(nombre, color, extra = '') {
    return `<span class="pv-avatar" style="--c:${color}">${esc(nombre[0].toUpperCase())}${extra}</span>`;
  }

  /* ---------------------------------------------------------------- usuarios y grupos */
  document.querySelectorAll('.sim-usuarios').forEach((w) => {
    const pasos = [
      { cmd: 'sudo useradd -m -s /bin/bash ana', nota: '<b>ana</b> ya existe. <code>-m</code> le creó su carpeta <code>/home/ana</code> y <code>-s</code> le dio la shell <code>/bin/bash</code>. Linux también le creó un grupo personal con su nombre.' },
      { cmd: 'sudo useradd -m -s /bin/bash luis', nota: 'Lo mismo para <b>luis</b>. Cada persona es una línea nueva en <code>/etc/passwd</code>.' },
      { cmd: 'sudo groupadd devops', nota: 'El grupo <b>devops</b> es una caja vacía: todavía no tiene a nadie adentro.' },
      { cmd: 'sudo usermod -aG devops ana', nota: '<b>ana</b> entra al grupo. <code>-a</code> = agregar (sin sacarla de otros grupos), <code>-G</code> = grupos.' },
      { cmd: 'sudo usermod -aG devops luis', nota: 'Ahora el equipo devops son ana y luis: se les pueden dar permisos <b>a los dos a la vez</b>.' },
      { cmd: 'sudo useradd -r -s /usr/sbin/nologin webapp', nota: '<b>webapp</b> no es una persona: es el usuario con el que corre un programa. Con <code>nologin</code> nadie puede entrar como él.' },
      { cmd: 'id ana', nota: '<code>id</code> muestra quién es y en qué grupos está. Así se comprueba lo que hicimos.' },
    ];
    let hechos = 0;
    w.innerHTML = `
      <div class="pv-col">
        <div class="pv-terminal">
          <div class="pv-terminal-barra"><i></i><i></i><i></i><span>terminal</span></div>
          <ol class="pv-cmds">${pasos.map((p, i) => `<li><button type="button" data-i="${i}"><span class="pv-pr">$</span> ${esc(p.cmd)}</button></li>`).join('')}</ol>
          <pre class="pv-salida" aria-live="polite"></pre>
        </div>
        <div class="pv-botones">
          <button type="button" class="pv-btn" data-a="sig">▶ Ejecutar el siguiente</button>
          <button type="button" class="pv-btn sec" data-a="reset">Reiniciar</button>
        </div>
        <p class="pv-nota"></p>
      </div>
      <div class="pv-servidor">
        <div class="pv-zona"><span class="pv-rotulo">Usuarios</span><div class="pv-personas"></div></div>
        <div class="pv-fila2">
          <div class="pv-zona"><span class="pv-rotulo">Grupos</span><div class="pv-grupos"></div></div>
          <div class="pv-zona pv-zona-home"><span class="pv-rotulo">/home</span><div class="pv-homes"></div></div>
        </div>
        <div class="pv-archivos">
          <div><span class="pv-rotulo">/etc/passwd (final)</span><pre class="pv-passwd"></pre></div>
          <div><span class="pv-rotulo">/etc/group (final)</span><pre class="pv-group"></pre></div>
        </div>
      </div>`;

    const pintar = () => {
      const usuarios = [];
      const grupos = { devops: null };
      let salida = '';
      const passwd = ['estudiante:x:1000:1000::/home/estudiante:/bin/bash'];
      const group = ['estudiante:x:1000:'];
      let ultimoP = -1, ultimoG = -1;
      for (let i = 0; i < hechos; i++) {
        if (i === 0) { usuarios.push({ n: 'ana', c: '#2463C9' }); passwd.push('ana:x:1001:1001::/home/ana:/bin/bash'); group.push('ana:x:1001:'); ultimoP = passwd.length - 1; ultimoG = group.length - 1; }
        if (i === 1) { usuarios.push({ n: 'luis', c: '#1F8A5B' }); passwd.push('luis:x:1002:1002::/home/luis:/bin/bash'); group.push('luis:x:1002:'); ultimoP = passwd.length - 1; ultimoG = group.length - 1; }
        if (i === 2) { grupos.devops = []; group.push('devops:x:1003:'); ultimoG = group.length - 1; ultimoP = -1; }
        if (i === 3) { grupos.devops.push('ana'); group[group.length - 1] = 'devops:x:1003:ana'; ultimoG = group.length - 1; ultimoP = -1; }
        if (i === 4) { grupos.devops.push('luis'); group[group.length - 1] = 'devops:x:1003:ana,luis'; ultimoG = group.length - 1; ultimoP = -1; }
        if (i === 5) { usuarios.push({ n: 'webapp', c: '#5B6475', servicio: true }); passwd.push('webapp:x:999:999::/home/webapp:/usr/sbin/nologin'); group.push('webapp:x:999:'); ultimoP = passwd.length - 1; ultimoG = group.length - 1; }
        if (i === 6) { salida = 'uid=1001(ana) gid=1001(ana) grupos=1001(ana),1003(devops)'; ultimoP = -1; ultimoG = -1; }
      }
      const nuevo = hechos - 1;
      w.querySelectorAll('.pv-cmds button').forEach((b, i) => {
        b.classList.toggle('hecho', i < hechos);
        b.classList.toggle('siguiente', i === hechos);
      });
      w.querySelector('.pv-salida').textContent = salida;
      w.querySelector('.pv-salida').hidden = !salida;
      w.querySelector('.pv-nota').innerHTML = hechos ? pasos[nuevo].nota : 'Haz clic en <b>Ejecutar</b> y mira qué cambia en el servidor.';
      w.querySelector('[data-a="sig"]').disabled = hechos >= pasos.length;
      const recien = (cond) => (cond ? ' pv-nuevo' : '');
      w.querySelector('.pv-personas').innerHTML = usuarios.length ? usuarios.map((u, i) =>
        `<div class="pv-persona${u.servicio ? ' servicio' : ''}${recien((nuevo === 0 && i === 0) || (nuevo === 1 && i === 1) || (nuevo === 5 && u.servicio))}">
          ${avatar(u.n, u.c, u.servicio ? '<span class="pv-candado" title="nologin">✕</span>' : '')}
          <b>${u.n}</b><small>${u.servicio ? 'sin inicio de sesión' : '/bin/bash'}</small></div>`).join('')
        : '<span class="pv-vacio">Todavía no hay nadie</span>';
      w.querySelector('.pv-grupos').innerHTML = grupos.devops
        ? `<div class="pv-grupo${recien(nuevo === 2)}"><span class="pv-grupo-nombre">devops</span><div>${grupos.devops.map((n, i) =>
          `<span class="pv-miembro${recien((nuevo === 3 && i === 0) || (nuevo === 4 && i === 1))}">${avatar(n, n === 'ana' ? '#2463C9' : '#1F8A5B')}${n}</span>`).join('') || '<span class="pv-vacio">vacío</span>'}</div></div>`
        : '<span class="pv-vacio">Ninguno todavía</span>';
      const homes = usuarios.filter((u) => !u.servicio);
      w.querySelector('.pv-homes').innerHTML = homes.length ? homes.map((u, i) =>
        `<span class="pv-carpeta${recien(nuevo === i)}">📁 ${u.n}</span>`).join('') : '<span class="pv-vacio">—</span>';
      const linea = (l, i, ult) => `<span class="${i === ult ? 'pv-linea-nueva' : ''}">${esc(l)}</span>`;
      w.querySelector('.pv-passwd').innerHTML = passwd.slice(-4).map((l, i, a) => linea(l, passwd.length - a.length + i, ultimoP)).join('\n');
      w.querySelector('.pv-group').innerHTML = group.slice(-4).map((l, i, a) => linea(l, group.length - a.length + i, ultimoG)).join('\n');
    };
    w.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a === 'sig') hechos = Math.min(pasos.length, hechos + 1);
      else if (b.dataset.a === 'reset') hechos = 0;
      else if (b.dataset.i !== undefined) hechos = Number(b.dataset.i) + 1;
      pintar();
    });
    pintar();
  });

  /* ---------------------------------------------------------------- quién puede qué */
  document.querySelectorAll('.quien-puede').forEach((w) => {
    const personas = [
      { n: 'ana', g: ['ana', 'devops'], c: '#2463C9' },
      { n: 'luis', g: ['luis', 'devops'], c: '#1F8A5B' },
      { n: 'pedro', g: ['pedro', 'ventas'], c: '#8A5A2B' },
    ];
    const duenos = ['ana', 'luis', 'pedro'];
    const gruposPosibles = ['devops', 'ventas'];
    const aBits = (oct) => oct.split('').flatMap((d) => [4, 2, 1].map((v) => (Number(d) & v) !== 0));
    let bits = aBits(w.dataset.inicial || '750');
    let dueno = 'ana', grupo = 'devops', carpeta = false, sel = 1;

    w.innerHTML = `
      <div class="qp-arriba">
        <div class="qp-archivo">
          <div class="qp-ls"></div>
          <div class="qp-leyenda"><span class="pv-u">dueño</span><span class="pv-g">grupo</span><span class="pv-o">otros</span><span class="qp-ayuda">clic en cada letra para quitarla o ponerla · clic en el dueño o el grupo para cambiarlos</span></div>
        </div>
        <div class="qp-num"><span class="qp-oct"></span><code class="qp-cmd"></code></div>
      </div>
      <div class="qp-controles">Probar:
        ${['750', '644', '600', '700', '770'].map((p) => `<button type="button" data-p="${p}">${p}</button>`).join('')}
        <button type="button" class="peligro" data-p="777">777</button>
        <span class="qp-sep"></span>
        <button type="button" class="qp-tipo-btn" data-tipo="archivo">Archivo</button><button type="button" class="qp-tipo-btn" data-tipo="carpeta">Carpeta</button>
      </div>
      <div class="qp-personas"></div>
      <div class="qp-flujo"></div>`;

    const rol = (p) => (p.n === dueno ? 'u' : p.g.includes(grupo) ? 'g' : 'o');
    const pintar = () => {
      const oct = [0, 1, 2].map((t) => bits.slice(t * 3, t * 3 + 3).reduce((s, b, i) => s + (b ? [4, 2, 1][i] : 0), 0)).join('');
      const nombre = carpeta ? 'proyecto/' : 'deploy.sh';
      const luz = rol(personas[sel]);
      const letras = ['r', 'w', 'x'];
      w.querySelector('.qp-ls').innerHTML =
        `<span class="pv-tipo">${carpeta ? 'd' : '-'}</span>` +
        ['u', 'g', 'o'].map((k, t) => `<span class="pv-t pv-${k}${luz === k ? ' pv-luz' : ''}">${letras.map((l, i) =>
          `<button type="button" class="qp-bit${bits[t * 3 + i] ? '' : ' apagado'}" data-b="${t * 3 + i}" aria-label="${k} ${l}">${bits[t * 3 + i] ? l : '-'}</button>`).join('')}</span>`).join('') +
        `<button type="button" class="qp-chip pv-u-borde" data-cambiar="dueno">${dueno}</button>` +
        `<button type="button" class="qp-chip pv-g-borde" data-cambiar="grupo">${grupo}</button>` +
        `<span class="qp-nombre">${nombre}</span>`;
      w.querySelector('.qp-oct').textContent = oct;
      w.querySelector('.qp-cmd').innerHTML = `chmod ${oct} ${nombre}<br>chown ${dueno}:${grupo} ${nombre}`;
      w.querySelectorAll('.qp-tipo-btn').forEach((b) => b.classList.toggle('activo', (b.dataset.tipo === 'carpeta') === carpeta));
      const acciones = carpeta ? ['ver qué hay (ls)', 'crear y borrar adentro', 'entrar (cd)'] : ['leer (cat)', 'modificar', 'ejecutar (./)'];
      const nombreRol = { u: 'DUEÑO', g: 'GRUPO', o: 'OTROS' };
      w.querySelector('.qp-personas').innerHTML = personas.map((p, i) => {
        const r = rol(p);
        const t = { u: 0, g: 1, o: 2 }[r];
        return `<button type="button" class="qp-persona pv-${r}-borde${i === sel ? ' sel' : ''}" data-sel="${i}">
          <div class="qp-quien">${avatar(p.n, p.c)}<div><b>${p.n}</b><small>grupos: ${p.g.join(', ')}</small></div><span class="qp-rol pv-${r}-fondo">${nombreRol[r]}</span></div>
          <div class="qp-acciones">${acciones.map((a, j) => `<span class="${bits[t * 3 + j] ? 'si' : 'no'}">${bits[t * 3 + j] ? '✔' : '✘'} ${a}</span>`).join('')}</div>
        </button>`;
      }).join('');
      const p = personas[sel];
      const esDueno = p.n === dueno, enGrupo = p.g.includes(grupo);
      w.querySelector('.qp-flujo').innerHTML = `<span class="qp-flujo-t">Linux, para <b>${p.n}</b>:</span>
        <span class="${esDueno ? 'activo pv-u-fondo' : 'descartado'}">1 · ¿Es el dueño (${dueno})? ${esDueno ? 'Sí → columna del dueño' : 'No'}</span>
        ${esDueno ? '' : `<span class="${enGrupo ? 'activo pv-g-fondo' : 'descartado'}">2 · ¿Está en el grupo ${grupo}? ${enGrupo ? 'Sí → columna del grupo' : 'No'}</span>`}
        ${esDueno || enGrupo ? '' : '<span class="activo pv-o-fondo">3 · Entonces es “otros” → columna de otros</span>'}
        ${bits[7] ? '<span class="qp-alerta">⚠ Otros pueden escribir: cualquier usuario del servidor puede cambiarlo</span>' : ''}`;
    };
    w.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.b !== undefined) bits[Number(b.dataset.b)] = !bits[Number(b.dataset.b)];
      else if (b.dataset.p) bits = aBits(b.dataset.p);
      else if (b.dataset.tipo) { carpeta = b.dataset.tipo === 'carpeta'; }
      else if (b.dataset.cambiar === 'dueno') dueno = duenos[(duenos.indexOf(dueno) + 1) % duenos.length];
      else if (b.dataset.cambiar === 'grupo') grupo = gruposPosibles[(gruposPosibles.indexOf(grupo) + 1) % gruposPosibles.length];
      else if (b.dataset.sel !== undefined) sel = Number(b.dataset.sel);
      pintar();
    });
    pintar();
  });

  /* ---------------------------------------------------------------- cazar descuidos */
  document.querySelectorAll('.sim-descuidos').forEach((w) => {
    const filas = [
      { p: 'index.html', m: '-rw-r--r--' },
      { p: 'deploy.sh', m: '-rwxrwxrwx' },
      { p: '.env', m: '-rw-rw-rw-', oculto: true },
      { p: 'config.yml', m: '-rw-r--r--' },
      { p: 'logs/', m: 'drwxr-xr-x' },
      { p: 'logs/acceso.log', m: '-rw-rw-rw-', sub: true },
      { p: 'logs/errores.log', m: '-rw-r--r--', sub: true },
      { p: '.viejo/', m: 'drwxr-xr-x', oculto: true },
      { p: '.viejo/respaldo.tar', m: '-rw-rw-rw-', sub: true, oculto: true },
    ];
    const pasos = [
      { cmd: 'ls -lR', txt: 'Así ve la carpeta casi todo el mundo. ¿Algo raro? <b>deploy.sh</b> y <b>acceso.log</b> tienen <code>w</code> en otros: cualquiera los puede cambiar.' },
      { cmd: 'ls -laR', txt: 'Con <code>-a</code> aparecen los <b>ocultos</b> (empiezan con punto). Había más problemas escondidos.' },
      { cmd: 'find . -type f -perm -o+w', txt: '<code>find</code> revisa todo, ocultos y subcarpetas incluidos. <code>-type f</code> = solo archivos · <code>-perm -o+w</code> = que <b>otros</b> puedan escribir.' },
      { cmd: 'find . -type f -perm -o+w -exec chmod o-w {} \\;', txt: '<code>-exec</code> ejecuta un comando por cada archivo encontrado: <code>chmod o-w</code> le quita la <code>w</code> a otros. <code>{}</code> es el archivo y <code>\\;</code> cierra el comando.' },
    ];
    let paso = 0;
    const malo = (f) => f.m[0] === '-' && f.m[8] === 'w';
    w.innerHTML = `
      <div class="sd-izq">
        <div class="sd-cmds">${pasos.map((p, i) => `<button type="button" data-paso="${i}"><span class="pv-pr">$</span> ${esc(p.cmd)}</button>`).join('')}</div>
        <div class="sd-listado"></div>
      </div>
      <div class="sd-der">
        <div class="sd-explica"></div>
        <pre class="sd-salida"></pre>
        <button type="button" class="pv-btn sec" data-paso="0">Reiniciar</button>
      </div>`;
    const pintar = () => {
      w.querySelectorAll('.sd-cmds button').forEach((b, i) => b.classList.toggle('activo', i === paso));
      const visibles = filas.filter((f) => paso >= 1 || !(f.oculto || f.p.startsWith('.viejo')));
      w.querySelector('.sd-listado').innerHTML = visibles.map((f) => {
        const m = paso === 3 && malo(f) ? f.m.slice(0, 8) + '-' + f.m.slice(9) : f.m;
        const clase = [f.sub ? 'sub' : '', paso === 1 && f.oculto ? 'pv-nuevo' : '', paso === 2 && malo(f) ? 'peligro' : '', paso === 3 && malo(f) ? 'arreglado' : '', paso < 2 && malo(f) ? 'sospechoso' : ''].join(' ');
        return `<div class="sd-fila ${clase}"><span class="sd-modo">${pintarModo(m, paso >= 2 && malo(f) ? 'o' : '')}</span><span class="sd-nombre">${esc(f.p.split('/').filter(Boolean).pop() + (f.p.endsWith('/') ? '/' : ''))}</span>${paso === 2 && malo(f) ? '<span class="sd-marca">⚠ otros escriben</span>' : ''}${paso === 3 && malo(f) ? '<span class="sd-marca ok">✔ arreglado</span>' : ''}</div>`;
      }).join('');
      w.querySelector('.sd-explica').innerHTML = pasos[paso].txt;
      const sal = w.querySelector('.sd-salida');
      sal.textContent = paso === 2 ? filas.filter(malo).map((f) => './' + f.p).join('\n') : paso === 3 ? '(sin salida: chmod no imprime nada si todo sale bien)\n\n$ find . -type f -perm -o+w\n(nada: ya no queda ninguno)' : '';
      sal.hidden = paso < 2;
    };
    w.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-paso]');
      if (!b) return;
      paso = Number(b.dataset.paso);
      pintar();
    });
    pintar();
  });
})();
