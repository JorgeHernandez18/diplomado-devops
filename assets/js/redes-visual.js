// Figuras interactivas de redes y SSH (Clase 3):
//   .sim-viaje   → el viaje de una petición: DNS, puerta de enlace, internet, firewall, puerto y servicio
//   .sim-ip      → una IP en bits: parte de red y de host, máscara, cuántos caben, privada o pública
//   .sim-puertos → los puertos como puertas; con data-firewall="si", ufw decide quién pasa
//   .sim-dns     → la resolución DNS paso a paso, con caché y /etc/hosts
//   .sim-llaves  → llaves SSH: generar, copiar la pública y entrar firmando un reto
(() => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));

  // Punto de anclaje (centro del borde superior) de un elemento dentro de un contenedor con position: relative.
  // Se mide con offsets, así que no le afecta la escala del escenario. El paquete flota justo encima.
  function centro(el, cont) {
    let x = el.offsetWidth / 2, y = 0, n = el;
    while (n && n !== cont) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y };
  }
  function colocar(paq, p, ms) {
    paq.style.transition = ms ? `left ${ms}ms ease-in-out, top ${ms}ms ease-in-out` : 'none';
    paq.style.left = `${p.x}px`;
    paq.style.top = `${p.y}px`;
    void paq.offsetWidth;
  }
  // Mueve el "paquete" por una ruta de nodos. Devuelve false si otra animación lo interrumpió.
  async function viajar(paq, cont, ruta, html, cancelado, ms = 650) {
    paq.hidden = false;
    paq.innerHTML = html;
    colocar(paq, centro(ruta[0], cont), 0);
    for (const n of ruta.slice(1)) {
      await espera(40);
      if (cancelado()) return false;
      colocar(paq, centro(n, cont), ms);
      await espera(ms);
      if (cancelado()) return false;
    }
    return true;
  }
  const terminal = (titulo, cuerpo) => `
    <div class="pv-terminal rv-term">
      <div class="pv-terminal-barra"><i></i><i></i><i></i><span>${titulo}</span></div>
      <pre class="rv-term-salida">${cuerpo}</pre>
    </div>`;

  // Íconos: llave (privada) y candado (pública)
  const LLAVE = '<svg class="rv-ico" viewBox="0 0 48 24" aria-hidden="true"><circle cx="10" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="4"/><path d="M18 12h28M38 12v8M44 12v6" stroke="currentColor" stroke-width="4" fill="none"/></svg>';
  const CANDADO = '<svg class="rv-ico" viewBox="0 0 32 36" aria-hidden="true"><path d="M8 16v-6a8 8 0 0 1 16 0v6" fill="none" stroke="currentColor" stroke-width="4"/><rect x="3" y="16" width="26" height="18" rx="4" fill="currentColor"/></svg>';

  /* ================================================================ el viaje de una petición */
  document.querySelectorAll('.sim-viaje').forEach((w) => {
    const IP = '203.0.113.10';
    const nodos = [
      ['pc', 'Tu PC', '192.168.1.20', 0, 196],
      ['router', 'Router', 'puerta de enlace<br>192.168.1.1', 280, 196],
      ['dns', 'DNS', 'la guía telefónica<br>8.8.8.8', 280, 44],
      ['internet', 'Internet', 'routers de muchos países', 560, 196],
      ['fw', 'Firewall', 'el portero (ufw)', 860, 196],
      ['srv', 'Servidor', IP, 1140, 196],
    ];
    const pasos = [
      { nota: 'Escribes <b>https://tienda.fesc.edu.co</b> y presionas Enter. ¿Qué pasa en el siguiente segundo?', cmd: '', out: '' },
      { ruta: ['pc', 'router', 'dns'], et: '¿IP de tienda.fesc.edu.co?', on: ['pc', 'dns'],
        nota: 'Tu PC sabe <b>nombres</b>, pero la red solo entiende <b>números</b>. Primero le pregunta al <b>DNS</b>, la guía telefónica de internet.',
        cmd: 'dig tienda.fesc.edu.co', out: ';; QUESTION SECTION:\n;tienda.fesc.edu.co.   IN  A' },
      { ruta: ['dns', 'router', 'pc'], et: IP, on: ['dns', 'pc'],
        nota: `El DNS responde con la IP: <b>${IP}</b>. Ahora tu PC sabe a qué número “llamar”.`,
        cmd: 'dig +short tienda.fesc.edu.co', out: IP },
      { ruta: ['pc', 'router'], et: `→ ${IP}<b>:443</b>`, on: ['pc', 'router'],
        nota: 'Tu PC arma el paquete: destino <b>IP + puerto</b> (443 = https). Esa IP no está en tu red, así que se lo entrega a la <b>puerta de enlace</b>: el router.',
        cmd: 'ip route', out: 'default via 192.168.1.1 dev wlan0\n192.168.1.0/24 dev wlan0 src 192.168.1.20' },
      { ruta: ['router', 'internet', 'fw'], et: `→ ${IP}<b>:443</b>`, on: ['router', 'internet', 'fw'],
        nota: 'El paquete salta de router en router por internet hasta llegar al servidor. Cada salto tarda unos milisegundos.',
        cmd: `ping -c 1 ${IP}`, out: `64 bytes from ${IP}: icmp_seq=1 ttl=52 time=38 ms` },
      { ruta: ['fw'], et: '¿443 permitido? ✔', on: ['fw'], revisa: true,
        nota: 'El <b>firewall</b> del servidor revisa la puerta pedida: ¿el 443 está permitido? Sí, lo deja pasar. Si fuera el 3306 (la base de datos), lo bloquearía.',
        cmd: 'sudo ufw status', out: 'Status: active\n22/tcp    ALLOW   Anywhere\n443/tcp   ALLOW   Anywhere' },
      { ruta: ['fw', 'srv'], et: `→ puerto <b>443</b>`, on: ['srv'], puerto: '443',
        nota: 'Dentro del servidor el <b>puerto 443</b> es una puerta, y detrás está escuchando <b>nginx</b>, el servidor web. Él atiende la petición.',
        cmd: 'sudo ss -tlnp', out: 'LISTEN  0.0.0.0:22    users:(("sshd"))\nLISTEN  0.0.0.0:443   users:(("nginx"))' },
      { ruta: ['srv', 'fw', 'internet', 'router', 'pc'], et: '200 OK · la página', on: ['pc', 'srv'], ms: 420,
        nota: 'La respuesta vuelve por el mismo camino y tu navegador dibuja la página. <b>Todo esto pasó en menos de un segundo.</b>',
        cmd: 'curl -I https://tienda.fesc.edu.co', out: 'HTTP/2 200\nserver: nginx\ncontent-type: text/html' },
    ];
    w.innerHTML = `
      <div class="rv-mapa">
        <svg class="rv-cables" viewBox="0 0 1392 320" preserveAspectRatio="none" aria-hidden="true">
          <line x1="110" y1="246" x2="1266" y2="246"/><line x1="390" y1="246" x2="390" y2="94"/>
        </svg>
        ${nodos.map(([id, t, s, x, y]) => `<div class="rv-nodo rv-n-${id}" data-n="${id}" style="left:${x}px;top:${y}px"><b>${t}</b><span>${s}</span>${id === 'srv' ? '<div class="rv-puertitos"><i data-p="22">22</i><i data-p="80">80</i><i data-p="443">443</i></div>' : ''}</div>`).join('')}
        <div class="rv-paquete" hidden></div>
      </div>
      <div class="rv-abajo">
        <div class="rv-explica">
          <p class="rv-contador"></p>
          <p class="rv-nota"></p>
          <div class="pv-botones">
            <button type="button" class="pv-btn" data-a="sig">▶ Siguiente</button>
            <button type="button" class="pv-btn sec" data-a="reset">Reiniciar</button>
          </div>
        </div>
        ${terminal('en la terminal', '')}
      </div>`;
    const mapa = w.querySelector('.rv-mapa');
    const paq = w.querySelector('.rv-paquete');
    const nodo = (id) => w.querySelector(`[data-n="${id}"]`);
    let i = 0, turno = 0;

    const mostrar = async () => {
      const mio = ++turno;
      const p = pasos[i];
      w.querySelector('.rv-contador').textContent = i ? `Paso ${i} de ${pasos.length - 1}` : 'Inicio';
      w.querySelector('.rv-nota').innerHTML = p.nota;
      w.querySelector('.rv-term-salida').innerHTML = p.cmd ? `<span class="pv-pr">$</span> ${esc(p.cmd)}\n${esc(p.out)}` : '<span class="pv-pr">$</span> <span class="rv-cursor">▌</span>';
      w.querySelectorAll('.rv-nodo').forEach((n) => n.classList.toggle('rv-activo', (p.on || []).includes(n.dataset.n)));
      w.querySelectorAll('.rv-puertitos i').forEach((x) => x.classList.toggle('rv-abierto', x.dataset.p === p.puerto));
      nodo('fw').classList.toggle('rv-revisa', Boolean(p.revisa));
      w.querySelector('[data-a="sig"]').disabled = i >= pasos.length - 1;
      if (!p.ruta) { paq.hidden = true; return; }
      await viajar(paq, mapa, p.ruta.map(nodo), p.et, () => mio !== turno, p.ms || 650);
    };
    w.querySelector('[data-a="sig"]').addEventListener('click', () => { if (i < pasos.length - 1) { i++; mostrar(); } });
    w.querySelector('[data-a="reset"]').addEventListener('click', () => { i = 0; mostrar(); });
    mostrar();
  });

  /* ================================================================ direcciones IP */
  document.querySelectorAll('.sim-ip').forEach((w) => {
    const ejemplos = [
      ['Wi-Fi de tu casa', [192, 168, 1, 20], 24, [192, 168, 1, 35]],
      ['Red de una empresa', [10, 0, 1, 15], 16, [10, 0, 200, 7]],
      ['Subred en la nube', [10, 0, 1, 15], 20, [10, 0, 16, 4]],
      ['Servidor en internet', [203, 0, 113, 10], 24, [192, 168, 1, 20]],
      ['Loopback (tú mismo)', [127, 0, 0, 1], 8, [127, 0, 0, 53]],
    ];
    let ip = [192, 168, 1, 20], pref = 24, otra = [192, 168, 1, 35];
    const casillas = (cls) => [0, 1, 2, 3].map((k) => `<input type="number" min="0" max="255" class="rv-oct ${cls}" data-k="${k}" aria-label="octeto ${k + 1}">`).join('<span class="rv-punto">.</span>');
    w.innerHTML = `
      <div class="rv-ip-arriba">
        <div class="rv-ip-entrada">${casillas('rv-a')}<span class="rv-barra">/</span><b class="rv-pref"></b></div>
        <label class="rv-slider">máscara <input type="range" min="8" max="30" step="1" aria-label="prefijo"></label>
      </div>
      <div class="rv-ejemplos">${ejemplos.map((e, k) => `<button type="button" class="pv-btn sec" data-e="${k}">${e[0]}</button>`).join('')}</div>
      <div class="rv-bits"></div>
      <div class="rv-bits-rotulos"><span class="rv-r-red"></span><span class="rv-r-host"></span></div>
      <div class="rv-ip-datos">
        <div><span class="pv-rotulo">Red</span><b class="rv-d-red"></b><small class="rv-d-mask"></small></div>
        <div><span class="pv-rotulo">Caben</span><b class="rv-d-hosts"></b><small class="rv-d-formula"></small></div>
        <div><span class="pv-rotulo">Rango de equipos</span><b class="rv-d-rango"></b><small class="rv-d-bc"></small></div>
        <div><span class="pv-rotulo">Tipo</span><b class="rv-d-tipo"></b><small class="rv-d-tipo2"></small></div>
      </div>
      <div class="rv-misma">
        <span>¿Y este otro equipo?</span>
        <div class="rv-ip-entrada peque">${casillas('rv-b')}</div>
        <p class="rv-misma-r"></p>
      </div>`;
    const aNum = (o) => ((o[0] << 24) >>> 0) + (o[1] << 16) + (o[2] << 8) + o[3];
    const aIp = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
    const mascara = (p) => (p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0);
    const tipo = (o) => {
      if (o[0] === 10 || (o[0] === 172 && o[1] >= 16 && o[1] <= 31) || (o[0] === 192 && o[1] === 168)) return ['PRIVADA', 'Solo existe dentro de una red: casa, empresa o nube. Internet no la ve.'];
      if (o[0] === 127) return ['LOOPBACK', 'Es la máquina hablando consigo misma (localhost).'];
      if (o[0] === 169 && o[1] === 254) return ['AUTOMÁTICA', 'El equipo no consiguió IP del router (DHCP).'];
      return ['PÚBLICA', 'Se ve desde todo internet. Es única en el mundo.'];
    };
    const pintar = () => {
      w.querySelectorAll('.rv-a').forEach((x) => { x.value = ip[x.dataset.k]; });
      w.querySelectorAll('.rv-b').forEach((x) => { x.value = otra[x.dataset.k]; });
      w.querySelector('.rv-pref').textContent = pref;
      w.querySelector('input[type="range"]').value = pref;
      const bits = ip.map((o) => o.toString(2).padStart(8, '0')).join('');
      w.querySelector('.rv-bits').innerHTML = [0, 1, 2, 3].map((b) => `<div class="rv-byte">${
        [...bits.slice(b * 8, b * 8 + 8)].map((c, j) => `<i class="${b * 8 + j < pref ? 'rv-bred' : 'rv-bhost'}">${c}</i>`).join('')}</div>`).join('');
      w.querySelector('.rv-r-red').textContent = `RED · ${pref} bits · el barrio`;
      w.querySelector('.rv-r-host').textContent = `EQUIPO · ${32 - pref} bits · la casa`;
      w.querySelector('.rv-bits-rotulos').style.setProperty('--p', pref);
      const m = mascara(pref), n = aNum(ip), red = (n & m) >>> 0, bc = (red | (~m >>> 0)) >>> 0;
      w.querySelector('.rv-d-red').textContent = `${aIp(red)}/${pref}`;
      w.querySelector('.rv-d-mask').textContent = `máscara ${aIp(m)}`;
      w.querySelector('.rv-d-hosts').textContent = `${(2 ** (32 - pref) - 2).toLocaleString('es-CO')} equipos`;
      w.querySelector('.rv-d-formula').textContent = `2^${32 - pref} − 2 (red y broadcast)`;
      w.querySelector('.rv-d-rango').textContent = `${aIp(red + 1)} – ${aIp(bc - 1)}`;
      w.querySelector('.rv-d-bc').textContent = `broadcast ${aIp(bc)}`;
      const [t, t2] = tipo(ip);
      const bt = w.querySelector('.rv-d-tipo');
      bt.textContent = t;
      bt.className = `rv-d-tipo rv-tipo-${t === 'PÚBLICA' ? 'pub' : 'priv'}`;
      w.querySelector('.rv-d-tipo2').textContent = t2;
      const misma = ((aNum(otra) & m) >>> 0) === red;
      const r = w.querySelector('.rv-misma-r');
      r.className = `rv-misma-r ${misma ? 'rv-si' : 'rv-no'}`;
      r.innerHTML = misma
        ? `✔ <b>Misma red</b> (${aIp(red)}/${pref}): se hablan directo, sin pasar por el router.`
        : `✘ <b>Otra red</b>: el paquete sale por la <b>puerta de enlace</b> (el router).`;
    };
    const leer = (cls, arr) => w.querySelectorAll(cls).forEach((x) => x.addEventListener('input', () => {
      const v = Math.max(0, Math.min(255, parseInt(x.value, 10) || 0));
      arr[x.dataset.k] = v;
      pintar();
    }));
    leer('.rv-a', ip);
    leer('.rv-b', otra);
    w.querySelector('input[type="range"]').addEventListener('input', (e) => { pref = Number(e.target.value); pintar(); });
    w.querySelectorAll('[data-e]').forEach((b) => b.addEventListener('click', () => {
      const e = ejemplos[b.dataset.e];
      e[1].forEach((v, k) => { ip[k] = v; });
      e[3].forEach((v, k) => { otra[k] = v; });
      pref = e[2];
      w.querySelectorAll('[data-e]').forEach((x) => x.classList.toggle('rv-elegido', x === b));
      pintar();
    }));
    w.querySelector('[data-e="0"]').classList.add('rv-elegido');
    pintar();
  });

  /* ================================================================ puertos y firewall */
  document.querySelectorAll('.sim-puertos').forEach((w) => {
    const conFw = w.dataset.firewall === 'si';
    const base = [
      { p: 22, proto: 'SSH', srv: 'sshd', vis: 'Tú, el administrador', on: true, fw: true },
      { p: 80, proto: 'HTTP', srv: 'nginx', vis: 'Un navegador', on: true, fw: true },
      { p: 443, proto: 'HTTPS', srv: 'nginx', vis: 'Un navegador', on: true, fw: true },
      { p: 3306, proto: 'MySQL', srv: 'mysqld', vis: 'Un bot atacante', on: true, fw: false, malo: true },
      { p: 5432, proto: 'PostgreSQL', srv: 'postgres', vis: 'Un bot atacante', on: false, fw: false, malo: true },
      { p: 8080, proto: 'App de prueba', srv: 'node', vis: 'Un curioso', on: true, fw: false },
    ];
    let carriles = base.map((c) => ({ ...c }));
    let ultimo = '';
    let turno = 0;
    w.classList.toggle('rv-con-fw', conFw);
    w.innerHTML = `
      <div class="rv-izq">
        <div class="rv-carriles-cab"><span>Desde internet</span><span>${conFw ? 'firewall · clic para cambiar' : ''}</span><span>Puertas · clic: on/off</span></div>
        <div class="rv-carriles"></div>
      </div>
      <div class="rv-lado">
        ${terminal(conFw ? 'reglas del firewall' : 'quién escucha', '')}
        <p class="rv-resumen"></p>
        <div class="pv-botones">
          <button type="button" class="pv-btn" data-a="enviar">▶ Enviar visitas</button>
          <button type="button" class="pv-btn sec" data-a="reset">Reiniciar</button>
        </div>
      </div>`;
    const cont = w.querySelector('.rv-carriles');
    const pintar = () => {
      cont.innerHTML = carriles.map((c, k) => `
        <div class="rv-carril${c.malo ? ' rv-malo' : ''}" data-k="${k}">
          <div class="rv-visita">${esc(c.vis)}<small>quiere el puerto ${c.p}</small></div>
          <div class="rv-via"><span class="rv-bola" hidden></span><span class="rv-resultado"></span>
          ${conFw ? `<button type="button" class="rv-muro ${c.fw ? 'rv-permite' : 'rv-bloquea'}" data-fw="${k}" title="Cambiar la regla del puerto ${c.p}">${c.fw ? 'ALLOW' : 'DENY'}</button>` : ''}</div>
          <button type="button" class="rv-puerta ${c.on ? 'rv-on' : 'rv-off'}" data-on="${k}" title="Encender o apagar el servicio">
            <b>${c.p}</b><span>${c.proto}</span><small>${c.on ? `escucha ${c.srv}` : 'apagado'}</small>
          </button>
        </div>`).join('');
      const salida = conFw
        ? `<span class="pv-pr">$</span> sudo ufw status\nStatus: active\nDefault: deny (incoming)\n${carriles.filter((c) => c.fw).map((c) => `${(c.p + '/tcp').padEnd(10)}ALLOW   Anywhere`).join('\n')}${ultimo ? `\n<span class="rv-ultimo"><span class="pv-pr">$</span> ${esc(ultimo)}</span>` : ''}`
        : `<span class="pv-pr">$</span> sudo ss -tlnp\n${carriles.filter((c) => c.on).map((c) => `LISTEN  0.0.0.0:${String(c.p).padEnd(6)} ${c.srv}`).join('\n') || '(nadie escucha)'}${ultimo ? `\n<span class="rv-ultimo"><span class="pv-pr">$</span> ${esc(ultimo)}</span>` : ''}`;
      w.querySelector('.rv-term-salida').innerHTML = salida;
      w.querySelector('.rv-resumen').innerHTML = conFw
        ? 'El firewall decide <b>antes</b> de llegar a la puerta. Regla de oro: permitir solo lo necesario y <b>nunca</b> cerrar el 22 si entras por SSH.'
        : 'Un <b>puerto</b> es una puerta numerada del servidor. Detrás de cada puerta abierta hay un programa <b>escuchando</b>.';
    };
    const enviar = async () => {
      const mio = ++turno;
      pintar();
      const filas = [...cont.querySelectorAll('.rv-carril')];
      filas.forEach((f) => { const b = f.querySelector('.rv-bola'); b.hidden = false; b.className = 'rv-bola'; });
      await espera(60);
      if (mio !== turno) return;
      filas.forEach((f, k) => {
        const c = carriles[k];
        const b = f.querySelector('.rv-bola');
        b.classList.add(conFw && !c.fw ? 'rv-hasta-muro' : 'rv-hasta-puerta');
      });
      await espera(900);
      if (mio !== turno) return;
      let entran = 0, expuestos = 0;
      filas.forEach((f, k) => {
        const c = carriles[k];
        const r = f.querySelector('.rv-resultado');
        let cls, txt;
        if (conFw && !c.fw) { cls = 'rv-bloq'; txt = '⛔ bloqueado'; }
        else if (!c.on) { cls = 'rv-rech'; txt = '✘ Connection refused'; }
        else { cls = 'rv-ok'; txt = `✔ responde ${c.srv}`; entran++; if (c.malo) expuestos++; }
        r.className = `rv-resultado ${cls}`;
        r.textContent = txt;
        f.classList.add(cls);
      });
      const res = w.querySelector('.rv-resumen');
      if (expuestos) res.innerHTML = `<b class="rv-alerta">⚠ ¡Un bot llegó a tu base de datos!</b> Las bases de datos nunca deben quedar abiertas a internet.${conFw ? ' Bloquéala en el firewall.' : ' Apágala o… <b>pon un firewall</b>.'}`;
      else res.innerHTML = `Entraron ${entran} de ${carriles.length}. ${conFw ? 'Solo pasa lo que el firewall permite <b>y</b> tiene un programa escuchando.' : 'Una puerta sin programa detrás responde “Connection refused”.'}`;
    };
    w.addEventListener('click', (e) => {
      const on = e.target.closest('[data-on]');
      const fw = e.target.closest('[data-fw]');
      if (on) {
        const c = carriles[on.dataset.on];
        c.on = !c.on;
        ultimo = `sudo systemctl ${c.on ? 'start' : 'stop'} ${c.srv === 'mysqld' ? 'mysql' : c.srv === 'sshd' ? 'ssh' : c.srv}`;
        turno++; pintar();
      } else if (fw) {
        const c = carriles[fw.dataset.fw];
        c.fw = !c.fw;
        ultimo = c.fw ? `sudo ufw allow ${c.p}/tcp` : `sudo ufw deny ${c.p}/tcp`;
        if (c.p === 22 && !c.fw) ultimo += '   ← ¡te acabas de quedar por fuera!';
        turno++; pintar();
      }
    });
    w.querySelector('[data-a="enviar"]').addEventListener('click', enviar);
    w.querySelector('[data-a="reset"]').addEventListener('click', () => { carriles = base.map((c) => ({ ...c })); ultimo = ''; turno++; pintar(); });
    pintar();
  });

  /* ================================================================ DNS paso a paso */
  document.querySelectorAll('.sim-dns').forEach((w) => {
    const IP = '203.0.113.10';
    const nodos = [
      ['pc', 'Tu PC', '/etc/hosts + caché'],
      ['res', 'Resolver', '8.8.8.8 · tiene caché'],
      ['raiz', 'Raíz', '“.” · 13 grupos en el mundo'],
      ['co', 'Servidor .co', 'conoce los dominios .co'],
      ['aut', 'fesc.edu.co', 'el que tiene la respuesta'],
    ];
    w.innerHTML = `
      <div class="rv-dns-mapa">
        ${nodos.map(([id, t, s]) => `<div class="rv-nodo" data-n="${id}"><b>${t}</b><span>${s}</span><em class="rv-cache" hidden></em></div>`).join('')}
        <div class="rv-paquete" hidden></div>
      </div>
      <div class="rv-abajo rv-dns-abajo">
        <div class="rv-explica">
          <ol class="rv-log" aria-live="polite"></ol>
          <div class="pv-botones">
            <button type="button" class="pv-btn" data-a="sig">▶ Siguiente</button>
            <button type="button" class="pv-btn sec" data-a="otra">Preguntar otra vez</button>
            <button type="button" class="pv-btn sec" data-a="hosts">/etc/hosts: <b>no</b></button>
            <button type="button" class="pv-btn sec" data-a="reset">Reiniciar</button>
          </div>
        </div>
        <div class="rv-registros">
          <span class="pv-rotulo">Tipos de registro</span>
          <table>
            <tr><td>A</td><td>nombre → IPv4</td></tr>
            <tr><td>AAAA</td><td>nombre → IPv6</td></tr>
            <tr><td>CNAME</td><td>alias de otro nombre</td></tr>
            <tr><td>MX</td><td>servidor de correo</td></tr>
            <tr><td>TXT</td><td>texto (verificaciones)</td></tr>
          </table>
          <p class="rv-ms"></p>
        </div>
      </div>`;
    const mapa = w.querySelector('.rv-dns-mapa');
    const paq = w.querySelector('.rv-paquete');
    const nodo = (id) => w.querySelector(`[data-n="${id}"]`);
    let hosts = false, cachePc = false, cacheRes = false, i = 0, turno = 0, pasos = [];

    const completa = [
      { ruta: ['pc'], et: '¿/etc/hosts? ¿caché?', on: ['pc'], log: '<b>Tu PC</b> busca primero en <code>/etc/hosts</code> y en su caché: nada.' },
      { ruta: ['pc', 'res'], et: '¿tienda.fesc.edu.co?', on: ['pc', 'res'], log: '<b>Tu PC → Resolver:</b> ¿cuál es la IP de tienda.fesc.edu.co?' },
      { ruta: ['res', 'raiz', 'res'], et: 'pregunta a los de .co', on: ['res', 'raiz'], log: '<b>Resolver → Raíz:</b> no sé esa, pero los dominios .co los maneja <i>a.nic.co</i>.' },
      { ruta: ['res', 'co', 'res'], et: 'pregunta a ns1.fesc.edu.co', on: ['res', 'co'], log: '<b>Resolver → .co:</b> ese dominio lo administra <i>ns1.fesc.edu.co</i>.' },
      { ruta: ['res', 'aut', 'res'], et: `A ${IP}`, on: ['res', 'aut'], log: `<b>Resolver → fesc.edu.co:</b> registro <b>A</b> = <b>${IP}</b> (TTL 3600 s).` },
      { ruta: ['res', 'pc'], et: IP, on: ['res', 'pc'], fin: true, ms: '≈ 120 ms', log: `<b>Resolver → Tu PC:</b> ${IP}. Los dos lo guardan en caché por una hora.` },
    ];
    const desdeCache = [
      { ruta: ['pc'], et: `caché: ${IP}`, on: ['pc'], fin: true, ms: '0 ms', log: `<b>Tu PC</b> lo tiene en caché: ${IP}. <b>No pregunta a nadie.</b>` },
    ];
    const desdeHosts = [
      { ruta: ['pc'], et: '/etc/hosts: 127.0.0.1', on: ['pc'], fin: true, ms: '0 ms', log: '<b>/etc/hosts</b> dice <code>127.0.0.1 tienda.fesc.edu.co</code>: gana siempre y <b>nunca pregunta al DNS</b>. (Misión 3 del laboratorio)' },
    ];
    const elegir = () => (hosts ? desdeHosts : cachePc ? desdeCache : completa);
    const pintarEstado = () => {
      w.querySelector('[data-a="hosts"]').innerHTML = `/etc/hosts: <b>${hosts ? 'sí' : 'no'}</b>`;
      const cp = nodo('pc').querySelector('.rv-cache');
      cp.hidden = !(cachePc || hosts);
      cp.textContent = hosts ? 'hosts: 127.0.0.1' : `caché: ${IP}`;
      const cr = nodo('res').querySelector('.rv-cache');
      cr.hidden = !cacheRes;
      cr.textContent = `caché: ${IP}`;
      w.querySelector('[data-a="sig"]').disabled = i >= pasos.length;
    };
    const empezar = () => {
      turno++;
      pasos = elegir();
      i = 0;
      w.querySelector('.rv-log').innerHTML = '';
      w.querySelector('.rv-ms').textContent = '';
      paq.hidden = true;
      w.querySelectorAll('.rv-nodo').forEach((n) => n.classList.remove('rv-activo'));
      pintarEstado();
    };
    const siguiente = async () => {
      if (i >= pasos.length) return;
      const mio = ++turno;
      const p = pasos[i++];
      w.querySelectorAll('.rv-nodo').forEach((n) => n.classList.toggle('rv-activo', p.on.includes(n.dataset.n)));
      const li = document.createElement('li');
      li.innerHTML = p.log;
      w.querySelector('.rv-log').append(li);
      pintarEstado();
      const ok = await viajar(paq, mapa, p.ruta.map(nodo), p.et, () => mio !== turno, 600);
      if (ok && p.fin) {
        if (!hosts) { cachePc = true; cacheRes = true; }
        w.querySelector('.rv-ms').innerHTML = `Tiempo: <b>${p.ms}</b>`;
        pintarEstado();
      }
    };
    w.querySelector('[data-a="sig"]').addEventListener('click', siguiente);
    w.querySelector('[data-a="otra"]').addEventListener('click', empezar);
    w.querySelector('[data-a="hosts"]').addEventListener('click', () => { hosts = !hosts; empezar(); });
    w.querySelector('[data-a="reset"]').addEventListener('click', () => { hosts = false; cachePc = false; cacheRes = false; empezar(); });
    empezar();
  });

  /* ================================================================ llaves SSH */
  document.querySelectorAll('.sim-llaves').forEach((w) => {
    const pasos = [
      { cmd: 'ssh-keygen -t ed25519', nota: 'Se crean <b>dos archivos</b> en tu laptop: la <b>llave privada</b> (nunca sale de tu equipo) y la <b>pública</b>, que funciona como un <b>candado</b>: puedes regalar copias.' },
      { cmd: 'ssh-copy-id deploy@servidor', nota: 'Copias el <b>candado</b> (la .pub) al servidor, dentro de <code>~/.ssh/authorized_keys</code> del usuario deploy. La privada se queda contigo.' },
      { cmd: 'ssh deploy@servidor', nota: 'El servidor te manda un <b>reto</b>; tu laptop lo firma con la <b>llave privada</b>; el servidor comprueba la firma con el candado. Cuadra: <b>entras sin contraseña</b>.' },
      { cmd: 'ssh deploy@servidor   # el intruso', nota: 'Un intruso que consiguió tu <b>.pub</b> no puede firmar el reto: sin la privada, el candado no abre. <b>Permission denied (publickey).</b>' },
      { cmd: 'PasswordAuthentication no   # sshd_config', nota: 'Último paso: <b>apagar las contraseñas</b> en <code>/etc/ssh/sshd_config</code>. Los bots que prueban “123456” ya no tienen por dónde entrar.' },
    ];
    let hechos = 0, turno = 0;
    w.innerHTML = `
      <div class="pv-col">
        <div class="pv-terminal">
          <div class="pv-terminal-barra"><i></i><i></i><i></i><span>terminal</span></div>
          <ol class="pv-cmds">${pasos.map((p, k) => `<li><button type="button" data-i="${k}"><span class="pv-pr">$</span> ${esc(p.cmd)}</button></li>`).join('')}</ol>
        </div>
        <div class="pv-botones">
          <button type="button" class="pv-btn" data-a="sig">▶ Ejecutar el siguiente</button>
          <button type="button" class="pv-btn sec" data-a="reset">Reiniciar</button>
        </div>
        <p class="pv-nota"></p>
      </div>
      <div class="rv-llaves-escena">
        <div class="rv-equipo rv-laptop">
          <span class="pv-rotulo">Tu laptop · ~/.ssh</span>
          <div class="rv-archivos"></div>
        </div>
        <div class="rv-equipo rv-server">
          <span class="pv-rotulo">Servidor · authorized_keys de deploy</span>
          <div class="rv-autorizadas"></div>
          <div class="rv-puerta-ssh"></div>
          <pre class="rv-sshd" hidden># /etc/ssh/sshd_config
PermitRootLogin no
<b>PasswordAuthentication no</b></pre>
        </div>
        <div class="rv-equipo rv-intruso" hidden>
          <span class="pv-rotulo">Intruso</span>
          <div class="rv-archivos-intruso"></div>
        </div>
        <div class="rv-equipo rv-bots" hidden>
          <span class="pv-rotulo">Bots de internet</span>
          <p class="mono">root / 123456<br>admin / admin<br>deploy / password</p>
        </div>
        <div class="rv-paquete" hidden></div>
      </div>`;
    const escena = w.querySelector('.rv-llaves-escena');
    const paq = w.querySelector('.rv-paquete');
    const $ = (s) => w.querySelector(s);
    const archivo = (ico, nombre, info, cls) => `<div class="rv-archivo ${cls}">${ico}<div><b>${nombre}</b><small>${info}</small></div></div>`;

    const pintar = (animar) => {
      const mio = ++turno;
      const cancel = () => mio !== turno;
      w.querySelectorAll('.pv-cmds button').forEach((b, k) => {
        b.classList.toggle('hecho', k < hechos);
        b.classList.toggle('siguiente', k === hechos);
      });
      $('[data-a="sig"]').disabled = hechos >= pasos.length;
      $('.pv-nota').innerHTML = hechos ? pasos[hechos - 1].nota : 'Haz clic en <b>Ejecutar</b>: vamos a entrar a un servidor <b>sin contraseña</b>.';
      $('.rv-archivos').innerHTML = hechos >= 1
        ? archivo(LLAVE, 'id_ed25519', 'privada · 600 · nunca sale de aquí', `rv-privada${animar && hechos === 1 ? ' pv-nuevo' : ''}`)
          + archivo(CANDADO, 'id_ed25519.pub', 'pública · 644 · se puede compartir', `rv-publica${animar && hechos === 1 ? ' pv-nuevo' : ''}`)
        : '<span class="pv-vacio">vacía</span>';
      $('.rv-autorizadas').innerHTML = hechos >= 2 ? archivo(CANDADO, 'ssh-ed25519 AAAAC3Nz… tu@laptop', 'tu candado', `rv-publica${animar && hechos === 2 ? ' pv-nuevo' : ''}`) : '<span class="pv-vacio">vacío: nadie puede entrar con llave</span>';
      const puerta = $('.rv-puerta-ssh');
      puerta.className = 'rv-puerta-ssh';
      puerta.innerHTML = hechos >= 3 && !(animar && hechos === 3) ? '✔ deploy@servidor:~$' : '🔒 cerrado';
      if (hechos >= 3 && !(animar && hechos === 3)) puerta.classList.add('rv-abierta');
      $('.rv-intruso').hidden = hechos < 4;
      $('.rv-archivos-intruso').innerHTML = archivo(CANDADO, 'id_ed25519.pub (copiada)', 'sin la llave privada', 'rv-publica');
      $('.rv-bots').hidden = hechos < 5;
      $('.rv-sshd').hidden = hechos < 5;
      paq.hidden = true;
      if (!animar) return;
      const lap = $('.rv-laptop'), srv = $('.rv-server'), intr = $('.rv-intruso'), bots = $('.rv-bots');
      (async () => {
        if (hechos === 2) {
          await viajar(paq, escena, [$('.rv-laptop .rv-publica'), srv], `${CANDADO} copia de la .pub`, cancel, 900);
          if (!cancel()) paq.hidden = true;
        } else if (hechos === 3) {
          if (!await viajar(paq, escena, [lap, srv], 'Hola, soy deploy', cancel)) return;
          if (!await viajar(paq, escena, [srv, lap], 'Reto: firma esto → 7f3a9c', cancel)) return;
          if (!await viajar(paq, escena, [lap, srv], `${LLAVE} firma con la privada`, cancel)) return;
          paq.innerHTML = `${CANDADO} ¿cuadra con el candado? ✔`;
          await espera(900);
          if (cancel()) return;
          paq.hidden = true;
          puerta.innerHTML = '✔ deploy@servidor:~$';
          puerta.classList.add('rv-abierta', 'pv-nuevo');
        } else if (hechos === 4) {
          if (!await viajar(paq, escena, [intr, srv], 'Hola, soy deploy', cancel)) return;
          if (!await viajar(paq, escena, [srv, intr], 'Reto: firma esto → 51c0e2', cancel)) return;
          paq.innerHTML = '✘ no tiene la privada: no puede firmar';
          paq.classList.add('rv-paq-mal');
          await espera(1400);
          paq.classList.remove('rv-paq-mal');
          if (cancel()) return;
          paq.hidden = true;
          intr.querySelector('.rv-archivos-intruso').insertAdjacentHTML('beforeend', '<p class="rv-denegado pv-nuevo">Permission denied (publickey)</p>');
        } else if (hechos === 5) {
          if (!await viajar(paq, escena, [bots, srv], 'contraseña: 123456', cancel)) return;
          paq.innerHTML = '✘ contraseñas apagadas';
          paq.classList.add('rv-paq-mal');
          await espera(1300);
          paq.classList.remove('rv-paq-mal');
          if (!cancel()) paq.hidden = true;
        }
      })();
    };
    $('[data-a="sig"]').addEventListener('click', () => { if (hechos < pasos.length) { hechos++; pintar(true); } });
    $('[data-a="reset"]').addEventListener('click', () => { hechos = 0; pintar(false); });
    w.querySelectorAll('.pv-cmds button').forEach((b) => b.addEventListener('click', () => {
      const k = Number(b.dataset.i);
      hechos = k + 1;
      pintar(true);
    }));
    pintar(false);
  });
})();
