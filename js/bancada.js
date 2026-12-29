/* BANCADA: TV com cabos de física simples e cabo gigante do processo */
(function () {
  'use strict';
  const TD = window.TD || { reduzido: false, mouse: { x: 0, y: 0 } };
  const NS = 'http://www.w3.org/2000/svg';
  const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
  const f1 = v => v.toFixed(1);

  // Curva suave passando pelos meios dos pontos
  function curva(p) {
    let d = 'M' + f1(p[0].x) + ' ' + f1(p[0].y);
    for (let i = 1; i < p.length - 2; i++) d += 'Q' + f1(p[i].x) + ' ' + f1(p[i].y) + ' ' + f1((p[i].x + p[i + 1].x) / 2) + ' ' + f1((p[i].y + p[i + 1].y) / 2);
    const a = p[p.length - 2], b = p[p.length - 1];
    return d + 'Q' + f1(a.x) + ' ' + f1(a.y) + ' ' + f1(b.x) + ' ' + f1(b.y);
  }
  function amostrar(d, n) {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    const total = path.getTotalLength(), pontos = [];
    for (let i = 0; i < n; i++) { const q = path.getPointAtLength(total * i / (n - 1)); pontos.push({ x: q.x, y: q.y }); }
    pontos.total = total;
    return pontos;
  }

  /* ---------------- TV ---------------- */
  function ligarTV() {
    const secao = document.querySelector('.cabling-section');
    if (!secao) return;
    const demo = secao.querySelector('.cable-demo'), tv = secao.querySelector('.tv');
    const feedback = secao.querySelector('#cable-feedback');
    const botoes = [...secao.querySelectorAll('[data-mode]')];
    const svg = secao.querySelector('.pc-schematic'), chuvisco = secao.querySelector('.chuvisco');
    const pupilas = [...svg.querySelectorAll('.pupila')];
    const N = 38;

    const cabos = [...svg.querySelectorAll('.cabo')].map((g, k) => {
      const paths = [...g.querySelectorAll('path')], d = paths[0].getAttribute('d');
      const org = amostrar(d, N), solto = amostrar(g.dataset.solto, N);
      const folga = p => p.slice(1).map((q, i) => Math.hypot(q.x - p[i].x, q.y - p[i].y));
      return { paths, d, k, org, solto, folgaOrg: folga(org), folgaSolto: folga(solto), p: org.map(q => ({ x: q.x, y: q.y, vx: 0, vy: 0 })) };
    });
    const solto = () => demo.dataset.cableState === 'loose';
    let naTela = false, quadro = 0, antes = 0, sobra = 0, tempo = 0, calma = 0, pega = null, estreia = false;
    const cursor = { x: -999, y: -999, dentro: false };
    const olhar = { x: 0, y: 0 };

    function posicionar() {
      cabos.forEach(c => {
        const alvo = solto() ? c.solto : c.org;
        c.p.forEach((q, i) => { q.x = alvo[i].x; q.y = alvo[i].y; q.vx = q.vy = 0; });
        desenhar(c, !solto());
      });
    }
    function desenhar(c, limpo) { const d = limpo ? c.d : curva(c.p); c.paths.forEach(p => p.setAttribute('d', d)); }

    function passo() {
      tempo += 1 / 60;
      const s = solto();
      let energia = 0;
      for (const c of cabos) {
        const alvo = s ? c.solto : c.org, folga = s ? c.folgaSolto : c.folgaOrg;
        const k = s ? .014 : .07, atrito = s ? .93 : .8;
        for (let i = 1; i < N - 1; i++) {
          const q = c.p[i], a = alvo[i];
          let ax = a.x, ay = a.y;
          if (s) {
            ax += Math.sin(tempo * 1.7 + i * .33 + c.k * 2.1) * 15;
            ay += Math.cos(tempo * 1.3 + i * .27 + c.k * 1.4) * 13 + 8;
          }
          q.vx = (q.vx + (ax - q.x) * k) * atrito;
          q.vy = (q.vy + (ay - q.y) * k) * atrito;
          if (cursor.dentro && !pega) {
            const dx = q.x - cursor.x, dy = q.y - cursor.y, r = Math.hypot(dx, dy) || 1, raio = s ? 74 : 30;
            if (r < raio) { const f = (1 - r / raio) * (s ? 3.4 : 1.5); q.vx += dx / r * f; q.vy += dy / r * f; }
          }
          q.x += q.vx; q.y += q.vy;
          energia += Math.abs(q.vx) + Math.abs(q.vy);
        }
        const puxado = pega && pega.c === c;
        for (let volta = 0; volta < 5; volta++) {
          if (puxado) { const q = c.p[pega.i]; q.x = pega.x; q.y = pega.y; q.vx = q.vy = 0; }
          for (let i = 0; i < N - 1; i++) {
            const a = c.p[i], b = c.p[i + 1], dx = b.x - a.x, dy = b.y - a.y, r = Math.hypot(dx, dy) || .01;
            const sobraFio = r - folga[i] * (puxado ? 1.25 : 1.05);
            if (sobraFio <= 0) continue;
            const m = sobraFio / r * .5;
            if (i > 0) { a.x += dx * m; a.y += dy * m; }
            if (i < N - 2) { b.x -= dx * m; b.y -= dy * m; }
          }
        }
        if (puxado) { const q = c.p[pega.i]; q.x = pega.x; q.y = pega.y; }
      }
      calma = !s && !pega && energia < 1.2 ? calma + 1 : 0;
    }

    function animar(agora) {
      quadro = 0;
      if (!naTela || TD.reduzido) return;
      sobra = Math.min(sobra + (agora - antes) / 1000, .05); antes = agora;
      while (sobra >= 1 / 60) { passo(); sobra -= 1 / 60; }
      if (calma < 3) cabos.forEach(c => desenhar(c, calma === 2));
      const r = svg.getBoundingClientRect();
      const mx = limitar((TD.mouse.x - r.left - r.width / 2) / (innerWidth * .4), -1, 1), my = limitar((TD.mouse.y - r.top - r.height * .18) / (innerHeight * .5), -1, 1);
      olhar.x += (mx * 15 - olhar.x) * .16; olhar.y += (my * 15 - olhar.y) * .16;
      pupilas.forEach(p => { p.style.setProperty('--ox', f1(olhar.x) + 'px'); p.style.setProperty('--oy', f1(olhar.y) + 'px'); });
      quadro = requestAnimationFrame(animar);
    }
    function acordar() { if (!quadro && naTela && !TD.reduzido) { antes = performance.now(); quadro = requestAnimationFrame(animar); } }

    let fimChiado = 0, chiando = 0;
    function chiar() {
      if (TD.reduzido) return;
      const ctx = chuvisco.getContext('2d'), img = ctx.createImageData(chuvisco.width, chuvisco.height);
      const px = new Uint32Array(img.data.buffer);
      fimChiado = performance.now() + 380;
      demo.classList.remove('chiado'); void demo.offsetWidth; demo.classList.add('chiado');
      cancelAnimationFrame(chiando);
      (function tela(agora) {
        if (agora > fimChiado) { demo.classList.remove('chiado'); return; }
        const faixa = Math.random() * chuvisco.height;
        for (let y = 0, i = 0; y < chuvisco.height; y++) {
          const clara = Math.abs(y - faixa) < 7;
          for (let x = 0; x < chuvisco.width; x++, i++) { const v = clara ? 225 + Math.random() * 30 : Math.random() * 255; px[i] = 0xff000000 | v << 16 | v << 8 | v; }
        }
        ctx.putImageData(img, 0, 0);
        chiando = requestAnimationFrame(tela);
      })(performance.now());
    }

    botoes.forEach(botao => botao.addEventListener('click', () => {
      const mudou = demo.dataset.cableState !== botao.dataset.mode;
      demo.dataset.cableState = botao.dataset.mode;
      botoes.forEach(b => b.setAttribute('aria-pressed', String(b === botao)));
      feedback.textContent = botao.dataset.mode === 'organized'
        ? 'Rotas definidas. Cabos agrupados. Hardware em destaque.'
        : 'Fios cruzando o gabinete e ocupando o espaço dos componentes.';
      pega = null; calma = 0;
      if (TD.reduzido) return posicionar();
      if (mudou) chiar();
      acordar();
    }));

    function noDesenho(e) {
      const m = svg.getScreenCTM();
      return m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : { x: -999, y: -999 };
    }
    function maisPerto(q, raio) {
      let melhor = null, menor = raio;
      cabos.forEach(c => c.p.forEach((p, i) => {
        if (i < 1 || i > N - 2) return;
        const r = Math.hypot(p.x - q.x, p.y - q.y);
        if (r < menor) { menor = r; melhor = { c, i, x: q.x, y: q.y }; }
      }));
      return melhor;
    }
    svg.addEventListener('pointerdown', e => {
      if (TD.reduzido || e.button) return;
      pega = maisPerto(noDesenho(e), e.pointerType === 'mouse' ? 30 : 52);
      if (!pega) return;
      calma = 0;
      svg.setPointerCapture(e.pointerId);
      svg.classList.add('puxando');
      acordar();
    });
    svg.addEventListener('pointermove', e => {
      const q = noDesenho(e);
      cursor.x = q.x; cursor.y = q.y; cursor.dentro = e.pointerType === 'mouse';
      if (cursor.dentro) calma = Math.min(calma, 0);
      if (pega) { pega.x = limitar(q.x, -10, 770); pega.y = limitar(q.y, -10, 630); }
    });
    // touch-action: pan-y faz o navegador cancelar o gesto quando a pessoa rola a página
    const soltar = () => { pega = null; calma = 0; svg.classList.remove('puxando'); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => svg.addEventListener(t, soltar));
    svg.addEventListener('pointerleave', () => { cursor.dentro = false; });

    // Entram embolados e se arrumam na primeira vez que a TV aparece
    if (!TD.reduzido) cabos.forEach(c => { c.p.forEach((q, i) => { q.x = c.solto[i].x; q.y = c.solto[i].y; }); desenhar(c, false); });
    new IntersectionObserver(([e]) => {
      naTela = e.isIntersecting;
      tv.classList.toggle('na-tela', naTela);
      if (!naTela) return;
      if (TD.reduzido) return posicionar();
      if (e.intersectionRatio >= .4 && !estreia) { estreia = true; chiar(); }
      if (estreia) acordar();
    }, { threshold: [0, .4] }).observe(demo);
  }

  /* ---------------- cabos que seguem o texto ---------------- */
  function preparar(d) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    const total = p.getTotalLength(), n = Math.ceil(total / 9), pts = [];
    for (let i = 0; i <= n; i++) { const q = p.getPointAtLength(total * i / n); pts.push({ x: q.x, y: q.y }); }
    return { total, n, pts, pedacos: pts.map((q, i) => (i ? 'L' : 'M') + f1(q.x) + ' ' + f1(q.y)) };
  }
  function ate(t, prog) {
    const pos = prog * t.n, i = Math.min(t.n - 1, Math.floor(pos)), f = pos - i, a = t.pts[i], b = t.pts[i + 1];
    const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
    const antes = t.pts[Math.max(0, i - 2)], depois = t.pts[Math.min(t.n, i + 3)];
    return { x, y, ang: Math.atan2(depois.y - antes.y, depois.x - antes.x) * 180 / Math.PI, d: t.pedacos.slice(0, i + 1).join('') + 'L' + f1(x) + ' ' + f1(y) };
  }
  // Roda só com a caixa na tela; progresso segue a rolagem com inércia
  function seguir(caixa, medir, pintar, alvoDe) {
    let dentro = false, quadro = 0, prog = 0, antes = 0, largura = 0, altura = 0;
    function volta(agora) {
      quadro = 0;
      const dt = Math.min(64, agora - antes || 16); antes = agora;
      const alvo = TD.reduzido ? 1 : alvoDe(caixa.getBoundingClientRect());
      prog += (alvo - prog) * (TD.reduzido ? 1 : 1 - Math.exp(-dt / 110));
      const parado = Math.abs(alvo - prog) < .0005;
      if (parado) prog = alvo;
      pintar(prog);
      if (dentro && !parado) quadro = requestAnimationFrame(volta);
    }
    const agendar = () => { if (dentro && !quadro) quadro = requestAnimationFrame(volta); };
    function remontar() {
      const r = caixa.getBoundingClientRect();
      if (Math.abs(r.width - largura) < 1 && Math.abs(r.height - altura) < 1) return;
      largura = r.width; altura = r.height;
      medir(r); pintar(prog); agendar();
    }
    new IntersectionObserver(([e]) => { dentro = e.isIntersecting; agendar(); }).observe(caixa);
    addEventListener('scroll', agendar, { passive: true });
    new ResizeObserver(remontar).observe(caixa);
    if (document.fonts) document.fonts.ready.then(() => { altura = 0; remontar(); });
    remontar();
  }

  function fioLateral() {
    const caixa = document.querySelector('.cabling-section .linhas');
    if (!caixa) return;
    const svg = caixa.querySelector('.fio-lateral');
    let t, paths, nos, inicio = -40;
    seguir(caixa, r => {
      const pequeno = innerWidth < 860, x = pequeno ? 20 : 34, g = pequeno ? 15 : 22, H = r.height;
      const centros = [...caixa.querySelectorAll('.detail-row > span')].map(s => { const q = s.getBoundingClientRect(); return { x: q.left - r.left, y: q.top - r.top + q.height * .52 }; });
      // no computador o cabo sai de baixo da TV; no celular começa junto do primeiro número
      let y = pequeno ? -14 : Math.min(-40, document.querySelector('.cabling-section .cable-demo').getBoundingClientRect().bottom - r.top - 30);
      inicio = y;
      let d = 'M' + x + ' ' + y;
      centros.forEach((c, i) => {
        const meio = (y + c.y) / 2, amp = Math.min(16, (c.y - y) * .12);
        d += 'C' + (x + amp) + ' ' + (y + (meio - y) * .5) + ' ' + (x - amp) + ' ' + meio + ' ' + x + ' ' + c.y;
        y = c.y;
      });
      d += 'C' + (x + 10) + ' ' + (y + 30) + ' ' + (x - 12) + ' ' + (H - 20) + ' ' + x + ' ' + Math.max(H, y + 60);
      t = preparar(d);
      svg.setAttribute('width', r.width); svg.setAttribute('height', H);
      const cores = ['--ciano', '--rosa', '--amarelo'];
      svg.innerHTML =
        '<path stroke="#fff" stroke-width="' + (g + 9) + '"/><path stroke="var(--roxo)" stroke-width="' + g + '"/><path stroke="var(--tinta)" stroke-width="' + g + '" stroke-dasharray="3 8" style="stroke-linecap:butt" opacity=".4"/>' +
        centros.map((c, i) => { const f = c.x - 8, l = f - x; return '<g class="no" transform="translate(' + x + ' ' + c.y + ')"><rect x="' + (l - 12) + '" y="-8" width="14" height="16" rx="3" fill="#fff"/><rect x="' + (-g * .95) + '" y="' + (-g) + '" width="' + (l - 10 + g * .95) + '" height="' + g * 2 + '" rx="9" fill="var(' + cores[i] + ')" stroke="#fff" stroke-width="4"/><path d="M-3-6V6M7-6V6" stroke="var(--tinta)" stroke-width="5"/></g>'; }).join('');
      paths = [...svg.children].filter(e => e.tagName === 'path'); nos = centros;
    }, p => { const a = ate(t, p); paths.forEach(q => q.setAttribute('d', a.d)); [...svg.querySelectorAll('.no')].forEach((n, i) => { n.style.transition = 'opacity .15s'; n.style.opacity = a.y >= nos[i].y - 14 ? 1 : 0; }); },
    r => limitar((innerHeight * .8 - r.top - inicio) / (r.height - inicio), 0, 1));
  }

  const TOMADA = '<g class="tomada"><g class="raios"><path class="des" d="M-150 -22L-196 -48M-164 26L-214 26M150 -22L196 -48M164 26L214 26M-112 -58L-138 -96M112 -58L138 -96"/></g>' +
    '<path class="des tinta" d="M-34 6H34V24H-34Z"/>';
  const TOMADA_FRENTE = '<path class="des branco" d="M-128 10Q-130 -4 -112 -4H112Q130 -4 128 10L122 98Q120 116 102 116H-102Q-120 116 -122 98Z"/><path class="des" d="M-96 116V130M96 116V130"/>' +
    '<path d="M-106 12H-84" class="des" style="stroke:#dcdfe8"/>' +
    '<g class="dormindo"><path class="des" d="M-62 50Q-44 64 -26 50M26 50Q44 64 62 50M-10 84Q0 78 10 84"/></g>' +
    '<g class="acordada"><ellipse class="tinta" cx="-44" cy="46" rx="14" ry="19"/><ellipse class="tinta" cx="44" cy="46" rx="14" ry="19"/><circle class="branco" cx="-39" cy="39" r="5"/><circle class="branco" cx="49" cy="39" r="5"/><path class="des rosa" d="M-24 70H24Q20 98 0 98T-24 70Z"/></g></g>';
  // desenhado apontando para +x, origem no fim do cabo
  const PLUGUE = '<path class="des metal" d="M78 -21H112V-10H78ZM78 10H112V21H78Z"/><path class="des tinta" d="M-10 -15H14V15H-10Z"/>' +
    '<path class="des roxo" d="M8 -24Q10 -34 24 -38L62 -44Q82 -46 82 -28V28Q82 46 62 44L24 38Q10 34 8 24Z"/>' +
    '<g class="olhos"><ellipse class="des branco" cx="48" cy="-18" rx="15" ry="14"/><ellipse class="des branco" cx="48" cy="18" rx="15" ry="14"/><circle class="tinta" cx="53" cy="-17" r="7"/><circle class="tinta" cx="53" cy="17" r="7"/></g>';

  function caboGigante() {
    const secao = document.querySelector('.processo');
    if (!secao) return;
    const caixa = secao.querySelector('.percurso'), svg = caixa.querySelector('.cabo-gigante'), itens = [...caixa.querySelectorAll('li')];
    let t, paths, plugue, tomada, chaves, centros, H;
    if (!TD.reduzido) secao.classList.add('vivo');
    seguir(caixa, r => {
      const W = r.width; H = r.height;
      const pequeno = innerWidth < 860, g = pequeno ? 20 : limitar(W * .032, 28, 44), esc = pequeno ? .62 : limitar(W / 1250, .74, 1.05);
      const b = itens.map(li => { const q = li.getBoundingClientRect(); return { y0: q.top - r.top, y1: q.bottom - r.top }; });
      centros = b.map(q => q.y0 + (q.y1 - q.y0) * .5);
      let d, tx, ty;
      if (pequeno) {
        const x = 24;
        tx = W * .5; ty = H - 96;
        d = 'M' + x + ' 6';
        for (let i = 0, y = 6; i < 4; i++) { const f = i < 3 ? (b[i].y1 + b[i + 1].y0) / 2 : b[3].y1 - 10, s = 1; d += 'C' + (x + 13 * s) + ' ' + (y + (f - y) * .33) + ' ' + (x - 13 * s) + ' ' + (y + (f - y) * .66) + ' ' + x + ' ' + f; y = f; }
        const y = b[3].y1 - 10;
        d += 'C' + x + ' ' + (y + 80) + ' ' + tx + ' ' + (y - 10) + ' ' + tx + ' ' + (ty - 84 * esc - 24) + 'v24';
      } else {
        const D = W * .82, E = W * .18, vao = i => (b[i].y1 + b[i + 1].y0) / 2;
        const barriga = W * .06, onda = g * .5;
        d = 'M' + D + ' -60C' + (D + barriga) + ' ' + (b[0].y0 - 10) + ' ' + D + ' ' + (centros[0] - 90) + ' ' + D + ' ' + (centros[0] + 10);
        for (let i = 0; i < 3; i++) {
          const de = i % 2 ? E : D, para = i % 2 ? D : E, y = vao(i), s = para > de ? 1 : -1;
          const sai = centros[i] + 10, R = W * .1, meio = (de + para) / 2;
          d += 'C' + de + ' ' + (sai + (y - sai) * .62) + ' ' + (de + s * R * .4) + ' ' + y + ' ' + (de + s * R) + ' ' + y;
          d += 'Q' + ((de + s * R + meio) / 2) + ' ' + (y + onda) + ' ' + meio + ' ' + y + 'T' + (para - s * R) + ' ' + y;
          const ini = i < 2 ? centros[i + 1] + 10 : b[3].y0 + 30;
          d += 'C' + (para - s * R * .4) + ' ' + y + ' ' + para + ' ' + (y + (ini - y) * .38) + ' ' + para + ' ' + ini;
        }
        d += 'v26';
        tx = E; ty = b[3].y0 + 60 + 86 * esc;
      }
      t = preparar(d);
      // chave: altura do ponto misturada ao comprimento, para as travessias horizontais não darem salto
      let maxY = -1e9;
      chaves = t.pts.map((q, i) => { maxY = Math.max(maxY, q.y); return maxY * .72 + (i / t.n) * H * .28; });
      svg.setAttribute('width', W); svg.setAttribute('height', H);
      svg.style.setProperty('--g', g);
      const lugar = 'translate(' + f1(tx) + ' ' + f1(ty) + ') scale(' + esc + ')';
      svg.innerHTML = '<path class="fio guia" d="' + t.pedacos.join('') + '"/><path class="fio fio-borda"/><path class="fio fio-cor"/><path class="fio fio-malha"/>' +
        '<g class="base-tomada" transform="' + lugar + '">' + TOMADA + '</g></g><g class="plugue"><g transform="scale(' + esc + ')">' + PLUGUE + '</g></g><g class="base-tomada" transform="' + lugar + '"><g>' + TOMADA_FRENTE + '</g>';
      paths = [...svg.querySelectorAll('.fio:not(.guia)')]; plugue = svg.querySelector('.plugue'); tomada = [...svg.querySelectorAll('.base-tomada')];
    }, p => {
      const a = ate(t, p);
      paths.forEach(q => q.setAttribute('d', a.d));
      plugue.setAttribute('transform', 'translate(' + f1(a.x) + ' ' + f1(a.y) + ') rotate(' + f1(a.ang) + ')');
      tomada.forEach(q => q.classList.toggle('ligado', p > .992));
      const i = Math.floor(p * t.n);
      itens.forEach((li, k) => li.classList.toggle('aceso', k < 3 ? chaves[i] >= chaves[t.pts.findIndex(q => q.y >= centros[k])] : p > .992));
    }, r => {
      const y = innerHeight * .66 - r.top, fim = chaves[chaves.length - 1], ini = chaves[0];
      const alvo = ini + limitar(y / (t.pts[t.n].y || 1), 0, 1) * (fim - ini);
      let lo = 0, hi = chaves.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; chaves[m] < alvo ? lo = m + 1 : hi = m; }
      return limitar(lo / t.n, 0, 1);
    });
  }

  ligarTV(); fioLateral(); caboGigante();
})();