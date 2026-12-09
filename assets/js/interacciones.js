// Componentes interactivos: temporizador, verificador de secuencia, exploradores, calculadora de permisos, quiz y copiar.
(() => {
  let audio = null;
  function pitido() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.35, 0.7].forEach((t) => {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, audio.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.3, audio.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.25);
        o.connect(g).connect(audio.destination);
        o.start(audio.currentTime + t);
        o.stop(audio.currentTime + t + 0.3);
      });
    } catch (_) { /* sin audio disponible */ }
  }

  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  document.querySelectorAll('.temporizador').forEach((t) => {
    const base = Math.round(parseFloat(t.dataset.minutos || '5') * 60);
    let restante = base;
    let intervalo = null;
    t.innerHTML = `<span class="tiempo" aria-live="off">${mmss(base)}</span>
      <button type="button" data-t="iniciar">Iniciar</button>
      <button type="button" class="sec" data-t="mas">+1 min</button>
      <button type="button" class="sec" data-t="reiniciar">Reiniciar</button>`;
    const pantalla = t.querySelector('.tiempo');
    const botonIniciar = t.querySelector('[data-t="iniciar"]');
    const pintar = () => {
      pantalla.textContent = mmss(restante);
      t.classList.toggle('ultimo-minuto', restante <= 60 && restante > 0);
      t.classList.toggle('terminado', restante === 0);
    };
    const detener = () => { clearInterval(intervalo); intervalo = null; botonIniciar.textContent = 'Iniciar'; };
    t.addEventListener('click', (e) => {
      const b = e.target.closest('[data-t]');
      if (!b) return;
      const a = b.dataset.t;
      if (a === 'iniciar') {
        if (intervalo) { detener(); botonIniciar.textContent = 'Seguir'; return; }
        if (restante === 0) restante = base;
        botonIniciar.textContent = 'Pausar';
        intervalo = setInterval(() => {
          restante = Math.max(0, restante - 1);
          pintar();
          if (restante === 0) { detener(); pitido(); }
        }, 1000);
      } else if (a === 'mas') {
        restante += 60;
      } else if (a === 'reiniciar') {
        detener();
        restante = base;
      }
      pintar();
      b.blur();
    });
  });

  document.querySelectorAll('.verificador').forEach((v) => {
    const sol = v.dataset.solucion.toUpperCase();
    const n = sol.length;
    v.innerHTML = `<div class="entrada">
        <input class="equipo" type="text" placeholder="Nombre del equipo" aria-label="Nombre del equipo">
        <input class="secuencia" type="text" maxlength="40" placeholder="Ej: DHBF..." aria-label="Secuencia de letras">
        <button type="button" data-v="revisar">Revisar</button>
        <button type="button" class="boton sec" data-v="solucion">Mostrar solución</button>
      </div>
      <div class="casillas">${Array.from({ length: n }, (_, i) => `<div class="casilla"><small>${i + 1}</small><span>·</span></div>`).join('')}</div>
      <p class="resultado" aria-live="polite"></p>
      <div class="ranking"></div>`;
    const casillas = [...v.querySelectorAll('.casilla')];
    const ranking = [];
    const pintar = (texto, revelar) => {
      casillas.forEach((c, i) => {
        const letra = revelar ? sol[i] : (texto[i] || '·');
        c.querySelector('span').textContent = letra;
        c.classList.remove('bien', 'mal');
        if (!revelar && texto[i]) c.classList.add(texto[i] === sol[i] ? 'bien' : 'mal');
        if (revelar) c.classList.add('bien');
      });
    };
    const revisar = () => {
      const texto = v.querySelector('.secuencia').value.toUpperCase().replace(/[^A-Z]/g, '');
      const equipo = v.querySelector('.equipo').value.trim() || `Equipo ${ranking.length + 1}`;
      if (!texto) return;
      pintar(texto, false);
      const aciertos = [...sol].filter((c, i) => texto[i] === c).length;
      const res = v.querySelector('.resultado');
      const nombre = document.createElement('b');
      nombre.textContent = equipo;
      res.replaceChildren(nombre, `: ${aciertos} de ${n} tarjetas en su lugar${aciertos === n ? ' · ¡Secuencia perfecta!' : ''}`);
      const previo = ranking.find((r) => r.equipo === equipo);
      if (previo) previo.aciertos = aciertos; else ranking.push({ equipo, aciertos });
      ranking.sort((a, b) => b.aciertos - a.aciertos);
      const caja = v.querySelector('.ranking');
      caja.replaceChildren(...ranking.map((r) => {
        const s = document.createElement('span');
        s.textContent = `${r.equipo} `;
        const b = document.createElement('b');
        b.textContent = `${r.aciertos}/${n}`;
        s.append(b);
        return s;
      }));
      v.querySelector('.equipo').value = '';
      v.querySelector('.secuencia').value = '';
    };
    v.addEventListener('click', (e) => {
      const b = e.target.closest('[data-v]');
      if (!b) return;
      if (b.dataset.v === 'revisar') revisar();
      else { pintar('', true); v.querySelector('.resultado').innerHTML = `Solución: <b>${sol.split('').join(' ')}</b>`; }
    });
    v.querySelector('.secuencia').addEventListener('keydown', (e) => { if (e.key === 'Enter') revisar(); });
  });

  document.querySelectorAll('.explorador, .diseccion').forEach((ex) => {
    const panel = ex.querySelector('.explorador-info');
    const inicial = panel.innerHTML;
    ex.addEventListener('click', (e) => {
      const b = e.target.closest('[data-info]');
      if (!b) return;
      const ya = b.classList.contains('activa');
      ex.querySelectorAll('[data-info].activa').forEach((x) => x.classList.remove('activa'));
      if (ya) { panel.innerHTML = inicial; return; }
      b.classList.add('activa');
      const h = document.createElement('h3');
      h.textContent = b.dataset.nombre || b.textContent.trim();
      const p = document.createElement('p');
      p.innerHTML = b.dataset.info;
      panel.replaceChildren(h, p);
    });
  });

  document.querySelectorAll('.calc-permisos').forEach((c) => {
    const quienes = [['Propietario', 'u'], ['Grupo', 'g'], ['Otros', 'o']];
    const letras = ['r', 'w', 'x'];
    c.innerHTML = `<table>
        <tr><th></th><th>r · leer</th><th>w · escribir</th><th>x · ejecutar</th></tr>
        ${quienes.map(([q, k]) => `<tr><th class="fila-t" scope="row">${q}</th>${letras.map((l) =>
          `<td><input type="checkbox" data-q="${k}" data-l="${l}" aria-label="${q}: ${l}"></td>`).join('')}</tr>`).join('')}
      </table>
      <div class="salida">
        <div class="valor" aria-live="polite"></div>
        <div class="valor sim"></div>
        <div class="cmd"></div>
        <p class="lectura"></p>
      </div>
      <div class="presets">Probar:
        ${['755', '644', '600', '700', '750', '733'].map((p) => `<button type="button" data-p="${p}">${p}</button>`).join('')}
        <button type="button" class="peligro" data-p="777">777</button>
        <input type="text" inputmode="numeric" maxlength="3" placeholder="octal" aria-label="Escribir permisos en octal">
      </div>`;
    const cajas = [...c.querySelectorAll('input[type="checkbox"]')];
    const nombres = { r: 'leer', w: 'escribir', x: 'ejecutar' };
    const calcular = () => {
      let oct = '', sim = '';
      const frases = [];
      quienes.forEach(([q, k]) => {
        let v = 0;
        const puede = [];
        letras.forEach((l, i) => {
          const on = c.querySelector(`[data-q="${k}"][data-l="${l}"]`).checked;
          if (on) { v += [4, 2, 1][i]; puede.push(nombres[l]); }
          sim += on ? l : '-';
        });
        oct += v;
        frases.push(`<b>${q}</b>: ${puede.length ? puede.join(', ') : 'nada'}`);
      });
      c.querySelector('.valor').textContent = oct;
      c.querySelector('.valor.sim').textContent = sim;
      c.querySelector('.cmd').textContent = `chmod ${oct} archivo`;
      c.querySelector('.lectura').innerHTML = frases.join(' · ') + (oct === '777' ? '<br><b style="color:var(--bad)">Cualquiera puede modificarlo: casi nunca es buena idea.</b>' : '');
    };
    const aplicar = (oct) => {
      if (!/^[0-7]{3}$/.test(oct)) return;
      quienes.forEach(([, k], i) => {
        const v = Number(oct[i]);
        letras.forEach((l, j) => { c.querySelector(`[data-q="${k}"][data-l="${l}"]`).checked = Boolean(v & [4, 2, 1][j]); });
      });
      calcular();
    };
    cajas.forEach((x) => x.addEventListener('change', calcular));
    c.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) aplicar(b.dataset.p); });
    c.querySelector('.presets input').addEventListener('input', (e) => aplicar(e.target.value));
    aplicar(c.dataset.inicial || '750');
  });

  document.querySelectorAll('.quiz').forEach((q) => {
    const preguntas = [...q.querySelectorAll('.pregunta')];
    const marcador = q.querySelector('.quiz-puntaje');
    let bien = 0, respondidas = 0;
    preguntas.forEach((p) => {
      p.addEventListener('click', (e) => {
        const b = e.target.closest('.opcion');
        if (!b || p.dataset.hecha) return;
        p.dataset.hecha = '1';
        respondidas += 1;
        const ok = b.dataset.correcta === 'si';
        if (ok) bien += 1;
        b.classList.add(ok ? 'correcta' : 'incorrecta');
        p.querySelector('.opcion[data-correcta="si"]').classList.add('correcta');
        const ex = p.querySelector('.explicacion');
        if (ex) ex.hidden = false;
        if (marcador) marcador.textContent = `${bien} de ${respondidas} correctas · ${preguntas.length - respondidas} por responder`;
      });
    });
  });

  document.querySelectorAll('pre.codigo[data-copiar]').forEach((pre) => {
    const texto = pre.dataset.copiar || pre.textContent;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'copiar';
    b.textContent = 'Copiar';
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(texto); b.textContent = 'Copiado'; }
      catch (_) { b.textContent = 'Selecciona y copia'; }
      setTimeout(() => { b.textContent = 'Copiar'; }, 1600);
    });
    pre.append(b);
  });
})();
