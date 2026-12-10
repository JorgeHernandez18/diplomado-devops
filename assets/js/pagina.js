// Páginas de evaluación y laboratorio: comandos con la URL del sitio, pestañas, botones de copiar y progreso.
(() => {
  // Comandos curl calculados desde donde esté publicado el sitio
  document.querySelectorAll('pre[data-comando]').forEach((pre) => {
    const url = new URL(`../lab/${pre.dataset.comando}`, location.href).href;
    pre.innerHTML = '<span class="pr">$</span> ';
    pre.append(`curl -fsSL ${url} | ${pre.hasAttribute('data-sudo') ? 'sudo ' : ''}bash`);
  });

  // Pestañas
  document.querySelectorAll('.pestanas').forEach((grupo) => {
    const botones = [...grupo.querySelectorAll('button')];
    botones.forEach((b) => b.addEventListener('click', () => {
      botones.forEach((x) => {
        x.setAttribute('aria-selected', String(x === b));
        document.getElementById(x.dataset.panel).hidden = x !== b;
      });
    }));
  });

  // Botón de copiar en cada bloque de terminal
  document.querySelectorAll('pre.terminal:not([data-sin-copiar])').forEach((pre) => {
    const texto = pre.textContent.split('\n').map((l) => l.replace(/^\$\s?/, '')).join('\n').trim();
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'copiar';
    b.textContent = 'Copiar';
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(texto); b.textContent = 'Copiado'; }
      catch (_) { b.textContent = 'Selecciona y copia'; }
      setTimeout(() => { b.textContent = 'Copiar'; }, 1500);
    });
    pre.append(b);
  });

  // Progreso: casillas "ya pasó en ./revisar", guardadas en este navegador
  const progreso = document.querySelector('.progreso[data-clave]');
  if (progreso) {
    const clave = progreso.dataset.clave;
    const estado = JSON.parse(localStorage.getItem(clave) || '{}');
    const misiones = [...document.querySelectorAll('.mision[data-id]')];
    const pintar = () => {
      const n = misiones.filter((m) => estado[m.dataset.id]).length;
      progreso.querySelector('.contador').textContent = `${n} / ${misiones.length}`;
      progreso.querySelector('.barra span').style.width = `${(n / misiones.length) * 100}%`;
    };
    misiones.forEach((m) => {
      const caja = m.querySelector('input.hecha');
      const marcar = () => {
        m.classList.toggle('lograda', caja.checked);
        m.querySelector('.estado').textContent = caja.checked ? 'Lograda' : 'Pendiente';
      };
      caja.checked = Boolean(estado[m.dataset.id]);
      marcar();
      caja.addEventListener('change', () => {
        estado[m.dataset.id] = caja.checked;
        localStorage.setItem(clave, JSON.stringify(estado));
        marcar();
        pintar();
      });
    });
    pintar();
  }
})();
