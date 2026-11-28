/* Simulador do case Adiante: mostra o caminho de uma aprovação de acordo pelas
   camadas do painel e três cenários reais (sucesso, clique duplo barrado pela trava
   atômica e usuário sem permissão). É uma ilustração: não chama nenhum sistema. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const NOS = {
    nav:   { x: 8,   y: 122, w: 104, h: 56, t: 'Navegador', s: 'React · OIDC', d: '<b>Navegador.</b> A tela de cobrança valida o formulário com Zod e envia a ação com o token do login corporativo.' },
    jwt:   { x: 150, y: 122, w: 92,  h: 56, t: 'Token', s: 'JWT', d: '<b>Autenticação.</b> Guard global confere o token. Sem token válido, nada passa, e a falha também é auditada.', gate: true },
    papel: { x: 256, y: 122, w: 92,  h: 56, t: 'Permissão', s: 'papel + grupo', d: '<b>Permissão.</b> Soma papel, grupos de acesso e permissões diretas. O padrão é negar.', gate: true },
    trava: { x: 362, y: 122, w: 92,  h: 56, t: 'Trava', s: 'atômica', d: '<b>Trava atômica.</b> O acordo muda de pendente para processando numa única operação. Uma segunda tentativa encontra o status já trocado e para aqui.', gate: true },
    core:  { x: 496, y: 122, w: 136, h: 56, t: 'Core', s: 'recebíveis', d: '<b>Core de recebíveis.</b> Só recebe a escrita depois de todas as checagens. Nenhum endereço de produção fica como padrão no código.', core: true },
    audit: { x: 256, y: 232, w: 198, h: 52, t: 'Auditoria', s: 'PostgreSQL', d: '<b>Auditoria.</b> Toda ação vira registro com ator, ação e status: sucesso, erro, negado ou alerta. Senhas nunca entram no log.' },
    dw:    { x: 496, y: 18,  w: 136, h: 52, t: 'Redshift', s: 'só leitura', d: '<b>Data warehouse.</b> Dashboard e consultas leem do Redshift, sem disputar com a operação no banco transacional.' }
  };
  const FIOS = [['nav', 'jwt'], ['jwt', 'papel'], ['papel', 'trava'], ['trava', 'core'], ['jwt', 'audit', 'v'], ['papel', 'audit', 'v'], ['trava', 'audit', 'v'], ['papel', 'dw', 'up']];

  function el(tag, attrs, pai) {
    const n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach((k) => n.setAttribute(k, attrs[k]));
    if (pai) pai.appendChild(n);
    return n;
  }
  const cx = (n) => n.x + n.w / 2, cy = (n) => n.y + n.h / 2;

  function traduzir() {
    Object.keys(NOS).forEach((k) => {
      const n = NOS[k];
      n.t = t('sim.' + k + '.t', n.t); n.s = t('sim.' + k + '.s', n.s); n.d = t('sim.' + k + '.d', n.d);
    });
  }

  function iniciar() {
    const svg = document.getElementById('sim-svg');
    if (!svg) return;
    traduzir();
    const tip = document.getElementById('sim-tip');
    const log = document.getElementById('sim-log');
    const cont = document.getElementById('sim-count');
    const btns = ['sim-run', 'sim-double', 'sim-deny'].map((id) => document.getElementById(id));
    const tipPadrao = tip.innerHTML;
    let eventos = 0, seq = 4120;

    el('rect', { x: 140, y: 104, width: 324, height: 92, rx: 12, fill: 'none', stroke: '#2f4b74', 'stroke-dasharray': '4 5' }, svg);
    const lbl = el('text', { x: 152, y: 98, fill: '#7189a8', 'font-size': 11, 'font-family': 'JetBrains Mono, monospace' }, svg);
    lbl.textContent = 'API NestJS · AWS Lambda';

    const fios = {};
    FIOS.forEach(([a, b, tipo]) => {
      const A = NOS[a], B = NOS[b];
      let d;
      if (tipo === 'v') d = `M${cx(A)} ${A.y + A.h} C${cx(A)} ${B.y - 14} ${cx(B)} ${A.y + A.h + 20} ${cx(B)} ${B.y}`;
      else if (tipo === 'up') d = `M${cx(A)} ${A.y} C${cx(A)} ${B.y + 30} ${B.x - 30} ${cy(B)} ${B.x} ${cy(B)}`;
      else d = `M${A.x + A.w} ${cy(A)} L${B.x} ${cy(B)}`;
      fios[a + '-' + b] = el('path', { d, class: 'wire' }, svg);
    });

    const grupos = {};
    Object.keys(NOS).forEach((k) => {
      const n = NOS[k];
      const g = el('g', { class: 'node' + (n.gate ? ' gate' : '') + (n.core ? ' is-core' : ''), tabindex: 0, role: 'button', 'aria-label': n.t + ': ' + n.d.replace(/<[^>]+>/g, '') }, svg);
      el('rect', { x: n.x, y: n.y, width: n.w, height: n.h, rx: 9 }, g);
      const t1 = el('text', { x: cx(n), y: cy(n) - 3, 'text-anchor': 'middle', 'font-weight': 700 }, g); t1.textContent = n.t;
      const t2 = el('text', { x: cx(n), y: cy(n) + 14, 'text-anchor': 'middle', class: 'sub' }, g); t2.textContent = n.s;
      const mostrar = () => { tip.innerHTML = n.d; };
      g.addEventListener('pointerenter', mostrar);
      g.addEventListener('focus', mostrar);
      g.addEventListener('click', mostrar);
      g.addEventListener('pointerleave', () => { tip.innerHTML = tipPadrao; });
      g.addEventListener('blur', () => { tip.innerHTML = tipPadrao; });
      grupos[k] = g;
    });

    function hora() { return new Date().toLocaleTimeString('pt-BR', { hour12: false }); }
    function registrar(cls, msg) {
      const vazio = log.querySelector('.empty');
      if (vazio) vazio.remove();
      const li = document.createElement('li');
      const tm = document.createElement('time'); tm.textContent = hora();
      const s = document.createElement('span'); s.className = cls; s.textContent = msg;
      li.append(tm, s);
      log.appendChild(li);
      log.scrollTop = log.scrollHeight;
      eventos++;
      cont.textContent = eventos + ' ' + (eventos === 1 ? t('sim.evento', 'evento') : t('sim.eventos', 'eventos'));
    }

    function limpar() {
      Object.values(grupos).forEach((g) => g.classList.remove('is-on', 'is-deny'));
      Object.values(fios).forEach((f) => f.classList.remove('is-on', 'is-deny'));
    }

    function mover(pkt, de, para, ms) {
      return new Promise((res) => {
        const A = NOS[de], B = NOS[para];
        const x0 = de === 'nav' ? A.x + A.w : cx(A), x1 = para === 'core' ? B.x : cx(B);
        if (reduz) { pkt.setAttribute('cx', x1); pkt.setAttribute('cy', cy(B)); return res(); }
        const t0 = performance.now();
        (function q(t) {
          const p = Math.min(1, (t - t0) / ms);
          const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          pkt.setAttribute('cx', x0 + (x1 - x0) * e);
          pkt.setAttribute('cy', cy(A) + (cy(B) - cy(A)) * e);
          if (p < 1) requestAnimationFrame(q); else res();
        })(t0);
      });
    }
    const esperar = (ms) => new Promise((r) => setTimeout(r, reduz ? 0 : ms));

    function auditar(de, status) {
      const f = fios[de + '-audit'];
      if (f) f.classList.add(status === 'success' ? 'is-on' : 'is-deny');
      grupos.audit.classList.add(status === 'success' ? 'is-on' : 'is-deny');
      const cls = status === 'success' ? 'ok' : 'deny';
      registrar(cls, t('sim.log.auditoria', 'auditoria') + ' · ' + status);
    }

    // Uma requisição. estado.travado simula o status do acordo no banco.
    async function requisicao(acordo, estado, opts) {
      const pkt = el('circle', { r: 6, class: 'packet', cx: NOS.nav.x + NOS.nav.w, cy: cy(NOS.nav) }, svg);
      grupos.nav.classList.add('is-on');
      registrar('info', 'POST /cobranca/acordos/' + acordo + '/aprovar');
      fios['nav-jwt'].classList.add('is-on');
      await mover(pkt, 'nav', 'jwt', 420);
      grupos.jwt.classList.add('is-on');
      registrar('ok', t('sim.log.token', 'token válido · ator identificado'));
      fios['jwt-papel'].classList.add('is-on');
      await mover(pkt, 'jwt', 'papel', 380);
      if (opts.semPermissao) {
        grupos.papel.classList.add('is-deny'); pkt.classList.add('is-deny');
        registrar('deny', '403 · ' + t('sim.log.403', 'papel sem cobranca.aprovar'));
        auditar('papel', 'denied');
        await esperar(500); pkt.remove(); return;
      }
      grupos.papel.classList.add('is-on');
      registrar('ok', t('sim.log.permissao', 'permissão concedida · papel + grupo'));
      fios['papel-trava'].classList.add('is-on');
      await mover(pkt, 'papel', 'trava', 380);
      if (estado.travado) {
        grupos.trava.classList.add('is-deny'); pkt.classList.add('is-deny');
        registrar('deny', '409 · ' + t('sim.log.409', 'acordo {a} já em processamento', { a: acordo }));
        auditar('trava', 'warning');
        await esperar(500); pkt.remove(); return;
      }
      estado.travado = true;
      grupos.trava.classList.add('is-on');
      registrar('ok', t('sim.log.trava', 'acordo {a} · pendente → processando', { a: acordo }));
      fios['trava-core'].classList.add('is-on');
      await mover(pkt, 'trava', 'core', 460);
      grupos.core.classList.add('is-on');
      await esperar(260);
      registrar('ok', t('sim.log.core', 'core · acordo registrado'));
      auditar('trava', 'success');
      await esperar(400);
      pkt.remove();
    }

    async function cenario(tipo) {
      btns.forEach((b) => { b.disabled = true; });
      limpar();
      const acordo = 'R-' + (++seq);
      const estado = { travado: false };
      if (tipo === 'double') {
        registrar('info', t('sim.log.dois', 'dois cliques em menos de 1 s'));
        const a = requisicao(acordo, estado, {});
        await esperar(reduz ? 0 : 520);
        await Promise.all([a, requisicao(acordo, estado, {})]);
      } else {
        await requisicao(acordo, estado, { semPermissao: tipo === 'deny' });
      }
      btns.forEach((b) => { b.disabled = false; });
    }
    btns[0].addEventListener('click', () => cenario('run'));
    btns[1].addEventListener('click', () => cenario('double'));
    btns[2].addEventListener('click', () => cenario('deny'));
  }

  document.addEventListener('DOMContentLoaded', () => { (window.I18N ? window.I18N.carregar() : Promise.resolve()).then(iniciar); });
})();
