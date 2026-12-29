// VITRINE: servicos + hardware
(function () {
  const TD = window.TD || { reduzido: false, mouse: { x: 0, y: 0 } };
  const pilha = document.querySelector('.cartazes');
  const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const suave = t => t * t * (3 - 2 * t);

  if (pilha) servicos();
  if (document.querySelector('.hardware')) hardware();

  function servicos() {
    const cartazes = [...pilha.querySelectorAll('.cartaz')];
    const papeis = cartazes.map(c => c.querySelector('.cartaz-papel'));

    // Empilha apenas se todo cartaz cabe na tela: nada pode ficar inacessivel.
    let largura = 0, altura = 0;
    function decidir() {
      largura = innerWidth; altura = innerHeight;
      pilha.classList.remove('empilha');
      if (largura >= 900 && papeis.every(p => p.offsetHeight <= altura)) pilha.classList.add('empilha');
      pintar();
    }
    addEventListener('resize', () => { if (innerWidth !== largura || (innerWidth >= 900 && innerHeight !== altura)) decidir(); });
    if (document.fonts) document.fonts.ready.then(decidir);

    // Teclado: se o link focado estiver num cartaz ja coberto, volta ate ele.
    cartazes.forEach((c, i) => c.addEventListener('focusin', e => {
      const prox = cartazes[i + 1];
      if (!prox || !pilha.classList.contains('empilha') || !e.target.matches(':focus-visible')) return;
      if (prox.getBoundingClientRect().top > e.target.getBoundingClientRect().bottom + 20) return;
      let y = pilha.getBoundingClientRect().top + scrollY;
      for (let k = 0; k <= i; k++) y += parseFloat(getComputedStyle(cartazes[k]).marginTop) + (k < i ? cartazes[k].offsetHeight : 0);
      setTimeout(() => scrollTo({ top: y + 2, behavior: 'instant' }));
    }));

    /* ---- cabos-cobra ---- */
    const arteCabos = pilha.querySelector('.arte-cabos');
    const cabecas = arteCabos.querySelectorAll('.cabeca');
    const cabos = [...arteCabos.querySelectorAll('.cabo')].map((g, i) => {
      const linhas = [...g.querySelectorAll('path')];
      const N = 34, comp = linhas[0].getTotalLength(), certo = [], bolo = [];
      const [fimX, fimY] = [[810, 610], [860, 150], [300, 90], [610, 650], [880, 390], [400, 600]][i];
      for (let k = 0; k < N; k++) {
        const t = k / (N - 1), p = linhas[0].getPointAtLength(comp * t);
        certo.push([p.x, p.y]);
        // no: uma volta de Lissajous por cabo, saindo da esquerda e terminando na cabeca
        const a = t * Math.PI * (4.1 + i * .3) + i * 1.05;
        let x = 500 + Math.sin(a) * (235 - i * 14), y = 370 + Math.sin(a * 1.37 + i * 1.9) * (215 - i * 10);
        const ini = suave(limitar(1 - t / .2)), fim = suave(limitar((t - .8) / .2));
        x += (24 - x) * ini; y += (150 + i * 92 - y) * ini;
        x += (fimX - x) * fim; y += (fimY - y) * fim;
        bolo.push([x, y]);
      }
      return { linhas, cabeca: cabecas[i], certo, bolo, giro: [-28, 18, 34, -14, 22, -36][i] };
    });
    let ordemAtual = -1;
    function arrumar(ordem) {
      if (ordem === ordemAtual) return;
      ordemAtual = ordem;
      arteCabos.classList.toggle('embolado', ordem < .8);
      cabos.forEach((c, i) => {
        const t = suave(limitar(ordem * 1.6 - i * .11));
        const pts = c.certo.map((p, k) => [c.bolo[k][0] + (p[0] - c.bolo[k][0]) * t, c.bolo[k][1] + (p[1] - c.bolo[k][1]) * t]);
        let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
        for (let k = 0; k < pts.length - 1; k++) {
          const a = pts[k - 1] || pts[k], b = pts[k], e = pts[k + 1], f = pts[k + 2] || e;
          d += `C${(b[0] + (e[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (e[1] - a[1]) / 6).toFixed(1)} ${(e[0] - (f[0] - b[0]) / 6).toFixed(1)} ${(e[1] - (f[1] - b[1]) / 6).toFixed(1)} ${e[0].toFixed(1)} ${e[1].toFixed(1)}`;
        }
        c.linhas.forEach(l => l.setAttribute('d', d));
        const u = pts[pts.length - 1];
        c.cabeca.setAttribute('transform', `translate(${u[0].toFixed(1)} ${(u[1] - 14 * t).toFixed(1)}) rotate(${(c.giro * (1 - t)).toFixed(1)}) scale(${(1.22 - .22 * t).toFixed(3)})`);
      });
    }

    /* ---- rolagem: cartaz endireita ao fixar, cabos se arrumam ---- */
    let pedido = 0;
    function pintar() {
      pedido = 0;
      const vh = innerHeight, tops = cartazes.map(c => c.getBoundingClientRect().top);
      const empilhado = pilha.classList.contains('empilha');
      papeis.forEach((p, i) => p.style.setProperty('--torto', (TD.reduzido || !empilhado ? 0 : limitar(tops[i] / vh)).toFixed(3)));
      if (TD.reduzido) return arrumar(1);
      if (empilhado) {
        // o cartaz 2 fica livre por 80vh antes de ser coberto
        arrumar(limitar(1 - (tops[2] - vh * 1.12) / (vh * .8)));
      } else {
        const r = arteCabos.getBoundingClientRect();
        arrumar(limitar((vh * .8 - (r.top + r.height / 2)) / (vh * .42)));
      }
    }
    addEventListener('scroll', () => { if (!pedido) pedido = requestAnimationFrame(pintar); }, { passive: true });

    /* ---- montagem ---- */
    const arteMontagem = pilha.querySelector('.arte-montagem');
    if (!TD.reduzido) {
      arteMontagem.classList.add('espera');
      const olheiro = new IntersectionObserver(l => {
        if (!l.some(i => i.isIntersecting)) return;
        arteMontagem.classList.replace('espera', 'monta'); olheiro.disconnect();
      }, { threshold: .45 });
      olheiro.observe(arteMontagem);
    }

    /* ---- ventoinha, poeira e olhares (um rAF, so com arte na tela) ---- */
    const arteLimpeza = pilha.querySelector('.arte-limpeza'), helice = arteLimpeza.querySelector('.helice');
    const visiveis = new Set();
    const pupilas = [...pilha.querySelectorAll('.pupila')].map(el => ({ el, arte: el.closest('.arte'), m: +el.dataset.m, x: 0, y: 0 }));
    let giro = 0, vel = 2.2, rapido = false, ultimo = 0, laco = 0;
    function ritmo(v) {
      rapido = v;
      arteLimpeza.getAnimations({ subtree: true }).forEach(a => { if (a.animationName === 'v-sopro') a.updatePlaybackRate(v ? 2 : 1); });
    }
    cartazes[0].addEventListener('pointerenter', () => ritmo(true));
    cartazes[0].addEventListener('pointerleave', () => ritmo(false));

    function quadro(agora) {
      const dt = Math.min(50, Math.max(0, agora - ultimo)); ultimo = agora;
      if (visiveis.has(arteLimpeza)) {
        vel += ((rapido ? 15 : 3.4) - vel) * dt * .002;
        giro = (giro + vel * dt * .06) % 360;
        helice.setAttribute('transform', `rotate(${giro.toFixed(1)})`);
      }
      const alvos = pupilas.filter(p => visiveis.has(p.arte)).map(p => [p, p.el.parentNode.getBoundingClientRect()]);
      for (const [p, r] of alvos) {
        const dx = TD.mouse.x - (r.left + r.width / 2), dy = TD.mouse.y - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1, f = p.m * Math.min(1, d / 160);
        p.x += (dx / d * f - p.x) * .14; p.y += (dy / d * f - p.y) * .14;
        p.el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
      }
      laco = visiveis.size ? requestAnimationFrame(quadro) : 0;
    }
    const vista = new IntersectionObserver(l => {
      l.forEach(i => {
        i.isIntersecting ? visiveis.add(i.target) : visiveis.delete(i.target);
        i.target.classList.toggle('vivo', i.isIntersecting && !TD.reduzido);
      });
      if (!TD.reduzido && visiveis.size && !laco) { ultimo = performance.now(); laco = requestAnimationFrame(quadro); }
    });
    pilha.querySelectorAll('.arte').forEach(a => vista.observe(a));

    decidir();
  }

  function hardware() {
    // a foto original aparece a partir do ponto em que o cursor entrou
    const lambes = document.querySelectorAll('.lambe');
    lambes.forEach(l => {
      const papel = l.querySelector('.lambe-papel');
      const marcar = e => {
        const r = papel.getBoundingClientRect();
        papel.style.setProperty('--mx', limitar((e.clientX - r.left) / r.width) * 100 + '%');
        papel.style.setProperty('--my', limitar((e.clientY - r.top) / r.height) * 100 + '%');
      };
      l.addEventListener('pointerenter', marcar);
      l.addEventListener('pointerleave', marcar);
    });
    if (matchMedia('(hover: none)').matches || innerWidth < 900) {
      const centro = new IntersectionObserver(ls => ls.forEach(i => i.target.closest('.lambe').classList.toggle('centro', i.isIntersecting)), { rootMargin: '-46% 0px -46% 0px' });
      lambes.forEach(l => centro.observe(l.querySelector('.lambe-papel')));
    }

    // figurinha descola: a forma e cortada numa diagonal e o verso e o espelho dela
    document.querySelectorAll('.figurinha').forEach((f, i) => {
      const svg = f.querySelector('.figurinha-forma'), d = svg.querySelector('path').getAttribute('d');
      const c0 = +f.dataset.toque + 14;
      svg.innerHTML = `<defs><clipPath id="v-fica${i}"><path/></clipPath><clipPath id="v-sai${i}"><path/></clipPath></defs>
        <g clip-path="url(#v-fica${i})"><path d="${d}"/></g>
        <g class="verso"><g clip-path="url(#v-sai${i})"><path d="${d}"/></g></g>`;
      const fica = svg.querySelector(`#v-fica${i} path`), sai = svg.querySelector(`#v-sai${i} path`), verso = svg.querySelector('.verso');
      let t = 0, v = 0, alvo = 0, id = 0;
      function desenhar() {
        const c = c0 - t * 84;
        fica.setAttribute('d', `M-40-40H${c + 40}L-40 ${c + 40}Z`);
        sai.setAttribute('d', `M${c + 40}-40H700V700H-40V${c + 40}Z`);
        verso.setAttribute('transform', `matrix(0 -1 -1 0 ${c} ${c})`);
        verso.style.display = t < .01 ? 'none' : '';
      }
      function mover() {
        v = (v + (alvo - t) * .09) * .78; t = Math.max(0, t + v);
        if (TD.reduzido || (Math.abs(v) < .0008 && Math.abs(alvo - t) < .001)) { t = alvo; v = 0; id = 0; } else id = requestAnimationFrame(mover);
        desenhar();
      }
      const ir = n => { alvo = n; if (!id) id = requestAnimationFrame(mover); };
      f.addEventListener('pointerenter', () => ir(1));
      f.addEventListener('pointerleave', () => ir(0));
      desenhar();
    });
  }
})();
