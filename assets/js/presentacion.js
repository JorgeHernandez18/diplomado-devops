// Motor de diapositivas: navegación, pasos, índice, notas del presentador y escala al tamaño de pantalla.
(() => {
  const ANCHO = 1600, ALTO = 900;
  const deck = document.querySelector('.deck');
  const diapositivas = [...deck.querySelectorAll(':scope > section')];
  const total = diapositivas.length;
  let actual = 0;
  let paso = 0;
  let ventanaNotas = null;
  const inicio = Date.now();

  const barra = document.createElement('div');
  barra.className = 'barra-progreso';
  const pie = document.createElement('div');
  pie.className = 'pie';
  pie.innerHTML = `<span class="seccion"></span>
    <div class="controles">
      <button type="button" data-ir="indice" title="Índice (tecla I)">Índice</button>
      <button type="button" data-ir="notas" title="Notas del presentador (tecla N)">Notas</button>
      <button type="button" data-ir="ant" aria-label="Anterior">‹</button>
      <span class="contador"></span>
      <button type="button" data-ir="sig" aria-label="Siguiente">›</button>
    </div>`;
  const indice = document.createElement('div');
  indice.className = 'indice';
  indice.hidden = true;
  const negro = document.createElement('div');
  negro.className = 'negro';
  negro.hidden = true;
  document.body.append(barra, pie, indice, negro);

  let seccionActual = '';
  diapositivas.forEach((d) => {
    if (d.dataset.seccion) seccionActual = d.dataset.seccion;
    d.dataset.seccionHeredada = seccionActual;
  });

  const titulo = (d) => d.dataset.titulo || (d.querySelector('h1,h2,h3')?.textContent || '').trim();
  const pasos = (i) => [...diapositivas[i].querySelectorAll('.paso, .paso-tenue')];

  function ajustar() {
    const escala = Math.min(innerWidth / ANCHO, innerHeight / ALTO);
    deck.style.transform = `translate(-50%, -50%) scale(${escala})`;
  }

  function mostrar(i, p = 0, direccion = 1) {
    i = Math.max(0, Math.min(total - 1, i));
    diapositivas.forEach((d, k) => {
      d.classList.toggle('activa', k === i);
      d.classList.toggle('atras', k < i);
      d.setAttribute('aria-hidden', k === i ? 'false' : 'true');
    });
    const lista = pasos(i);
    p = Math.max(0, Math.min(lista.length, p));
    lista.forEach((el, k) => el.classList.toggle('visible', k < p));
    const cambio = i !== actual;
    actual = i;
    paso = p;
    if (location.hash !== `#${i + 1}`) history.replaceState(null, '', `#${i + 1}`);
    barra.style.width = `${((i + 1) / total) * 100}%`;
    pie.querySelector('.contador').textContent = `${i + 1} / ${total}`;
    pie.querySelector('.seccion').textContent = diapositivas[i].dataset.seccionHeredada || '';
    if (cambio) document.dispatchEvent(new CustomEvent('diapositiva', { detail: { indice: i, elemento: diapositivas[i], direccion } }));
    actualizarNotas();
  }

  function siguiente() {
    if (paso < pasos(actual).length) mostrar(actual, paso + 1);
    else if (actual < total - 1) mostrar(actual + 1, 0, 1);
  }
  function anterior() {
    if (paso > 0) mostrar(actual, paso - 1);
    else if (actual > 0) mostrar(actual - 1, pasos(actual - 1).length, -1);
  }

  function construirIndice() {
    const grupos = [];
    diapositivas.forEach((d, i) => {
      const s = d.dataset.seccionHeredada || 'Inicio';
      if (!grupos.length || grupos[grupos.length - 1].s !== s) grupos.push({ s, items: [] });
      grupos[grupos.length - 1].items.push(i);
    });
    indice.innerHTML = `<div class="indice-caja" role="dialog" aria-label="Índice de diapositivas">
      <h2>Índice</h2>
      ${grupos.map((g) => `<div class="indice-grupo"><h3>${g.s}</h3><ol>${g.items.map((i) =>
        `<li><button type="button" data-diapo="${i}" class="${i === actual ? 'actual' : ''}"><span>${i + 1}</span>${titulo(diapositivas[i])}</button></li>`).join('')}</ol></div>`).join('')}
      <p class="ayuda-teclas">Teclas: → o espacio avanza · ← retrocede · I índice · N notas · F pantalla completa · B pantalla en negro · Inicio / Fin</p>
    </div>`;
  }
  function alternarIndice(forzar) {
    const abrir = forzar ?? indice.hidden;
    if (abrir) construirIndice();
    indice.hidden = !abrir;
    if (abrir) indice.querySelector('button.actual')?.focus();
  }
  indice.addEventListener('click', (e) => {
    const b = e.target.closest('[data-diapo]');
    if (b) { mostrar(Number(b.dataset.diapo)); alternarIndice(false); }
    else if (e.target === indice) alternarIndice(false);
  });

  function formatoTiempo(ms) {
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  function abrirNotas() {
    if (ventanaNotas && !ventanaNotas.closed) { ventanaNotas.focus(); return; }
    ventanaNotas = window.open('', 'notas-diplomado', 'width=980,height=720');
    if (!ventanaNotas) return;
    const doc = ventanaNotas.document;
    doc.open();
    doc.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Notas del presentador</title>
      <style>
        body{margin:0;font:18px/1.55 Inter,Segoe UI,Arial,sans-serif;background:#0E1A2B;color:#E6EDF7;display:grid;grid-template-rows:auto 1fr auto;height:100vh}
        header,footer{display:flex;justify-content:space-between;gap:16px;padding:12px 20px;background:#16263D;font-family:Menlo,Consolas,monospace;font-size:15px;color:#B7C3D4}
        header b{color:#F0A43A;font-size:22px}
        main{padding:20px 28px;overflow:auto}
        h1{font-size:26px;margin:0 0 4px} .meta{color:#8796AB;font-size:14px;margin-bottom:16px;font-family:Menlo,Consolas,monospace}
        .notas{font-size:22px;line-height:1.6;max-width:70ch} .notas ul{padding-left:22px}
        .sig{color:#B7C3D4} .sig b{color:#fff}
      </style></head><body>
      <header><span>Transcurrido <b id="trans">0:00:00</b></span><span>Hora <b id="hora"></b></span><span id="cont"></span></header>
      <main><h1 id="tit"></h1><div class="meta" id="meta"></div><div class="notas" id="notas"></div></main>
      <footer><span class="sig" id="sig"></span><span>← → para navegar desde esta ventana</span></footer>
      </body></html>`);
    doc.close();
    doc.addEventListener('keydown', teclado);
    actualizarNotas();
  }

  function actualizarNotas() {
    if (!ventanaNotas || ventanaNotas.closed) return;
    const doc = ventanaNotas.document;
    const d = diapositivas[actual];
    const n = d.querySelector('aside.notas');
    const q = (id) => doc.getElementById(id);
    if (!q('tit')) return;
    q('tit').textContent = titulo(d);
    q('meta').textContent = `${d.dataset.seccionHeredada || ''}${d.dataset.hora ? ' · ' + d.dataset.hora : ''} · paso ${paso} de ${pasos(actual).length}`;
    q('notas').innerHTML = n ? n.innerHTML : '<p>(Sin notas)</p>';
    q('cont').textContent = `${actual + 1} / ${total}`;
    q('sig').innerHTML = actual < total - 1 ? `Siguiente: <b>${titulo(diapositivas[actual + 1])}</b>` : 'Última diapositiva';
  }
  setInterval(() => {
    if (!ventanaNotas || ventanaNotas.closed) return;
    const doc = ventanaNotas.document;
    const t = doc.getElementById('trans');
    if (t) t.textContent = formatoTiempo(Date.now() - inicio);
    const h = doc.getElementById('hora');
    if (h) h.textContent = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
  }, 1000);

  function pantallaCompleta() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.();
  }

  function teclado(e) {
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (!indice.hidden) {
      if (k === 'Escape' || k === 'i' || k === 'I') { alternarIndice(false); e.preventDefault(); }
      return;
    }
    if (e.target.closest && e.target.closest('button') && (k === ' ' || k === 'Enter')) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(k)) { siguiente(); e.preventDefault(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { anterior(); e.preventDefault(); }
    else if (k === 'Home') { mostrar(0); e.preventDefault(); }
    else if (k === 'End') { mostrar(total - 1); e.preventDefault(); }
    else if (k === 'i' || k === 'I') { alternarIndice(true); e.preventDefault(); }
    else if (k === 'n' || k === 'N') { abrirNotas(); e.preventDefault(); }
    else if (k === 'f' || k === 'F') { pantallaCompleta(); e.preventDefault(); }
    else if (k === 'b' || k === 'B' || k === '.') { negro.hidden = !negro.hidden; e.preventDefault(); }
    else if (k === 'Escape') { negro.hidden = true; }
  }
  document.addEventListener('keydown', teclado);
  negro.addEventListener('click', () => { negro.hidden = true; });

  pie.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ir]');
    if (!b) return;
    const a = b.dataset.ir;
    if (a === 'sig') siguiente();
    else if (a === 'ant') anterior();
    else if (a === 'indice') alternarIndice(true);
    else if (a === 'notas') abrirNotas();
    b.blur();
  });

  let toqueX = null, toqueY = null;
  deck.addEventListener('touchstart', (e) => { toqueX = e.touches[0].clientX; toqueY = e.touches[0].clientY; }, { passive: true });
  deck.addEventListener('touchend', (e) => {
    if (toqueX === null) return;
    const dx = e.changedTouches[0].clientX - toqueX;
    const dy = e.changedTouches[0].clientY - toqueY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? siguiente : anterior)();
    toqueX = null;
  });

  addEventListener('resize', ajustar);
  addEventListener('hashchange', () => {
    const n = parseInt(location.hash.slice(1), 10);
    if (!Number.isNaN(n) && n - 1 !== actual) mostrar(n - 1);
  });

  ajustar();
  const desdeHash = parseInt(location.hash.slice(1), 10);
  actual = -1;
  mostrar(Number.isNaN(desdeHash) ? 0 : desdeHash - 1);
  window.presentacion = { siguiente, anterior, mostrar };
})();
