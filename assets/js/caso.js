/* Janela do case Adiante. Ao abrir: um computador com alguém escrevendo HTML, CSS e
   JavaScript; "Enter" é pressionado, a câmera entra na tela e o case aparece.
   Na segunda abertura (ou com movimento reduzido) vai direto ao conteúdo. */
(function () {
  'use strict';
  const reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Código digitado na intro: [classe, texto]. HTML, CSS e JS do botão de aprovar acordo.
  const CODIGO = [
    ['t-com', '<!-- aprovar acordo de renegociação -->\n'],
    ['t-tag', '<section'], ['', ' '], ['t-attr', 'class'], ['', '='], ['t-str', '"acordo"'], ['t-tag', '>'], ['', '\n  '],
    ['t-tag', '<button'], ['', ' '], ['t-attr', 'id'], ['', '='], ['t-str', '"aprovar"'], ['t-tag', '>'], ['', 'Aprovar acordo'], ['t-tag', '</button>'], ['', '\n'],
    ['t-tag', '</section>'], ['', '\n\n'],
    ['t-tag', '<style>'], ['', '\n  '], ['t-fn', '.acordo'], ['', ' { '], ['t-prop', 'display'], ['', ': grid; '], ['t-prop', 'gap'], ['', ': '], ['t-num', '1rem'], ['', '; }\n  '],
    ['t-fn', '#aprovar:disabled'], ['', ' { '], ['t-prop', 'opacity'], ['', ': '], ['t-num', '.5'], ['', '; }\n'],
    ['t-tag', '</style>'], ['', '\n\n'],
    ['t-tag', '<script>'], ['', '\n  '], ['t-key', 'const'], ['', ' btn = document.'], ['t-fn', 'querySelector'], ['', '('], ['t-str', "'#aprovar'"], ['', ');\n  '],
    ['', 'btn.'], ['t-fn', 'onclick'], ['', ' = '], ['t-key', 'async'], ['', ' () => {\n    '],
    ['', 'btn.disabled = '], ['t-key', 'true'], ['', ';  '], ['t-com', '// sem clique duplo'], ['', '\n    '],
    ['t-key', 'const'], ['', ' r = '], ['t-key', 'await'], ['', ' api.'], ['t-fn', 'post'], ['', '('], ['t-str', '`/acordos/${id}/aprovar`'], ['', ');\n    '],
    ['t-key', 'if'], ['', ' (r.status === '], ['t-num', '409'], ['', ') '], ['t-fn', 'avisar'], ['', '('], ['t-str', "'já em processamento'"], ['', ');\n  '],
    ['', '};\n'],
    ['t-tag', '</script>']
  ];

  function iniciar() {
    const dlg = document.getElementById('case-modal');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    const intro = document.getElementById('case-intro');
    const code = document.getElementById('ed-code');
    const term = document.getElementById('ed-term');
    const enter = document.getElementById('kb-enter');
    const teclas = Array.from(document.querySelectorAll('.kb span:not(.kb-enter)'));
    const titulo = document.getElementById('case-title');
    let timers = [], raf = 0, visto = false, origemFoco = null;

    const total = CODIGO.reduce((s, [, t]) => s + t.length, 0);
    function pintar(n) {
      const frag = document.createDocumentFragment();
      let resta = n;
      for (const [cls, t] of CODIGO) {
        if (resta <= 0) break;
        const parte = t.slice(0, resta);
        resta -= parte.length;
        if (cls) { const s = document.createElement('span'); s.className = cls; s.textContent = parte; frag.appendChild(s); }
        else frag.appendChild(document.createTextNode(parte));
      }
      const c = document.createElement('span'); c.className = 'ed-caret';
      frag.appendChild(c);
      code.replaceChildren(frag);
      code.parentElement.scrollTop = code.parentElement.scrollHeight;
    }
    const depois = (ms, fn) => timers.push(setTimeout(fn, ms));
    function limpar() { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); }

    function mostrarCase() {
      limpar();
      dlg.classList.add('is-open');
      intro.classList.add('is-gone');
      const view = document.getElementById('case-view');
      view.scrollTop = 0;
      if (window.FX && titulo) window.FX.decodificar(titulo, { dur: 700 });
      document.getElementById('case-close').focus({ preventScroll: true });
      visto = true;
    }

    function rodarIntro() {
      intro.classList.remove('is-gone', 'is-zoom');
      term.textContent = '';
      enter.classList.remove('is-down');
      const t0 = performance.now();
      const dur = 2300;
      (function digitar(agora) {
        const p = Math.min(1, (agora - t0) / dur);
        pintar(Math.floor(p * total));
        if (Math.random() < 0.5 && teclas.length) {
          const k = teclas[Math.floor(Math.random() * teclas.length)];
          k.classList.add('is-tap');
          setTimeout(() => k.classList.remove('is-tap'), 90);
        }
        if (p < 1) { raf = requestAnimationFrame(digitar); return; }
        term.replaceChildren('$ npm run dev  ', Object.assign(document.createElement('span'), { className: 'ok', textContent: '✓ ' + t('intro.pronto', 'pronto') }), '  ·  ' + t('intro.enter', 'pressione enter'));
        depois(650, () => { enter.classList.add('is-down'); });
        depois(850, () => { intro.classList.add('is-zoom'); });
        depois(1450, () => { dlg.classList.add('is-open'); });
        depois(1900, mostrarCase);
      })(t0);
    }

    function abrir() {
      if (dlg.open) return;
      origemFoco = document.activeElement;
      document.documentElement.style.overflow = 'hidden';
      dlg.classList.remove('is-open');
      dlg.showModal();
      if (reduz || visto) { mostrarCase(); }
      else { document.getElementById('intro-skip').focus({ preventScroll: true }); rodarIntro(); }
      if (location.hash !== '#case') history.replaceState(null, '', location.pathname + location.search + '#case');
    }
    // A limpeza não depende só do evento "close": também roda no Esc ("cancel") e no botão.
    function aoFechar() {
      limpar();
      document.documentElement.style.overflow = '';
      if (location.hash === '#case') history.replaceState(null, '', location.pathname + location.search);
      if (origemFoco && origemFoco.focus) origemFoco.focus({ preventScroll: true });
      origemFoco = null;
    }
    function fechar() { if (dlg.open) dlg.close(); aoFechar(); }

    dlg.addEventListener('cancel', (e) => { e.preventDefault(); fechar(); });
    dlg.addEventListener('close', aoFechar);
    document.getElementById('intro-skip').addEventListener('click', mostrarCase);
    document.getElementById('case-close').addEventListener('click', fechar);
    // Qualquer link para #case abre a janela (projetos, hero, menu, currículo).
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href="#case"]');
      if (!a) return;
      e.preventDefault();
      abrir();
    });
    window.Caso = { abrir, fechar };
    if (location.hash === '#case') setTimeout(abrir, 300);
    window.addEventListener('hashchange', () => { if (location.hash === '#case') abrir(); });
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();
