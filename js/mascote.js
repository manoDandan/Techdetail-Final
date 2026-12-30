/* Mascote TechDetail: gabinete de PC em 3D com olhos.
   Um renderer WebGL para todas as criaturas; cada <div data-mascote> recebe uma copia em canvas 2D. */
(function () {
  const TD = window.TD = window.TD || { reduzido: false, mouse: { x: innerWidth / 2, y: innerHeight / 2 } };
  const VARIANTES = ['transparente', 'preto', 'cromo', 'dourado', 'roxo'];
  const OLHOS = {
    lima: ['#8dff57', '#0d4a22'],
    roxo: ['#8b45ff', '#ffe512'],
    laranja: ['#ff8a3d', '#fff06a'],
    ciano: ['#19c2ff', '#0a2470'],
    rosa: ['#ff62c8', '#5c0b4a']
  };
  // rx, ry: tamanho do olho | th, ts: palpebra de cima (altura, inclinacao; + = fecha perto do nariz)
  // lh, lc: palpebra de baixo (altura, curvatura) | px, py: pupila | as: assimetria entre os olhos
  const HUMORES = {
    tedio:       { rx: .33,  ry: .42, th: .17, ts: -.10, lh: -.60, lc: 0,   px: .15,  py: .21, as: 0,   cy: .13 },
    desconfiado: { rx: .33,  ry: .40, th: .15, ts: .26,  lh: -.30, lc: 0,   px: .14,  py: .19, as: .05, cy: .03 },
    feliz:       { rx: .34,  ry: .40, th: .60, ts: 0,    lh: .13,  lc: 2.3, px: .001, py: .001, as: 0,  cy: -.08 },
    normal:      { rx: .34,  ry: .42, th: .60, ts: 0,    lh: -.60, lc: 0,   px: .12,  py: .15, as: 0,   cy: .03 },
    surpreso:    { rx: .36,  ry: .47, th: .70, ts: 0,    lh: -.70, lc: 0,   px: .14,  py: .19, as: 0,   cy: .02 },
    bravo:       { rx: .35,  ry: .45, th: .08, ts: .80,  lh: -.60, lc: 0,   px: .13,  py: .40, as: 0,   cy: .1 }
  };
  const CHAVES = ['rx', 'ry', 'th', 'ts', 'lh', 'lc', 'px', 'py', 'as', 'cy'];
  const GIRO_PADRAO = [.1, -.5, .05];
  const SOBRA = .16;               // o canvas passa da div para nada ser cortado
  const semMouse = matchMedia('(hover: none)');
  const lista = new Set();
  const porEl = new Map();
  let motor = null, falhou = false, pedido = 0, anterior = 0, tocou = false, qualidade = 1, tetoQ = 1, folgas = 0, subiu = false, rodizio = 0, calmaAte = 0, lentos = 0, quadros = 0;

  const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
  addEventListener('pointermove', () => { tocou = true; }, { once: true, passive: true });

  /* ---------- instancias ---------- */
  function lerAtributos(c) {
    const d = c.el.dataset;
    c.variante = VARIANTES.includes(d.mascote) ? d.mascote : 'transparente';
    const humor = HUMORES[d.humor] ? d.humor : 'tedio';
    if (c.humor && c.humor !== humor) c.pulo = 5;
    c.humor = humor;
    c.cor = OLHOS[d.olhos] ? d.olhos : 'lima';
    const g = (d.giro || '').split(',').map(Number);
    c.giroAlvo = g.length === 3 && g.every(Number.isFinite) ? g : GIRO_PADRAO;
    c.expAlvo = limitar(parseFloat(d.explodir) || 0, 0, 1);
    c.sujo = true;
  }

  function criar(el) {
    if (porEl.has(el)) return;
    const c = { el, t: Math.random() * 50, pisca: 1 + Math.random() * 3, piscando: 0, fecha: 0, olhar: [0, 0], olharAlvo: [0, 0],
      troca: 0, salto: 0, pulo: 0, giroFan: Math.random() * 6, svg: null, canvas: null, pronto: false };
    lerAtributos(c);
    c.h = { ...HUMORES[c.humor] };
    c.giro = c.giroAlvo.slice();
    c.exp = c.expAlvo;
    lista.add(c); porEl.set(el, c);
    if (falhou) usarSvg(c); else if (motor) motor.preparar(c);
    acordar();
  }
  function remover(el) { const c = porEl.get(el); if (c) { lista.delete(c); porEl.delete(el); } }

  function varrer(no, acao) {
    if (no.nodeType !== 1) return;
    if (no.matches('[data-mascote]')) acao(no);
    no.querySelectorAll('[data-mascote]').forEach(acao);
  }

  /* ---------- animacao (comum ao 3D e ao SVG) ---------- */
  function animar(c, dt, r) {
    const parado = TD.reduzido;
    const suave = v => parado ? 1 : 1 - Math.exp(-dt * v);
    const alvo = HUMORES[c.humor], k = suave(10), kg = suave(6);
    for (const n of CHAVES) c.h[n] += (alvo[n] - c.h[n]) * k;
    for (let i = 0; i < 3; i++) c.giro[i] += (c.giroAlvo[i] - c.giro[i]) * kg;
    c.exp += (c.expAlvo - c.exp) * suave(7);
    if (parado) { c.olhar[0] = c.olhar[1] = c.fecha = c.salto = c.pulo = 0; return; }

    c.t += dt;
    c.giroFan += dt * (c.humor === 'bravo' ? 11 : c.humor === 'surpreso' ? 8 : 4);
    if (semMouse.matches || !tocou) {
      c.troca -= dt;
      if (c.troca < 0) {
        c.troca = 1 + Math.random() * 2.4;
        const a = Math.random() * 6.283, f = Math.random() < .25 ? 0 : .5 + Math.random() * .5;
        c.olharAlvo = [Math.cos(a) * f, Math.sin(a) * f * .7];
      }
    } else {
      const dx = TD.mouse.x - (r.left + r.width / 2), dy = r.top + r.height * .43 - TD.mouse.y;
      const d = Math.hypot(dx, dy), m = d / (d + Math.min(innerWidth, innerHeight) * .28);
      c.olharAlvo = d ? [dx / d * m, dy / d * m] : [0, 0];
    }
    const ko = suave(11);
    c.olhar[0] += (c.olharAlvo[0] - c.olhar[0]) * ko;
    c.olhar[1] += (c.olharAlvo[1] - c.olhar[1]) * ko;

    c.pisca -= dt;
    if (c.pisca < 0) { c.piscando = .2; c.pisca = Math.random() < .18 ? .28 : 2 + Math.random() * 4; }
    c.piscando = Math.max(0, c.piscando - dt);
    c.fecha = Math.sin(c.piscando / .2 * Math.PI);

    // pulinho de mola quando o humor muda
    const passo = Math.min(dt, .033);
    c.pulo += (-c.salto * 190 - c.pulo * 11) * passo;
    c.salto += c.pulo * passo;
  }

  // Altura e meia-altura da pupila: fica no meio da parte aberta do olho e nunca passa dela.
  function pupila(h, i, olharY) {
    const topo = Math.min(h.ry, h.th + i * h.as), base = Math.max(-h.ry, h.lh);
    const semi = Math.max(.05, (topo - base) / 2), py = Math.min(h.py, semi * .78);
    return [(topo + base) / 2 + olharY * Math.max(0, semi - py) * .8, py];
  }

  function areaNaTela(r) {
    return Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
  }
  function visivel(c, r) {
    if (r.width < 2 || r.height < 2 || r.bottom < -r.height * .2 || r.top > innerHeight + r.height * .2 ||
        r.right < -r.width * .2 || r.left > innerWidth + r.width * .2) return false;
    return !c.el.checkVisibility || c.el.checkVisibility({ visibilityProperty: true });
  }

  function quadro(agora) {
    pedido = 0;
    const bruto = (agora - anterior) / 1000, dt = limitar(bruto, 0, .05);
    anterior = agora;
    if (!TD.reduzido) medirRitmo(bruto);
    let ativo = !TD.reduzido;
    const retangulos = [...lista].map(c => [c, c.el.getBoundingClientRect()]);
    const vez = [];
    for (const [c, r] of retangulos) {
      if (!c.el.isConnected || (!c.svg && !c.modelo)) continue;
      if (TD.reduzido ? !c.sujo : !visivel(c, r)) continue;
      animar(c, dt, r);
      if (c.svg) pintarSvg(c); else if (TD.reduzido) motor.desenhar(c, r); else vez.push([c, r, areaNaTela(r)]);
      c.sujo = false;
    }
    // O 3D pesa: por quadro, desenha a maior criatura da tela e reveza as outras.
    vez.sort((p, q) => q[2] - p[2]);
    vez.forEach(([c, r, area], i) => {
      if (i && (area <= 0 && c.espera < 12 || i !== 1 + rodizio % (vez.length - 1))) { c.espera = (c.espera || 0) + 1; return; }
      c.espera = 0; motor.desenhar(c, r);
    });
    rodizio++;
    if (ativo && lista.size) acordar();
  }
  function acordar() { if (!pedido && (motor || falhou)) pedido = requestAnimationFrame(quadro); }

  // Ajusta a resolucao ao ritmo da maquina: desce se ela engasga e volta a subir quando sobra folga.
  // Engasgos do carregamento nao contam; se subir e engasgar de novo, fica no nivel que aguentou.
  function medirRitmo(s) {
    if (s <= 0 || s > .25 || performance.now() < calmaAte) return;
    quadros++; if (s > .0235) lentos++;
    if (quadros < 90) return;
    if (lentos > 50 && qualidade > .65) { qualidade -= .15; if (subiu) tetoQ = qualidade; subiu = false; folgas = 0; }
    else if (lentos < 6 && qualidade < tetoQ) { if (++folgas >= 3) { qualidade = Math.min(tetoQ, qualidade + .15); subiu = true; folgas = 0; } }
    else folgas = 0;
    quadros = lentos = 0;
  }

  /* ---------- alternativa em SVG ---------- */
  let idSvg = 0;
  const CORES_SVG = {
    transparente: ['#e4eaf4', '#aab6cc', '#ffd21a'], preto: ['#24222c', '#0c0b10', '#3a3745'],
    cromo: ['#eef1f5', '#7f8794', '#c3cad4'], dourado: ['#f3d98d', '#8a6420', '#d6ac4c'], roxo: ['#ffffff', '#c9d0dc', '#f4f6fa']
  };
  function usarSvg(c) {
    if (c.svg) return;
    const [a, b, m] = CORES_SVG[c.variante], id = 'masc' + (++idSvg);
    c.svg = document.createElement('div');
    c.svg.className = 'mascote-svg';
    c.svg.innerHTML = `<svg viewBox="0 0 240 300" aria-hidden="true" focusable="false">
<defs><linearGradient id="${id}g" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
<clipPath id="${id}e"><path/></clipPath><clipPath id="${id}d"><path/></clipPath></defs>
<path d="M196 226c40 6 34-46 20-74" fill="none" stroke="#ff62c8" stroke-width="9" stroke-linecap="round"/><rect x="204" y="136" width="20" height="24" rx="5" fill="#14111c"/>
<circle cx="120" cy="24" r="15" fill="none" stroke="#9aa3b2" stroke-width="7"/>
<rect x="46" y="262" width="38" height="26" rx="12" fill="#14111c"/><rect x="156" y="262" width="38" height="26" rx="12" fill="#14111c"/>
<rect x="24" y="36" width="192" height="238" rx="50" fill="url(#${id}g)" stroke="#14111c" stroke-width="5"/>
<rect x="38" y="50" width="164" height="210" rx="38" fill="${m}" opacity=".75"/>
<path d="M44 92q2-34 38-38" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".85"/>
<circle cx="120" cy="136" r="76" fill="#d9dee6" stroke="#14111c" stroke-width="4"/><circle cx="120" cy="136" r="68" fill="#0c0b12"/>
<g class="olhos"><g clip-path="url(#${id}e)"><ellipse/><ellipse/></g><g clip-path="url(#${id}d)"><ellipse/><ellipse/></g></g>
<path d="M72 104q14-24 38-28" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".28"/>
<path d="M88 232h64M96 244h48" stroke="#14111c" stroke-width="6" stroke-linecap="round"/></svg>`;
    c.clips = [...c.svg.querySelectorAll('clipPath path')];
    c.elipses = [...c.svg.querySelectorAll('ellipse')];
    c.varianteSvg = c.variante;
    c.el.append(c.svg);
    c.sujo = true;
    pintarSvg(c);
  }
  function pintarSvg(c) {
    const h = c.h, R = 68, [cor, pup] = OLHOS[c.cor], ab = 1 - .86 * c.fecha, L = .5;
    const por = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); };
    [-1, 1].forEach((s, i) => {
      const x = 120 + (s * .375 + c.olhar[0] * .15) * R, y = 136 - (h.cy + c.olhar[1] * .15) * R;
      const [py, pry] = pupila(h, i, c.olhar[1]);
      const topo = v => y - (h.th + i * h.as + h.ts * v * s) * R * ab, base = v => y - (h.lh - h.lc * v * v) * R * ab;
      let d = `M${x - L * R} ${topo(-L)}L${x + L * R} ${topo(L)}`;
      for (let v = L; v >= -L - .01; v -= .1) d += `L${x + v * R} ${base(v)}`;
      c.clips[i].setAttribute('d', d + 'Z');
      por(c.elipses[i * 2], { cx: x, cy: y, rx: h.rx * R, ry: h.ry * R * ab, fill: cor });
      por(c.elipses[i * 2 + 1], { cx: x + c.olhar[0] * .12 * R, cy: y - py * R * ab, rx: h.px * R, ry: pry * R * ab, fill: pup });
    });
  }
  function desistir(erro) {
    falhou = true;
    console.info('Mascote: usando a versao SVG.', erro.message || erro);
    lista.forEach(usarSvg);
    acordar();
  }

  /* ---------- 3D ---------- */
  function montarMotor(T, RoundedBoxGeometry, juntarGeos) {
    const fonte = document.createElement('canvas');
    const renderer = new T.WebGLRenderer({ canvas: fonte, alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.toneMapping = T.NeutralToneMapping;
    renderer.setPixelRatio(1);
    renderer.setScissorTest(true);
    let bufL = 0, bufA = 0;

    /* estudio: fundo em degrade e softboxes alongados */
    function estudio(chao, meio, teto) {
      const cena = new T.Scene();
      cena.add(new T.Mesh(new T.SphereGeometry(20, 48, 32), new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: { a: { value: chao }, b: { value: meio }, c: { value: teto } },
        vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `varying vec3 v; uniform float a, b, c; void main(){
          float y = normalize(v).y;
          float l = y < 0. ? mix(b, a, smoothstep(0., .38, -y)) : mix(b, c, smoothstep(0., .8, y));
          l += .28 * smoothstep(-.72, -1., y);
          gl_FragColor = vec4(vec3(l) * vec3(1., 1., 1.03), 1.); }`
      })));
      const caixa = (l, a, x, y, z, f) => {
        const m = new T.Mesh(new T.PlaneGeometry(l, a), new T.MeshBasicMaterial({ color: new T.Color(f, f, f), side: T.DoubleSide }));
        m.position.set(x, y, z); m.lookAt(0, 0, 0); cena.add(m);
      };
      caixa(11, 6, 0, 13, 3, 7);        // teto
      caixa(2.4, 15, -12, 3, 6, 9);     // faixa esquerda
      caixa(1.1, 13, 12, 2, 7, 10);     // faixa direita fina
      caixa(3, 12, 13, 1, -6, 5);       // contraluz direita
      caixa(2, 12, -11, 1, -8, 6);      // contraluz esquerda
      caixa(6, 2.4, -4, 8, 13, 5);      // frontal alta
      caixa(9, .7, 2, -6, 12, 1.6);     // fio de luz baixo
      caixa(3.2, 14, 6.5, 0, 14, .03);  // bandeira preta: contraste no cromado
      return cena;
    }
    const pmrem = new T.PMREMGenerator(renderer);
    const ambiente = pmrem.fromScene(estudio(.035, .62, .95), .012, .1, 60).texture;
    const ambienteMetal = pmrem.fromScene(estudio(.008, .3, .8), 0, .1, 60).texture;
    pmrem.dispose();

    /* materiais */
    const std = o => new T.MeshStandardMaterial(o);
    const metal = (color, roughness) => std({ color, metalness: 1, roughness, envMap: ambienteMetal });
    const fis = o => new T.MeshPhysicalMaterial(o);

    // vidro falso: brilho somado por cima, borda escurecida por fresnel
    function materialVidro() {
      const m = std({ color: 0x000000, roughness: .03, transparent: true, depthWrite: false, side: T.DoubleSide, envMap: ambiente, envMapIntensity: 1.15 });
      m.onBeforeCompile = s => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float plano; varying float vPlano;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlano = plano;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPlano;').replace('#include <opaque_fragment>', `
          float nv = abs(dot(normalize(normal), normalize(vViewPosition)));
          float borda = 1. - nv;
          outgoingLight *= mix(.8 + 3. * smoothstep(.1, .38, max(outgoingLight.r, outgoingLight.b)), .42, vPlano); // reflexo seco so nas curvas
          vec3 raio = inverseTransformDirection(refract(-normalize(vViewPosition), normalize(normal), .66), viewMatrix);
          vec3 luz = min(textureCubeUV(envMap, raio, .12).rgb, vec3(1.6)); // o estudio dobrado dentro do plastico grosso
          float a = clamp(.015 + pow(borda, 1.7) * .62, 0., .8);
          float l = clamp(max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), 0., 1.);
          vec3 tinta = mix(vec3(.62, .70, .86), luz * luz * vec3(.60, .69, .86) * (1.1 - .6 * borda), smoothstep(.1, .5, borda));
          float A = 1. - (1. - a) * (1. - l);
          gl_FragColor = vec4((tinta * a * (1. - l) + min(outgoingLight, vec3(1.))) / max(A, .001), A);`);
      };
      return m;
    }

    /* medidas do gabinete (metades) */
    const W = 1.1, H = 1.3, D = .86, RAIO = .54, BISEL = .25, DOMO = .07;
    const R_TELA = .73, Y_TELA = .21, Z_FACE = D - .035;
    const abaular = (x, y) => .055 * (x / W) ** 2 + .085 * (y / H) ** 2; // quanto a face recua longe do centro
    const face = (x, y) => D - DOMO * .2 - abaular(x, y);

    const v4 = () => ({ value: [new T.Vector4(), new T.Vector4()] });
    const uOlhos = { uO: v4(), uP: v4(), uU: v4(), uR: { value: 0 }, uCor: { value: new T.Color() }, uPup: { value: new T.Color() } };
    const matTela = fis({ color: 0x07070b, roughness: .28, clearcoat: 1, clearcoatRoughness: .03 });
    matTela.onBeforeCompile = s => {
      Object.assign(s.uniforms, uOlhos);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTela;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvTela = position.xy / ${R_TELA.toFixed(3)};`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vTela; uniform vec4 uO[2]; uniform vec4 uP[2]; uniform vec4 uU[2]; uniform float uR; uniform vec3 uCor; uniform vec3 uPup;
        float elipse(vec2 p, vec2 r){ float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / max(b, .0001); }
        float smax(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25; }
        vec4 olho(vec4 o, vec4 l, vec4 u){
          vec2 p = vTela - o.xy; float c = cos(uR), s = sin(uR); p = mat2(c, -s, s, c) * p;
          float d = elipse(p, o.zw), k = clamp(o.w * .3, .008, .1);
          d = smax(d, p.y - (l.x + l.y * p.x), k);
          d = smax(d, (l.z - l.w * p.x * p.x) - p.y, k);
          float e = clamp(fwidth(d), .0005, .06);
          float dp = elipse(p - u.xy, u.zw), ep = clamp(fwidth(dp), .0005, .06);
          return vec4(mix(uCor, uPup, 1. - smoothstep(-ep, ep, dp)), 1. - smoothstep(-e, e, d)); }`)
        .replace('#include <opaque_fragment>', `
          for (int i = 0; i < 2; i++) { vec4 k = olho(uO[i], uP[i], uU[i]); outgoingLight = mix(outgoingLight, k.rgb + outgoingLight * .06, k.a); }
          #include <opaque_fragment>`);
    };

    function trama(a, b) { // malha do cabo sleeved
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'); x.fillStyle = a; x.fillRect(0, 0, 64, 64); x.fillStyle = b;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { x.beginPath(); x.ellipse(i * 16 + 8, j * 16 + 8, 11, 6, .7, 0, 7); x.fill(); }
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
      return t;
    }

    function texturaPlaca() {
      const L = 1024, A = 1344, c = document.createElement('canvas'); c.width = L; c.height = A;
      const x = c.getContext('2d');
      let semente = 7; const ale = () => (semente = semente * 16807 % 2147483647) / 2147483647;
      x.fillStyle = '#ffcf0d'; x.fillRect(0, 0, L, A);
      x.lineCap = x.lineJoin = 'round';
      const trilhas = (cor, larg, n) => { // feixes paralelos com dobra a 45 graus
        x.strokeStyle = cor; x.lineWidth = larg;
        for (let i = 0; i < n; i++) {
          const px = Math.round(ale() * 32) * 32, py = Math.round(ale() * 42) * 32, fios = 3 + Math.floor(ale() * 5);
          const v = ale() < .5, s = ale() < .5 ? 1 : -1, a = 90 + ale() * 240, b = 40 + ale() * 90, e = 80 + ale() * 200;
          for (let f = 0; f < fios; f++) {
            const o = f * larg * 2.6, q = a - o * s * .4, pts = [[0, o], [q, o], [q + b, o + b * s], [q + b + e, o + b * s]];
            x.beginPath(); pts.forEach(([m, n]) => v ? x.lineTo(px + n, py + m) : x.lineTo(px + m, py + n)); x.stroke();
          }
        }
      };
      trilhas('#eaa800', 7, 60); trilhas('#fff0a0', 4, 26);
      const ponto = (px, py, r, cor) => { x.fillStyle = cor; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); };
      for (let i = 0; i < 240; i++) { const px = ale() * L, py = ale() * A; ponto(px, py, 8, '#c98500'); ponto(px, py, 4, '#fff7cf'); }
      x.strokeStyle = '#fffbe6'; x.lineWidth = 6; x.strokeRect(24, 24, L - 48, A - 48);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
      return t;
    }

    const MAT = {
      vidro: materialVidro(),
      preto: fis({ color: 0x0c0c10, roughness: .46, clearcoat: .22, clearcoatRoughness: .38 }),
      cromo: metal(0xf4f6fa, .045), dourado: metal(0xf7ca78, .085),
      roxo: fis({ color: 0xffffff, roughness: .08 }), // branco brilhante; com clearcoat, a silhueta sai pontilhada de escuro
      grafite: std({ color: 0x17171d, roughness: .42 }), borracha: std({ color: 0x0b0b0e, roughness: .75 }),
      fundoFan: std({ color: 0x050507, roughness: .6 }),
      ouro: metal(0xffc64a, .2), aco: metal(0xd9dee6, .16),
      placa: std({ map: texturaPlaca(), roughness: .38 }),
      chip: std({ color: 0x15151b, roughness: .3 }), branco: std({ color: 0xf1f2f6, roughness: .3 }),
      ciano: std({ color: '#12b6f7', roughness: .28 }), rosa: std({ color: '#ff4fbf', roughness: .28 }),
      lima: std({ color: '#7df043', roughness: .3 }), laranja: std({ color: '#ff5a1f', roughness: .3 }),
      violeta: std({ color: '#7433e6', roughness: .28 }),
      tela: matTela,
      malhaRosa: std({ map: trama('#ff4fbf', '#ffb3e6'), roughness: .6 }), malhaPreta: std({ map: trama('#15151b', '#55535f'), roughness: .6 })
    };
    const pas = {}; // pas de ventoinha: mesmo material, dos dois lados
    for (const n of ['ciano', 'rosa', 'lima', 'grafite', 'laranja', 'dourado', 'aco']) { pas[n] = MAT[n].clone(); pas[n].side = T.DoubleSide; }

    /* geometrias */
    function contorno(ins, esc) {
      const w = W - ins, h = H - ins, r = Math.max(.02, RAIO - ins), pts = [];
      const prox = [[r - w, h], [-w, r - h], [w - r, -h], [w, h - r]];
      [[w - r, h - r], [r - w, h - r], [r - w, r - h], [w - r, r - h]].forEach(([cx, cy], q) => {
        for (let i = 0; i <= 16; i++) { const a = (q + i / 16) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
        const f = pts[pts.length - 1];
        for (let i = 1; i < 6; i++) pts.push([f[0] + (prox[q][0] - f[0]) * i / 6, f[1] + (prox[q][1] - f[1]) * i / 6]);
      });
      return pts.map(p => [p[0] * esc, p[1] * esc]);
    }
    // meia casca grossa: face abaulada, bisel gordo, labio na emenda e parede interna
    function casca(parede) {
      const aneis = [], N = 9, B = 14, b2 = BISEL - .05, zi = D - parede, q = Math.PI / 2;
      for (let i = 0; i <= N; i++) { const k = .02 + .98 * i / N; aneis.push([BISEL, k, D - DOMO * .2]); }
      for (let i = 1; i <= B; i++) { const a = i / B * q; aneis.push([BISEL * (1 - Math.sin(a)), 1, D - DOMO * .2 - BISEL * (1 - Math.cos(a))]); }
      for (let i = 1; i <= 3; i++) aneis.push([0, 1, (D - DOMO * .2 - BISEL) * (1 - i / 3) + .055 * i / 3]);
      for (let i = 1; i <= 5; i++) { const a = i / 5 * q; aneis.push([.04 * (1 - Math.cos(a)), 1, .055 - .04 * Math.sin(a)]); }
      aneis.push([parede, 1, .015], [parede, 1, .03], [parede, 1, zi - DOMO - b2]);
      for (let i = 1; i <= B; i++) { const a = (1 - i / B) * q; aneis.push([parede + b2 * (1 - Math.sin(a)), 1, zi - DOMO - b2 * (1 - Math.cos(a))]); }
      for (let i = N - 1; i >= 0; i--) { const k = .02 + .98 * i / N; aneis.push([parede + b2, k, zi - DOMO]); }
      const pos = [], ind = [], plano = []; let n = 0;
      aneis.forEach(([ins, esc, z], a) => {
        const p = contorno(ins, esc), daFace = a <= N || a >= aneis.length - N, reto = daFace || ins === 0 || ins === parede; n = p.length;
        p.forEach((v, i) => {
          pos.push(v[0], v[1], z - abaular(v[0], v[1]) * z / D);
          const c = i % (n / 4); // 0 a 16 = canto, o resto = lado reto
          plano.push(!reto ? 0 : daFace || c > 16 ? 1 : 1 - Math.sin(c / 16 * Math.PI));
        });
      });
      for (let a = 0; a < aneis.length - 1; a++) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, p = a * n + i, s = a * n + j; ind.push(p, p + n, s, s, p + n, s + n);
      }
      const ult = (aneis.length - 1) * n;
      for (let i = 1; i < n - 1; i++) ind.push(0, i, i + 1, ult, ult + i + 1, ult + i);
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('plano', new T.Float32BufferAttribute(plano, 1));
      g.setIndex(ind); g.computeVertexNormals();
      return g;
    }
    const mover = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) =>
      g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z));
    const juntar = gs => juntarGeos(gs.map(g => {
      const n = g.index ? g.toNonIndexed() : g;
      if (!n.attributes.uv) n.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
      return n;
    }));
    const caixa = (l, a, p, r = .03, seg = 3) => new RoundedBoxGeometry(l, a, p, seg, Math.min(r, l / 2.01, a / 2.01, p / 2.01));
    const torno = (pts, seg = 72) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg).rotateX(Math.PI / 2); // de baixo para cima
    const tubo = (pts, r, seg = 40) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), seg, r, 12, false);
    function perfilAnel(r, larg, alt, base = 0) {
      const p = [[r + larg / 2, base]];
      for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; p.push([r + Math.cos(a) * larg / 2, base + alt * .45 + Math.sin(a) * alt * .55]); }
      p.push([r - larg / 2, base]);
      return p;
    }
    function pasGeo(n) {
      const pos = [], ind = [], U = 7, V = 4;
      for (let b = 0; b < n; b++) {
        const o = pos.length / 3;
        for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
          const r = .22 + .71 * i / U, v = j / V - .5, a = b / n * 6.2832 + v * (5.1 / n) * (.82 + .18 * i / U) + .75 * (i / U) ** 1.3;
          pos.push(Math.cos(a) * r, Math.sin(a) * r, v * .24 + .04 * Math.cos(v * 5));
        }
        for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const p = o + i * (V + 1) + j, q = p + V + 1; ind.push(p, q, p + 1, p + 1, q, q + 1); }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ind); g.computeVertexNormals();
      return juntar([g, torno([[.235, -.12], [.235, 0], [.2, .1], [.13, .145], [0, .15]], 32)]);
    }
    const calota = (() => {
      const pts = [], S = 20;
      for (let i = S; i >= 0; i--) { const a = i / S; pts.push([R_TELA * a, .135 * (Math.sqrt(1 - a * a * .94) - Math.sqrt(.06))]); }
      return torno(pts, 96);
    })();
    const cantos = f => juntar([-1, 1].flatMap(a => [-1, 1].map(b => f(a, b))));
    const GEO = {
      casca: casca(.13), pas9: pasGeo(9), pas7: pasGeo(7), calota,
      parafusos: cantos((x, y) => mover(torno([[.062, -.03], [.062, .015], [.05, .035], [.026, .035], [.022, .012], [0, .012]], 20), x * .76, y * .97, face(.76, .97) + .004)),
      aroTela: torno(perfilAnel(R_TELA + .045, .13, .15, -.06), 96),
      copo: torno([[0, -.3], [R_TELA - .02, -.3], [R_TELA + .03, -.26], [R_TELA + .03, .02]], 72),
      aroFan: torno(perfilAnel(.5, .12, .13), 64), discoFan: torno([[.5, 0], [.47, .02], [0, .02]], 48),
      grade: juntar([.17, .29, .4].map(r => new T.TorusGeometry(r, .011, 8, 48)).concat([0, 1].map(i => caixa(.96, .024, .02, .008).rotateZ(i * Math.PI / 2 + .78)))),
      pes: cantos((x, z) => mover(torno([[0, -.15], [.13, -.15], [.18, -.135], [.215, -.09], [.215, .1]], 36), x * .62, -H, z * .45, -Math.PI / 2)),
      argola: juntar([mover(new T.TorusGeometry(.19, .052, 16, 48), 0, H + .24, 0, 0, .5, 0), mover(new T.TorusGeometry(.075, .035, 12, 28), 0, H + .035, 0)]),
      fendas: juntar([[.56, -.76], [.42, -.86]].map(([l, y]) => mover(caixa(l, .046, .05, .022), 0, y, face(0, y) - .008))),
      topo: juntar([-.5, -.36, .36, .5].map(x => mover(caixa(.05, .05, .46, .024), x, H - .012, -.32)))
    };
    const chip = (x, y, l, a, e = .06) => mover(caixa(l, a, e, .015, 2), x, y, e / 2);
    const chipsGeo = juntar([chip(-.62, .92, .3, .2), chip(-.3, .98, .2, .14, .09), chip(.1, .98, .34, .12), chip(-.72, .1, .16, .3), chip(-.7, -.32, .2, .2, .08),
      chip(.72, -.36, .18, .26), chip(.4, -.95, .3, .2, .08), chip(-.55, -.98, .34, .16), chip(-.05, -1, .2, .2)]);
    const capacitor = (x, y) => mover(new T.CylinderGeometry(.045, .045, .13, 18), x, y, .065, Math.PI / 2);
    const capGeo = juntar([...Array(7)].map((_, i) => capacitor(-.78 + (i % 2) * .11, .72 - i * .085)).concat([...Array(5)].map((_, i) => capacitor(.2 + i * .11, 1.12))));
    const placaGeo = caixa(1.7, 2.24, .05, .1, 4);
    { const p = placaGeo.attributes.position, uv = placaGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.7 + .5, p.getY(i) / 2.24 + .5); }
    const memoriaGeo = juntar([0, 1].map(i => mover(caixa(.075, 1, .3, .02), i * .22, 0, .17)));
    const memoriaTopo = juntar([0, 1].map(i => mover(caixa(.085, 1.02, .07, .03), i * .22, 0, .34)));
    const aletas = juntar([...Array(9)].map((_, i) => mover(caixa(.72, .72, .018, .006, 1), 0, 0, .06 + i * .034)));
    const gpuGeo = caixa(1.5, .56, .3, .09, 4), gpuFaixa = mover(caixa(1.52, .07, .32, .03), 0, -.2, 0);
    const cabos = [
      ['ciano', [[-.62, -1.02, -.24], [-.8, -.8, .1], [-.8, -.3, .34], [-.78, .2, .3], [-.76, .7, .08], [-.6, .92, -.22]]],
      ['rosa', [[-.5, -1.02, -.24], [-.74, -.92, .2], [-.68, -.5, .4], [-.68, 0, .36], [-.66, .5, .1], [-.5, .82, -.22]]],
      ['laranja', [[.5, -1, -.24], [.8, -.92, .1], [.82, -.6, .3], [.78, -.36, .1], [.72, -.3, -.24]]],
      ['lima', [[.36, 1, -.24], [.5, 1.08, .1], [.1, 1.1, .3], [-.3, 1.06, .16], [-.36, .98, -.22]]]
    ].map(([m, p]) => [m, tubo(p, .042)]);
    const rabo = tubo([[.5, -.98, -D + .1], [.56, -1.02, -D - .22], [.95, -1.1, -D - .3], [1.32, -.86, -.72], [1.38, -.44, -.52], [1.26, -.1, -.5]], .078, 70);
    { const uv = rabo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 15, uv.getY(i) * 2); }
    const plugue = mover(juntar([caixa(.26, .24, .17, .04), mover(caixa(.2, .1, .13, .03), 0, -.16, 0)]), 1.23, .06, -.5, 0, 0, .2);
    const pinos = mover(juntar([-.07, 0, .07].map(x => mover(caixa(.032, .12, .06, .01, 1), x, .16, 0))), 1.23, .06, -.5, 0, 0, .2);

    const ACABAMENTO = {
      transparente: { corpo: 'vidro', aro: 'aco', fan: ['ciano', 'rosa'], pes: 'vidro', argola: 'aco', rabo: 'malhaRosa' },
      preto: { corpo: 'preto', aro: 'aco', fan: ['grafite', 'grafite'], pes: 'borracha', argola: 'aco', rabo: 'malhaPreta' },
      cromo: { corpo: 'cromo', aro: 'cromo', fan: ['aco', 'aco'], pes: 'cromo', argola: 'cromo', rabo: 'malhaPreta' },
      dourado: { corpo: 'dourado', aro: 'dourado', fan: ['dourado', 'dourado'], pes: 'dourado', argola: 'dourado', rabo: 'malhaPreta' },
      roxo: { corpo: 'roxo', aro: 'aco', fan: ['lima', 'lima'], pes: 'roxo', argola: 'aco', rabo: 'malhaRosa' }
    };

    function montarModelo(variante) {
      const ac = ACABAMENTO[variante], cena = new T.Scene(), corpo = new T.Group(), partes = [], fans = [], internos = [];
      corpo.rotation.order = 'ZYX';
      cena.environment = ambiente;
      const sol = new T.DirectionalLight(0xffffff, 1.5); sol.position.set(-3, 5, 6); cena.add(sol, corpo);
      const malha = (g, m, pai) => { const o = new T.Mesh(g, MAT[m]); pai.add(o); return o; };
      // v: para onde a peca vai na vista explodida | o: lugar de repouso
      const parte = (v, o = [0, 0, 0], interno) => {
        const g = new T.Group(); g.userData = { v, o }; g.position.set(...o);
        corpo.add(g); partes.push(g); if (interno) internos.push(g); return g;
      };
      const ventoinha = (pai, cor, geo, esc, x, y, z) => {
        const f = new T.Mesh(geo, pas[cor]); f.position.set(x, y, z); f.scale.setScalar(esc); pai.add(f); fans.push(f);
      };

      // carcaca
      const frente = parte([0, 0, .95]);
      malha(GEO.casca, ac.corpo, frente).renderOrder = 3; malha(GEO.parafusos, 'aco', frente);
      const tras = malha(GEO.casca, ac.corpo, parte([0, 0, -1])); tras.rotation.y = Math.PI; tras.renderOrder = 1;
      const topo = parte([0, .5, 0]); malha(GEO.argola, ac.argola, topo);
      if (variante !== 'transparente') { malha(GEO.fendas, 'fundoFan', frente); malha(GEO.topo, 'fundoFan', tras.parent); }
      malha(GEO.pes, ac.pes, parte([0, -.42, 0]));
      const cauda = parte([.12, -.1, -.6]); cauda.scale.x = 1.06; malha(rabo, ac.rabo, cauda); malha(plugue, 'grafite', cauda); malha(pinos, 'ouro', cauda);

      // rosto
      const rosto = parte([0, .05, 1.75], [0, Y_TELA, Z_FACE]);
      malha(GEO.aroTela, ac.aro, rosto); malha(GEO.copo, 'grafite', rosto); malha(GEO.calota, 'tela', rosto).position.z = .035;

      // ventoinhas laterais
      [-1, 1].forEach((s, i) => {
        const g = parte([s * .85, 0, 0], [s * (W - .03), .05, 0]); g.rotation.y = s * Math.PI / 2;
        malha(GEO.aroFan, ac.aro, g); if (variante !== 'transparente') malha(GEO.discoFan, 'fundoFan', g).position.z = .025;
        ventoinha(g, ac.fan[i], GEO.pas9, .47, 0, 0, .075);
        malha(GEO.grade, ac.aro, g).position.z = .13;
      });

      // miolo
      const placa = parte([0, 0, -.12], [0, 0, -.34], true); malha(placaGeo, 'placa', placa);
      malha(chipsGeo, 'chip', placa).position.z = .025; malha(capGeo, 'aco', placa).position.z = .025;
      const mem = parte([.62, .42, .32], [.5, .42, -.31], true); malha(memoriaGeo, 'violeta', mem); malha(memoriaTopo, 'rosa', mem);
      const cooler = parte([-.42, .4, .45], [-.12, .42, -.31], true); malha(aletas, 'aco', cooler);
      ventoinha(cooler, 'laranja', GEO.pas7, .36, 0, 0, .4);
      const gpu = parte([-.1, -.5, .62], [.02, -.72, .1], true); malha(gpuGeo, 'grafite', gpu); malha(gpuFaixa, 'lima', gpu);
      for (const x of [-.38, .38]) {
        const d = malha(GEO.discoFan, 'fundoFan', gpu); d.scale.setScalar(.5); d.position.set(x, .01, .147);
        const a = malha(GEO.aroFan, 'aco', gpu); a.scale.setScalar(.49); a.position.set(x, .01, .14);
        ventoinha(gpu, x < 0 ? 'rosa' : 'ciano', GEO.pas7, .23, x, .01, .18);
      }
      const fios = parte([-.5, -.1, .15], [0, 0, 0], true); cabos.forEach(([m, g]) => malha(g, m, fios));
      return { cena, corpo, partes, fans, internos, opaco: variante !== 'transparente' };
    }

    const modelos = {}, camera = new T.PerspectiveCamera(22, 1, 1, 60), TAN = Math.tan(11 * Math.PI / 180);
    camera.position.z = 11;

    function posar(c, l, a) {
      const m = c.modelo, e = c.exp * c.exp * (3 - 2 * c.exp), vivo = TD.reduzido ? 0 : 1;
      for (const p of m.partes) { const { o, v } = p.userData; p.position.set(o[0] + v[0] * e, o[1] + v[1] * e, o[2] + v[2] * e); }
      if (m.opaco) for (const p of m.internos) p.visible = e > .004;
      m.fans.forEach((f, i) => { f.rotation.z = c.giroFan * (i % 2 ? 1 : -1); });
      m.corpo.rotation.set(c.giro[0] - c.olhar[1] * .13 + Math.sin(c.t * .9) * .018 * vivo, c.giro[1] + c.olhar[0] * .2, c.giro[2] + Math.sin(c.t * .7) * .014 * vivo);
      m.corpo.position.y = -.1 + Math.sin(c.t * 1.3) * .025 * vivo;
      m.corpo.scale.set(1 - c.salto * .35, 1 + c.salto * .55, 1 - c.salto * .35);

      const prop = l / a, meia = Math.max(1.78 + .5 * e, (1.6 + .75 * e) / prop);
      camera.aspect = prop; camera.position.z = meia * (1 + 2 * SOBRA) / TAN + .5; camera.updateProjectionMatrix();

      const h = c.h, g = c.olhar, ab = 1 - .86 * c.fecha;
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1, longe = 1 - .3 * Math.max(0, s * g[0]), [py, pry] = pupila(h, i, g[1]);
        uOlhos.uO.value[i].set(s * .375 + g[0] * .16, h.cy + g[1] * .15, h.rx * longe, h.ry * ab);
        uOlhos.uP.value[i].set((h.th + i * h.as) * ab, h.ts * s * ab, h.lh * ab, h.lc * ab);
        uOlhos.uU.value[i].set(g[0] * .12, py * ab, h.px * longe, Math.max(.001, pry * ab));
      }
      uOlhos.uR.value = g[0] * .16;
      uOlhos.uCor.value.set(OLHOS[c.cor][0]); uOlhos.uPup.value.set(OLHOS[c.cor][1]);
    }

    function medir(c) {
      const l = c.el.clientWidth * (1 + 2 * SOBRA), a = c.el.clientHeight * (1 + 2 * SOBRA);
      const cel = innerWidth < 760;
      // um pouco acima de 1x, para o contorno sair liso tambem em monitor comum
      const dpr = Math.min(limitar(devicePixelRatio || 1, 1.1, 2) * qualidade, Math.sqrt((cel ? 2.4e6 : 4.8e6) / (l * a)));
      const pl = Math.max(2, Math.round(l * dpr)), pa = Math.max(2, Math.round(a * dpr));
      if (c.canvas.width !== pl || c.canvas.height !== pa) { c.canvas.width = pl; c.canvas.height = pa; }
      return [pl, pa];
    }

    // Parte do canvas que aparece na tela, com folga para a rolagem: [x, y, largura, altura] em pixels.
    // Sem retangulo, no quadro parado ou com a div girada por CSS, vale o canvas inteiro.
    function recorte(c, r, l, a) {
      const w = c.el.clientWidth, h = c.el.clientHeight;
      if (!r || TD.reduzido || Math.abs(r.width / w - 1) > .02 || Math.abs(r.height / h - 1) > .02) return [0, 0, l, a];
      const k = l / (w * (1 + 2 * SOBRA)), x = r.left - w * SOBRA, y = r.top - h * SOBRA, F = 160;
      const x0 = Math.floor(limitar((-F - x) * k, 0, l)), x1 = Math.ceil(limitar((innerWidth + F - x) * k, 0, l));
      const y0 = Math.floor(limitar((-F - y) * k, 0, a)), y1 = Math.ceil(limitar((innerHeight + F - y) * k, 0, a));
      return [x0, y0, x1 - x0, y1 - y0];
    }

    function desenhar(c, r) {
      if (!c.modelo || c.el.clientWidth < 2 || c.el.clientHeight < 2 || renderer.getContext().isContextLost()) return;
      const [l, a] = medir(c);
      posar(c, l, a);
      const [x, y, w, h] = recorte(c, r, l, a);
      if (w < 1 || h < 1) return;
      // o buffer WebGL tem o tamanho da parte visivel, nao da criatura inteira
      if (w > bufL || h > bufA) { bufL = Math.max(bufL, w); bufA = Math.max(bufA, h); renderer.setSize(bufL, bufA, false); }
      camera.setViewOffset(l, a, x, y, w, h);
      renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h);
      renderer.render(c.modelo.cena, camera);
      c.ctx.clearRect(x, y, w, h);
      c.ctx.drawImage(fonte, 0, bufA - h, w, h, x, y, w, h);
    }

    async function preparar(c) {
      if (!c.canvas) {
        c.canvas = document.createElement('canvas'); c.canvas.className = 'mascote-tela';
        c.ctx = c.canvas.getContext('2d'); c.el.append(c.canvas);
      }
      const v = c.variante;
      modelos[v] ||= (async () => { const m = montarModelo(v); await Promise.race([renderer.compileAsync(m.cena, camera), new Promise(ok => setTimeout(ok, 2500))]); return m; })();
      const m = await modelos[v];
      if (c.variante !== v) return;
      c.modelo = m;
      animar(c, 0, c.el.getBoundingClientRect());
      c.pronto = true; c.el.classList.add('mascote-pronto'); if (c.svg) { c.svg.remove(); c.svg = null; }
      desenhar(c, c.el.getBoundingClientRect()); // o primeiro quadro nao depende de rAF
      calmaAte = performance.now() + 2500; quadros = lentos = 0;
      acordar();
    }
    return { desenhar, preparar, renderer };
  }

  /* ---------- partida ---------- */
  let partiu = false;
  async function iniciar() {
    if (partiu) return;
    partiu = true;
    if (/[?&]mascote=svg/.test(location.search)) return desistir('pedido na URL');
    const prazo = setTimeout(() => desistir('o 3D demorou'), 7000); // se chegar depois, o 3D troca o SVG
    try {
      const [T, r, b] = await Promise.all([import('three'), import('three/addons/geometries/RoundedBoxGeometry.js'), import('three/addons/utils/BufferGeometryUtils.js')]);
      const novo = montarMotor(T, r.RoundedBoxGeometry, b.mergeGeometries);
      clearTimeout(prazo);
      motor = novo; falhou = false;
      for (const c of [...lista].sort((x, y) => x.el.getBoundingClientRect().top - y.el.getBoundingClientRect().top)) await motor.preparar(c);
    } catch (e) { clearTimeout(prazo); motor = null; desistir(e); }
  }

  varrer(document.documentElement, criar);
  if (lista.size) iniciar();
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'childList') {
        m.removedNodes.forEach(n => varrer(n, el => { if (!el.isConnected) remover(el); }));
        m.addedNodes.forEach(n => varrer(n, criar));
        continue;
      }
      const c = porEl.get(m.target);
      if (!c) { if (m.target.hasAttribute('data-mascote')) criar(m.target); continue; }
      const antes = c.variante;
      lerAtributos(c);
      if (c.variante !== antes) {
        if (motor) motor.preparar(c); else if (c.svg) { c.svg.remove(); c.svg = null; usarSvg(c); }
      }
    }
    if (lista.size) { iniciar(); acordar(); }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-mascote', 'data-humor', 'data-olhos', 'data-giro', 'data-explodir'] });

  const sujar = () => { lista.forEach(c => { c.sujo = true; }); acordar(); };
  addEventListener('resize', sujar);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', sujar);

  // depuracao: TD.mascote.render(segundos) avanca e desenha tudo sem depender de requestAnimationFrame
  TD.mascote = {
    render(s = 0) {
      lista.forEach(c => {
        const r = c.el.getBoundingClientRect();
        for (let t = 0; t < s; t += .016) animar(c, .016, r);
        if (c.svg) pintarSvg(c); else if (motor) motor.desenhar(c);
      });
    },
    get estado() { return { motor: !!motor, falhou, qualidade, criaturas: lista.size, prontas: [...lista].filter(c => c.pronto).length }; },
    get motor() { return motor; }
  };
})();
