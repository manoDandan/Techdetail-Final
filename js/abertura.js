(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const TD = window.TD || { reduzido: true, mouse: { x: 0, y: 0 } };

  /* ---- header: compacta ao rolar, sai ao descer, volta ao subir ---- */
  const header = $('.header');
  const menu = $('.mobile-menu');
  if (header) {
    let antes = scrollY;
    addEventListener('scroll', () => {
      const y = scrollY;
      if (Math.abs(y - antes) < 6) return;
      header.classList.toggle('compacto', y > 80);
      header.classList.toggle('some', y > antes && y > innerHeight * .4 && !(menu && menu.open));
      antes = y;
    }, { passive: true });

    const links = [...header.querySelectorAll('.header-nav a')];
    const vigia = new IntersectionObserver(lista => {
      lista.forEach(i => {
        const link = links.find(a => a.hash === '#' + i.target.id);
        if (i.isIntersecting) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    }, { rootMargin: '-45% 0px -54% 0px' });
    links.forEach(a => { const alvo = $(a.hash); if (alvo) vigia.observe(alvo); });
  }

  /* ---- menu do celular ---- */
  if (menu) {
    menu.addEventListener('toggle', () => { if (menu.open) header.classList.remove('some'); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menu.open) { menu.open = false; $('summary', menu).focus(); }
    });
    // link, fundo do painel ou qualquer ponto fora dele fecham
    document.addEventListener('click', e => {
      if (menu.open && !e.target.closest('.mobile-menu summary')) menu.open = false;
    });
    menu.addEventListener('focusout', e => {
      if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
    });
  }

  /* ---- palco: o mascote grande abre com a rolagem; o mouse em cima abre um pouco mais ---- */
  const palco = $('.palco');
  if (palco) {
    const grande = $('.mascote', palco);
    let sobre = false, mx = -1, my = -1;
    const abre = () => {
      const r = palco.getBoundingClientRect(), curso = r.height - innerHeight;
      const rolou = TD.reduzido || curso <= 0 ? 0 : Math.min(1, Math.max(0, -r.top / (curso * .75)));
      const quanto = (TD.reduzido ? +sobre : Math.min(1, rolou + (sobre ? .25 : 0))).toFixed(3), humor = quanto > .35 ? 'surpreso' : 'tedio';
      if (grande.dataset.explodir !== quanto) grande.dataset.explodir = quanto;
      if (grande.dataset.humor !== humor) grande.dataset.humor = humor;
    };
    palco.addEventListener('pointermove', e => {
      // rolar com o mouse parado tambem dispara pointermove: so conta se o cursor andou
      if (e.pointerType !== 'mouse' || (e.clientX === mx && e.clientY === my)) return;
      const primeira = mx < 0;
      mx = e.clientX; my = e.clientY;
      if (primeira && !e.movementX && !e.movementY) return;
      const r = grande.getBoundingClientRect(), raio = Math.min(r.width, r.height) * .46;
      sobre = Math.hypot(mx - (r.left + r.width / 2), my - (r.top + r.height / 2)) < raio;
      abre();
    });
    palco.addEventListener('pointerleave', () => { sobre = false; abre(); });
    addEventListener('scroll', abre, { passive: true });
    addEventListener('resize', abre);
    abre();
  }

  /* ---- hero ---- */
  const hero = $('.hero');
  if (!hero) return;

  /* eco do título: estoura na entrada, abre perto do cursor e com o scroll, foge do cursor */
  const h1 = $('h1', hero);
  const REPOUSO = .45;
  let eco = 2.6, dx = -1, dy = .8, quadro = 0, mexeu = false;
  addEventListener('pointermove', () => { mexeu = true; }, { passive: true, once: true });
  function pinta() {
    h1.style.setProperty('--eco', eco.toFixed(3));
    h1.style.setProperty('--dx', dx.toFixed(3));
    h1.style.setProperty('--dy', dy.toFixed(3));
  }
  function passo() {
    quadro = requestAnimationFrame(passo);
    if (TD.reduzido) { eco = REPOUSO; dx = -1; dy = .8; pinta(); cancelAnimationFrame(quadro); quadro = 0; return; }
    const r = h1.getBoundingClientRect();
    let alvo = REPOUSO, ax = -1, ay = .8;
    if (mexeu) {
      const vx = (TD.mouse.x - (r.left + r.width / 2)) / r.width;
      const vy = (TD.mouse.y - (r.top + r.height / 2)) / r.height;
      alvo += Math.max(0, 1 - Math.hypot(vx, vy)) * .9;
      ax = Math.max(-1, Math.min(1, -vx * 2));
      // sempre para baixo: para cima o eco cobriria a linha anterior
      ay = Math.max(.35, Math.min(1, .7 - vy));
    }
    alvo += Math.min(1, scrollY / innerHeight) * 1.6;
    const de = alvo - eco, ddx = ax - dx, ddy = ay - dy;
    if (Math.abs(de) + Math.abs(ddx) + Math.abs(ddy) < .002) return;
    eco += de * .07; dx += ddx * .07; dy += ddy * .07;
    pinta();
  }
  if (TD.reduzido) eco = REPOUSO;
  pinta();
  new IntersectionObserver(([i]) => {
    cancelAnimationFrame(quadro); quadro = 0;
    if (i.isIntersecting) quadro = requestAnimationFrame(passo);
  }).observe(h1);
})();