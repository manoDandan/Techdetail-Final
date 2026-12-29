(function () {
  const TD = window.TD || { reduzido: false, mouse: { x: 0, y: 0 } };
  const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

  // Roda fn(dt, agora) a cada quadro só enquanto o elemento está na tela.
  function enquantoVisivel(el, fn) {
    let id = 0, antes = 0;
    const passo = agora => {
      id = requestAnimationFrame(passo);
      const dt = Math.min(.033, (agora - antes) / 1000 || .016);
      antes = agora;
      fn(dt, agora / 1000);
    };
    new IntersectionObserver(lista => {
      const visivel = lista[lista.length - 1].isIntersecting;
      if (visivel && !id) id = requestAnimationFrame(passo);
      if (!visivel && id) { cancelAnimationFrame(id); id = 0; }
    }).observe(el);
  }

  /* ---------- Planos: pêndulo ---------- */
  const planos = document.querySelector('.planos');
  if (planos) {
    const trilho = planos.querySelector('.planos-trilho');
    const tags = [...planos.querySelectorAll('.plano')].map((el, i) => ({ el, a: 0, v: 0, quieta: false, rigidez: 26 - i * 4 }));
    let rolagem = scrollY, lado = trilho.scrollLeft;

    tags.forEach(t => {
      const atualizar = () => { t.quieta = t.el.matches(':hover') || t.el.contains(document.activeElement); };
      t.el.addEventListener('pointerenter', atualizar);
      t.el.addEventListener('focusin', atualizar);
      t.el.addEventListener('focusout', () => setTimeout(atualizar));
      t.el.addEventListener('pointerleave', e => {
        atualizar();
        if (e.pointerType === 'mouse') t.v += limitar(-e.movementX * 1.6, -26, 26); // o cursor sai levando a etiqueta
      });
    });
    // Passar pelo cano ou pelos cordões também mexe nas etiquetas próximas.
    trilho.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      for (const t of tags) {
        if (t.quieta) continue;
        const r = t.el.getBoundingClientRect();
        const perto = 1 - Math.abs(e.clientX - (r.left + r.width / 2)) / (r.width * .9);
        if (perto > 0) t.v += limitar(-e.movementX * .25 * perto, -4, 4);
      }
    }, { passive: true });

    enquantoVisivel(planos, dt => {
      const dy = scrollY - rolagem, dx = trilho.scrollLeft - lado;
      rolagem = scrollY; lado = trilho.scrollLeft;
      tags.forEach(t => {
        if (TD.reduzido) { if (t.a) { t.a = t.v = 0; t.el.style.transform = ''; } return; }
        if (!t.quieta) t.v += limitar(dy * .1, -4, 4) + limitar(dx * .5, -8, 8);
        t.v += (-t.a * (t.quieta ? 130 : t.rigidez) - t.v * (t.quieta ? 22 : 1.7)) * dt;
        t.a = limitar(t.a + t.v * dt, -2.8, 2.8);
        if (Math.abs(t.a) < .01 && Math.abs(t.v) < .05) t.a = t.v = 0;
        t.el.style.transform = t.a ? `rotate(${t.a.toFixed(3)}deg)` : '';
      });
    });
  }

  /* ---------- Dúvidas: abre e fecha com animação, criatura reage ---------- */
  const duvidas = document.querySelector('.duvidas');
  if (duvidas) {
    const criatura = duvidas.querySelector('.mascote');
    const perguntas = [...duvidas.querySelectorAll('details')];
    let espera = 0;
    const humor = h => { if (criatura) criatura.dataset.humor = h; };
    const reagir = abriu => {
      clearTimeout(espera);
      if (abriu) { humor('surpreso'); espera = setTimeout(humor, 1000, 'feliz'); }
      else if (!perguntas.some(d => d.open && !d.classList.contains('fechando'))) espera = setTimeout(humor, 350, 'desconfiado');
      else humor('feliz');
    };
    perguntas.forEach(d => {
      const topo = d.querySelector('summary');
      let anim = null, prazo = 0;
      topo.addEventListener('click', e => {
        e.preventDefault();
        const abrir = !d.open || d.classList.contains('fechando');
        const de = d.offsetHeight;
        clearTimeout(prazo);
        if (anim) anim.cancel();
        d.classList.toggle('fechando', !abrir);
        if (abrir) d.open = true;
        reagir(abrir);
        const ate = abrir ? d.offsetHeight : topo.offsetHeight + d.offsetHeight - d.clientHeight;
        const fim = () => { if (!abrir) d.open = false; d.classList.remove('fechando'); if (anim) anim.cancel(); anim = null; };
        if (TD.reduzido) return fim();
        const duration = abrir ? 480 : 300;
        anim = d.animate({ height: [de + 'px', ate + 'px'] }, { duration, fill: 'forwards', easing: 'cubic-bezier(.3,1.2,.4,1)' });
        prazo = setTimeout(fim, duration); // por tempo, e não por onfinish: fecha mesmo com a aba escondida
      });
    });
  }

  /* ---------- Closing: as letras do h2 explodem em ecos ---------- */
  const closing = document.querySelector('.closing');
  const tela = closing && closing.querySelector('.closing-palco > canvas');
  if (tela) {
    const palco = closing.querySelector('.closing-palco');
    const h2 = closing.querySelector('h2');
    const ctx = tela.getContext('2d');
    const CORES = ['#19c2ff', '#ff62c8', '#ffe512', '#7433e6', '#ff5a1f'];
    const CAMADAS = 13;
    const carimbos = new Map();
    let letras = [], L = 0, A = 0, corpo = 100, dpr = 1, nitidez = 1.4;
    let fase = 0, giro = 0, mx = 0, my = 0, abertura = 0, ultimo = scrollY;

    // Cada letra é desenhada uma vez por cor e depois só carimbada.
    function carimbo(letra, cor) {
      const chave = letra + cor;
      let c = carimbos.get(chave);
      if (!c) {
        c = document.createElement('canvas');
        c.width = c.height = 280;
        const x = c.getContext('2d');
        x.font = "200px 'Bagel Fat One'";
        x.textAlign = 'center';
        x.fillStyle = cor;
        x.fillText(letra, 140, 207);
        carimbos.set(chave, c);
      }
      return c;
    }

    function medir() {
      const base = palco.getBoundingClientRect();
      L = base.width; A = base.height;
      dpr = Math.min(devicePixelRatio || 1, nitidez);
      tela.width = Math.round(L * dpr); tela.height = Math.round(A * dpr);
      corpo = parseFloat(getComputedStyle(h2).fontSize);
      letras = [];
      const nos = document.createTreeWalker(h2, NodeFilter.SHOW_TEXT);
      const faixa = document.createRange();
      while (nos.nextNode()) {
        const no = nos.currentNode;
        for (let i = 0; i < no.length; i++) {
          if (!no.data[i].trim()) continue;
          faixa.setStart(no, i); faixa.setEnd(no, i + 1);
          const r = faixa.getBoundingClientRect();
          if (r.width) letras.push({ t: no.data[i].toLowerCase(), x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 });
        }
      }
      // Leque: da esquerda para a direita, passando por cima. A área do botão fica livre.
      letras.forEach((l, i) => {
        const n = (l.x - L / 2) / (L * .42);
        l.ang = -Math.PI / 2 + limitar(n, -1.1, 1.1) * 1.62 + Math.sin(i * 7.3) * .16;
        l.alcance = .82 + .3 * Math.abs(Math.sin(i * 3.1));
        l.torcao = Math.sin(i * 5.7) * .7;
        l.cor = i * 2;
      });
    }

    function desenhar() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, L, A);
      const raio = Math.hypot(L * .5, A * .7) * (.12 + .88 * abertura);
      const cresce = 1 + 2.6 * abertura;
      const inteiro = Math.floor(fase), resto = fase - inteiro;
      for (let k = CAMADAS - 1; k >= 0; k--) {
        const u = (k + resto) / CAMADAS;
        const dist = raio * Math.pow(u, 1.15);
        const esc = (1 + (cresce - 1) * u) * corpo / 200;
        for (const l of letras) {
          const ang = l.ang + giro * u + Math.sin(u * 3 + l.torcao * 4) * .22;
          const x = l.x + Math.cos(ang) * dist * l.alcance + mx * u * u;
          const y = l.y + Math.sin(ang) * dist * l.alcance + my * u * u;
          if (y > l.y + corpo * .5 && Math.abs(x - L / 2) < L * .3) continue;
          const folga = 100 * esc;
          if (x < -folga || x > L + folga || y < -folga) continue;
          const rot = (l.torcao + giro) * u * 1.5;
          const cor = CORES[(((k - inteiro + l.cor) % 5) + 5) % 5];
          const c = Math.cos(rot) * esc * dpr, s = Math.sin(rot) * esc * dpr;
          ctx.setTransform(c, s, -s, c, x * dpr, y * dpr);
          ctx.drawImage(carimbo(l.t, cor), -140, -140);
        }
      }
    }

    // Computador lento: baixa a resolução do desenho até o movimento ficar liso.
    let lentos = 0, anterior = 0;
    function ajustarNitidez(agora) {
      const real = agora - anterior; anterior = agora;
      if (real > .15) return;
      lentos = Math.max(0, lentos + (real > .026 ? 1 : -.5));
      if (lentos > 25 && nitidez > .6) { nitidez = Math.max(.6, Math.min(nitidez, dpr) * .75); lentos = 0; medir(); }
    }

    function quadro(dt, agora) {
      ajustarNitidez(agora);
      const r = closing.getBoundingClientRect();
      const curso = r.height - innerHeight;
      // Começa a abrir quando a seção entra e chega ao máximo no meio do trecho preso.
      const p = curso > 50 ? limitar((innerHeight * .55 - r.top) / (innerHeight * .55 + curso * .6), 0, 1) : limitar(1 - r.top / innerHeight, 0, 1);
      abertura += (p * p * (3 - 2 * p) - abertura) * Math.min(1, dt * 7);
      const dy = scrollY - ultimo; ultimo = scrollY;
      fase += dt * .55 + limitar(dy, -60, 60) * .004;
      const alvo = curso > 50 ? limitar(-r.top / curso, -.4, 1.2) : 0;
      giro += (-.45 + alvo * .9 + Math.sin(agora * .35) * .1 - giro) * Math.min(1, dt * 5);
      mx += ((TD.mouse.x - innerWidth / 2) * .32 - mx) * Math.min(1, dt * 4);
      my += ((TD.mouse.y - innerHeight / 2) * .22 - my) * Math.min(1, dt * 4);
      desenhar();
    }

    const refazer = () => {
      medir();
      if (TD.reduzido) { abertura = .92; giro = .1; fase = mx = my = 0; desenhar(); }
    };
    const fonte = document.fonts ? document.fonts.load("100px 'Bagel Fat One'", 'abç').then(() => document.fonts.ready) : Promise.resolve();
    fonte.catch(() => {}).then(() => {
      refazer();
      new ResizeObserver(refazer).observe(palco);
      enquantoVisivel(palco, (dt, agora) => { if (!TD.reduzido) quadro(dt, agora); });
    });
  }
})();
