(function () {
  const consulta = matchMedia('(prefers-reduced-motion: reduce)');
  const TD = window.TD = {
    reduzido: consulta.matches,
    mouse: { x: innerWidth / 2, y: innerHeight / 2 }
  };
  consulta.addEventListener('change', e => { TD.reduzido = e.matches; });
  document.documentElement.classList.add('js');

  addEventListener('pointermove', e => { TD.mouse.x = e.clientX; TD.mouse.y = e.clientY; }, { passive: true });

  // data-rolar: --p vai de 0 (entrando por baixo) a 1 (saindo por cima)
  const ativos = new Set();
  let pedido = 0;
  function medir() {
    pedido = 0;
    const alturas = [...ativos].map(el => [el, el.getBoundingClientRect()]);
    for (const [el, r] of alturas) {
      const p = TD.reduzido ? .5 : (innerHeight - r.top) / (innerHeight + r.height);
      el.style.setProperty('--p', Math.min(1, Math.max(0, p)).toFixed(4));
    }
  }
  const agendar = () => { if (!pedido) pedido = requestAnimationFrame(medir); };
  const observaRolar = new IntersectionObserver(lista => {
    lista.forEach(i => i.isIntersecting ? ativos.add(i.target) : ativos.delete(i.target));
    agendar();
  }, { rootMargin: '10%' });
  document.querySelectorAll('[data-rolar]').forEach(el => observaRolar.observe(el));
  addEventListener('scroll', agendar, { passive: true });
  addEventListener('resize', agendar);

  // data-ver: classe "visto" uma vez
  const observaVer = new IntersectionObserver(lista => {
    lista.forEach(i => { if (i.isIntersecting) { i.target.classList.add('visto'); observaVer.unobserve(i.target); } });
  }, { threshold: .25 });
  document.querySelectorAll('[data-ver]').forEach(el => observaVer.observe(el));
})();
