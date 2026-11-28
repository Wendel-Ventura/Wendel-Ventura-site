/* Efeitos e movimento. Tudo respeita prefers-reduced-motion e pausa fora da tela.
   O motivo visual é um só: dados sendo lidos e conciliados. */
(function () {
  'use strict';
  const reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouseFino = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const GLIFOS = 'ABCDEF0123456789#$%&*+=<>/\\';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  /* ── Decodificação de texto ────────────────────────────── */
  function decodificar(el, opts) {
    const o = Object.assign({ dur: 900, atraso: 0 }, opts);
    const original = el.dataset.original || el.textContent;
    el.dataset.original = original;
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', original);
    if (reduz) { el.textContent = original; return; }
    const t0 = performance.now() + o.atraso;
    const n = original.length;
    function quadro(t) {
      const p = clamp((t - t0) / o.dur, 0, 1);
      const revelados = Math.floor(easeOut(p) * n);
      let s = '';
      for (let i = 0; i < n; i++) {
        const c = original[i];
        s += (i < revelados || c === ' ') ? c : pick(GLIFOS);
      }
      el.textContent = t < t0 ? original : s;
      if (p < 1) requestAnimationFrame(quadro); else el.textContent = original;
    }
    requestAnimationFrame(quadro);
  }

  /* ── Nome no hero: decodifica e responde ao cursor ─────── */
  function nome() {
    const h1 = document.getElementById('hero-name');
    if (!h1) return;
    const chars = [];
    h1.querySelectorAll('.line').forEach((linha) => {
      const txt = linha.textContent;
      linha.textContent = '';
      Array.from(txt).forEach((c) => {
        const s = document.createElement('span');
        s.className = 'ch';
        s.textContent = c;
        s.dataset.c = c;
        linha.appendChild(s);
        chars.push(s);
      });
    });
    if (!reduz) {
      chars.forEach((s, i) => {
        s.classList.add('is-scrambling');
        const fim = 380 + i * 55;
        const t0 = performance.now();
        (function passo(t) {
          if (t - t0 < fim) { s.textContent = pick(GLIFOS); requestAnimationFrame(passo); }
          else { s.textContent = s.dataset.c; s.classList.remove('is-scrambling'); }
        })(t0);
      });
    }
    if (reduz || !mouseFino) return;
    const hero = document.getElementById('inicio');
    let alvo = null, raf = 0;
    hero.addEventListener('pointermove', (e) => { alvo = e; if (!raf) raf = requestAnimationFrame(pesar); });
    hero.addEventListener('pointerleave', () => { alvo = null; chars.forEach((s) => s.style.removeProperty('--w')); });
    function pesar() {
      raf = 0;
      if (!alvo) return;
      chars.forEach((s) => {
        const r = s.getBoundingClientRect();
        const d = Math.hypot(alvo.clientX - (r.left + r.width / 2), alvo.clientY - (r.top + r.height / 2));
        s.style.setProperty('--w', Math.round(800 - 480 * (1 - clamp(d / 320, 0, 1))));
      });
    }
  }

  /* ── Hero: conciliação ao vivo entre três fontes ───────── */
  function conciliacao() {
    const cv = document.getElementById('hero-canvas');
    if (!cv || !cv.getContext) return;
    const ctx = cv.getContext('2d');
    const cntM = document.getElementById('cnt-match');
    const cntD = document.getElementById('cnt-div');
    const fontes = () => [t('hero.fonte.banco', 'banco'), 'pipefy', t('hero.fonte.dw', 'data warehouse')];
    const TIPOS = ['PIX', 'BOL', 'TED', 'NF', 'PIX', 'BOL'];
    const COR = { line: '#2f4b74', card: 'rgba(18,34,59,.92)', ink: '#e8eef7', ink2: '#7189a8', match: '#4be3b0', div: '#ffb547' };
    let W = 0, H = 0, dpr = 1, lanes = [], cardW = 140, cardH = 30;
    let regs = [], links = [], fila = [], txSeq = 0, nMatch = 0, nDiv = 0;
    let mouse = { x: -999, y: -999 }, rodando = false, visivel = true, ultimo = 0, proxTx = 0;

    function medir() {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const estreito = W < 900;
      cardW = estreito ? Math.min(118, W / 3.4) : 170;
      cardH = estreito ? 26 : 30;
      const xs = estreito ? [0.17, 0.5, 0.83] : [0.545, 0.715, 0.885];
      lanes = xs.map((f) => f * W);
    }

    function valor() { return (Math.random() < .6 ? rnd(40, 990) : rnd(1000, 18000)); }
    const brl = (v) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    function novaTx(t, yBase) {
      const id = (++txSeq).toString(16).toUpperCase().padStart(4, '0');
      const tipo = pick(TIPOS);
      const v = Math.round(valor() * 100) / 100;
      const diverge = Math.random() < 0.08;
      const lanesAlvo = Math.random() < 0.7 ? [1, 2] : [1];
      const base = criar(0, id, tipo, v, yBase);
      base.esperados = lanesAlvo.length;
      lanesAlvo.forEach((ln, k) => {
        const vv = diverge && k === lanesAlvo.length - 1 ? Math.round((v + pick([-1, 1]) * rnd(0.1, 30)) * 100) / 100 : v;
        fila.push({ quando: t + rnd(350, 1500) + k * rnd(200, 700), lane: ln, id, tipo, v: vv, base, diverge: vv !== v });
      });
    }
    function criar(lane, id, tipo, v, y) {
      // Nunca empilha um cartão sobre outro: entra acima do mais alto da coluna.
      let alvo = y != null ? y : 96;
      regs.forEach((o) => { if (o.lane === lane && Math.abs(o.y - alvo) < cardH + 8) alvo = Math.min(alvo, o.y - cardH - 8); });
      regs.forEach((o) => { if (o.lane === lane && Math.abs(o.y - alvo) < cardH + 8) alvo = o.y - cardH - 8; });
      const r = { lane, id, tipo, v, y: alvo, a: 0, estado: 'aberto', esperados: 0, recebidos: 0, divergente: false };
      regs.push(r);
      return r;
    }

    function atualizar(dt, t) {
      if (t >= proxTx) { novaTx(t); proxTx = t + rnd(1300, 2300); }
      for (let i = fila.length - 1; i >= 0; i--) {
        const f = fila[i];
        if (t < f.quando) continue;
        fila.splice(i, 1);
        const r = criar(f.lane, f.id, f.tipo, f.v, f.base.y - rnd(0, 30));
        links.push({ a: f.base, b: r, p: 0, diverge: f.diverge });
        f.base.recebidos++;
        if (f.diverge) { f.base.divergente = true; r.estado = 'diverge'; }
        if (f.base.recebidos >= f.base.esperados) {
          f.base.estado = f.base.divergente ? 'diverge' : 'ok';
          if (f.base.divergente) nDiv++; else nMatch++;
          regs.forEach((x) => { if (x.id === f.base.id && x !== f.base && x.estado === 'aberto') x.estado = f.base.estado === 'ok' ? 'ok' : x.estado; });
        }
      }
      regs.forEach((r) => {
        const perto = Math.abs(mouse.x - lanes[r.lane]) < cardW * 0.7;
        const vel = perto ? 7 : 24;
        r.y += vel * dt;
        r.a = Math.min(1, r.a + dt * 2.5);
      });
      links.forEach((l) => { l.p = Math.min(1, l.p + dt * 2.2); });
      regs = regs.filter((r) => r.y < H + 40);
      links = links.filter((l) => regs.indexOf(l.a) !== -1 && regs.indexOf(l.b) !== -1);
    }

    function rrect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }

    function desenhar() {
      ctx.clearRect(0, 0, W, H);
      const estreito = W < 900;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      lanes.forEach((x, i) => {
        ctx.strokeStyle = 'rgba(47,75,116,.45)';
        ctx.setLineDash([2, 6]);
        ctx.beginPath(); ctx.moveTo(x, 78); ctx.lineTo(x, H); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = COR.ink2;
        ctx.fillText(fontes()[i], x, 66);
      });
      const hoverId = (() => {
        for (const r of regs) {
          const x = lanes[r.lane] - cardW / 2;
          if (mouse.x > x && mouse.x < x + cardW && mouse.y > r.y && mouse.y < r.y + cardH) return r.id;
        }
        return null;
      })();
      links.forEach((l) => {
        const ax = lanes[l.a.lane] + cardW / 2, ay = l.a.y + cardH / 2;
        const bx = lanes[l.b.lane] - cardW / 2, by = l.b.y + cardH / 2;
        const destaque = hoverId && l.a.id === hoverId;
        ctx.strokeStyle = l.diverge ? COR.div : COR.match;
        ctx.globalAlpha = (destaque ? 1 : 0.55) * Math.min(l.a.a, l.b.a);
        ctx.lineWidth = destaque ? 2 : 1.2;
        ctx.setLineDash(l.diverge ? [5, 4] : []);
        ctx.beginPath();
        const mx = (ax + bx) / 2;
        const steps = 24, fim = Math.max(1, Math.floor(steps * easeOut(l.p)));
        for (let s = 0; s <= fim; s++) {
          const t = s / steps, it = 1 - t;
          const x = it * it * it * ax + 3 * it * it * t * mx + 3 * it * t * t * mx + t * t * t * bx;
          const y = it * it * it * ay + 3 * it * it * t * ay + 3 * it * t * t * by + t * t * t * by;
          if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        ctx.lineWidth = 1;
      });
      ctx.textAlign = 'left';
      regs.forEach((r) => {
        const x = lanes[r.lane] - cardW / 2;
        const destaque = hoverId === r.id;
        const fade = clamp((H - r.y) / 160, 0, 1) * clamp((r.y - 70) / 50, 0, 1);
        ctx.globalAlpha = r.a * fade * (hoverId && !destaque ? 0.55 : 1);
        rrect(x, r.y, cardW, cardH, 5);
        ctx.fillStyle = destaque ? 'rgba(23,43,73,.98)' : COR.card;
        ctx.fill();
        ctx.strokeStyle = r.estado === 'ok' ? 'rgba(75,227,176,.55)' : r.estado === 'diverge' ? 'rgba(255,181,71,.7)' : COR.line;
        ctx.stroke();
        ctx.fillStyle = r.estado === 'ok' ? COR.match : r.estado === 'diverge' ? COR.div : COR.ink2;
        ctx.font = (estreito ? '500 9px' : '500 10px') + ' "JetBrains Mono", monospace';
        ctx.fillText(r.estado === 'ok' ? '✓' : r.estado === 'diverge' ? '≠' : '·', x + 8, r.y + cardH / 2 + 3.5);
        ctx.fillStyle = COR.ink;
        ctx.fillText(estreito ? r.tipo + ' ' + Math.round(r.v) : r.tipo + '  ' + brl(r.v), x + 20, r.y + cardH / 2 + 3.5);
        if (!estreito) {
          ctx.fillStyle = COR.ink2;
          ctx.textAlign = 'right';
          ctx.fillText('#' + r.id, x + cardW - 8, r.y + cardH / 2 + 3.5);
          ctx.textAlign = 'left';
        }
        ctx.globalAlpha = 1;
      });
      if (cntM) cntM.textContent = nMatch.toLocaleString('pt-BR');
      if (cntD) cntD.textContent = nDiv.toLocaleString('pt-BR');
    }

    function loop(t) {
      if (!rodando) return;
      const dt = Math.min(0.05, (t - (ultimo || t)) / 1000);
      ultimo = t;
      atualizar(dt, t);
      desenhar();
      requestAnimationFrame(loop);
    }
    function ligar() { if (rodando || reduz) return; rodando = true; ultimo = 0; requestAnimationFrame(loop); }
    function desligar() { rodando = false; }

    medir();
    // Pré-aquece a cena para o hero já abrir cheio, sem esperar registros caírem.
    const PASSOS = Math.ceil((H / 24) / 0.033);
    for (let t = 0, i = 0; i < PASSOS; i++, t += 33) atualizar(0.033, t);
    const relogio = performance.now();
    proxTx = relogio; fila.forEach((f) => { f.quando = relogio + (f.quando - PASSOS * 33); });
    desenhar();

    window.addEventListener('resize', () => { medir(); desenhar(); });
    const hero = document.getElementById('inicio');
    hero.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; if (reduz) desenhar(); });
    hero.addEventListener('pointerleave', () => { mouse.x = mouse.y = -999; if (reduz) desenhar(); });
    hero.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;
      const r = cv.getBoundingClientRect();
      const y = clamp(e.clientY - r.top - 20, 90, H - 80);
      const t = performance.now();
      for (let k = 0; k < 4; k++) novaTx(t + k * 120, y + k * 36);
      if (reduz) { for (let i = 0; i < 60; i++) atualizar(0.033, t + i * 33); desenhar(); }
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => { visivel = es[0].isIntersecting; visivel && !document.hidden ? ligar() : desligar(); }).observe(hero);
    } else ligar();
    document.addEventListener('visibilitychange', () => { document.hidden ? desligar() : visivel && ligar(); });
  }

  /* ── Aparição, títulos e contadores ao entrar na tela ──── */
  function aoEntrar() {
    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('[data-reveal]').forEach((e) => e.classList.add('is-in'));
      window.FX.observar = (el) => el.classList.add('is-in');
      pendentes.forEach((e) => e.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((es) => {
      es.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        io.unobserve(el);
        if (el.hasAttribute('data-reveal')) el.classList.add('is-in');
        if (el.hasAttribute('data-decode')) decodificar(el, { dur: 800 });
        if (el.hasAttribute('data-count')) contar(el);
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    window.FX.observar = (el) => io.observe(el);
    document.querySelectorAll('[data-reveal], [data-decode], [data-count]').forEach((e) => io.observe(e));
    pendentes.splice(0).forEach((e) => io.observe(e));
  }
  function contar(el) {
    const alvo = Number(el.dataset.count);
    if (reduz || !alvo) { el.textContent = alvo.toLocaleString('pt-BR'); return; }
    const t0 = performance.now();
    (function q(t) {
      const p = clamp((t - t0) / 1100, 0, 1);
      el.textContent = Math.round(alvo * easeOut(p)).toLocaleString('pt-BR');
      if (p < 1) requestAnimationFrame(q);
    })(t0);
  }

  /* ── Rolagem: barra de progresso, trilho, menu ativo, linha do tempo ── */
  function rolagem() {
    const barra = document.getElementById('scroll-bar');
    const topbar = document.getElementById('topbar');
    const rail = document.getElementById('rail');
    const ids = ['inicio', 'curriculos', 'projetos', 'trajetoria', 'rumo', 'servicos', 'sobre', 'contato'];
    let pend = false;
    function calc() {
      pend = false;
      const vh = window.innerHeight;
      const max = document.documentElement.scrollHeight - vh;
      const p = max > 0 ? window.scrollY / max : 0;
      if (barra) barra.style.setProperty('--p', p.toFixed(4));
      if (topbar) topbar.classList.toggle('is-scrolled', window.scrollY > 10);
      let ativo = 0;
      ids.forEach((id, i) => { const s = document.getElementById(id); if (s && s.getBoundingClientRect().top < vh * 0.45) ativo = i; });
      if (rail) {
        rail.querySelector('ol').style.setProperty('--p', (ativo / (ids.length - 1)).toFixed(3));
        rail.querySelectorAll('a').forEach((a, i) => { a.classList.toggle('is-active', i === ativo); a.classList.toggle('is-done', i < ativo); });
      }
      document.querySelectorAll('#nav a[href^="#"]').forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + ids[ativo]));
      const tl = document.getElementById('timeline');
      if (tl && tl.parentElement) {
        const r = tl.getBoundingClientRect();
        const pt = clamp((vh * 0.6 - r.top) / r.height, 0, 1);
        tl.parentElement.style.setProperty('--p', reduz ? 1 : pt.toFixed(4));
        tl.querySelectorAll(':scope > li').forEach((li) => li.classList.toggle('is-lit', reduz || li.getBoundingClientRect().top < vh * 0.6));
      }
    }
    const pedir = () => { if (!pend) { pend = true; requestAnimationFrame(calc); } };
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', pedir);
    window.FX.recalcular = pedir;
    calc();
  }

  /* ── Luz do cursor, botões magnéticos, brilho nos serviços ── */
  function cursor() {
    if (!mouseFino) return;
    let raf = 0, x = 0, y = 0;
    window.addEventListener('pointermove', (e) => {
      x = e.clientX; y = e.clientY;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; document.body.style.setProperty('--mx', x + 'px'); document.body.style.setProperty('--my', y + 'px'); });
    }, { passive: true });
    document.addEventListener('pointermove', (e) => {
      const s = e.target.closest && e.target.closest('.service');
      if (!s) return;
      const r = s.getBoundingClientRect();
      s.style.setProperty('--sx', (e.clientX - r.left) + 'px');
      s.style.setProperty('--sy', (e.clientY - r.top) + 'px');
    }, { passive: true });
    if (reduz) return;
    document.addEventListener('pointermove', (e) => {
      const b = e.target.closest && e.target.closest('[data-magnet]');
      document.querySelectorAll('[data-magnet].is-pulled').forEach((m) => { if (m !== b) { m.style.transform = ''; m.classList.remove('is-pulled'); } });
      if (!b) return;
      const r = b.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      b.style.transform = 'translate(' + (dx * 0.22).toFixed(1) + 'px,' + (dy * 0.35).toFixed(1) + 'px)';
      b.classList.add('is-pulled');
    }, { passive: true });
  }

  /* ── Aviso rápido ──────────────────────────────────────── */
  let timerToast = 0;
  function toast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(timerToast);
    timerToast = setTimeout(() => t.classList.remove('is-on'), 2600);
  }

  const pendentes = [];
  window.FX = { decodificar, toast, reduz, observar: (el) => pendentes.push(el), recalcular: () => {} };
  document.addEventListener('DOMContentLoaded', () => {
    nome();
    conciliacao();
    aoEntrar();
    rolagem();
    cursor();
  });
})();
