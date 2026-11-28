/* Conteúdo e interação do site. Tudo que é fato vem de data/perfil.json via dados.js. */
(function () {
  'use strict';
  const { carregarPerfil, montarArea, areaValida, el, periodo } = window.Perfil;
  const FX = window.FX;
  const reduz = FX.reduz;
  const TIPOS = {};
  function prepararTipos() {
    Object.assign(TIPOS, { profissional: t('tipo.profissional', 'Profissional'), freelance: t('tipo.freelance', 'Freelance'), pessoal: t('tipo.pessoal', 'Produto próprio'), estudo: t('tipo.estudo', 'Projeto de curso') });
  }
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  let perfil = null;
  let areaAtual = 'geral';
  let filtroSkill = null;

  /* ── Menu móvel ────────────────────────────────────────── */
  const menuBtn = document.getElementById('menu-btn');
  const nav = document.getElementById('nav');
  menuBtn.addEventListener('click', () => {
    const aberto = nav.classList.toggle('is-open');
    menuBtn.setAttribute('aria-expanded', String(aberto));
  });
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a')) { nav.classList.remove('is-open'); menuBtn.setAttribute('aria-expanded', 'false'); }
  });

  /* ── Mesa de seleção ───────────────────────────────────── */
  function renderSwitch() {
    const lista = document.getElementById('switch-list');
    lista.replaceChildren(...perfil.areas.map((a) => el('li', null, [
      el('button', { type: 'button', class: 'switch-btn', 'data-area': a.id, 'aria-pressed': 'false', 'aria-controls': 'sheet' }, [
        el('span', { class: 'bar', 'aria-hidden': 'true' }),
        el('span', { class: 'led', 'aria-hidden': 'true' }),
        el('span', { class: 'nm', text: a.nome }),
        el('span', { class: 'ht', text: a.dica })
      ])
    ])));
    lista.addEventListener('click', (e) => {
      const b = e.target.closest('.switch-btn');
      if (b) selecionar(b.dataset.area, true);
    });
    lista.addEventListener('pointerover', (e) => {
      const b = e.target.closest('.switch-btn');
      if (b) previa(b.dataset.area);
    });
    lista.addEventListener('focusin', (e) => {
      const b = e.target.closest('.switch-btn');
      if (b) previa(b.dataset.area);
    });
    lista.addEventListener('pointerleave', () => previa(areaAtual));
    lista.addEventListener('keydown', (e) => {
      const bs = Array.from(lista.querySelectorAll('.switch-btn'));
      const i = bs.indexOf(document.activeElement);
      if (i === -1) return;
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!k) return;
      e.preventDefault();
      bs[(i + k + bs.length) % bs.length].focus();
    });
  }

  function contagem(v) {
    return {
      topicos: v.experiencias.reduce((s, e) => s + e.bullets.length, 0),
      projetos: v.projetos.length,
      cursos: v.cursos.length,
      horas: v.cursos.reduce((s, c) => s + (c.horas || 0), 0),
      skills: v.competencias.reduce((s, c) => s + c.itens.length, 0)
    };
  }

  function previa(id) {
    const v = montarArea(perfil, id);
    const c = contagem(v);
    const box = document.getElementById('switch-preview');
    const linha = (k, n) => el('div', { class: 'row' }, [el('span', { text: k }), el('span', { text: String(n) })]);
    box.replaceChildren(
      el('div', null, [t('cv.prev.area', 'área') + ' ', el('b', { text: v.area.nome })]),
      linha(t('cv.prev.topicos', 'tópicos de experiência'), c.topicos),
      linha(t('cv.prev.projetos', 'projetos que comprovam'), c.projetos),
      linha(t('cv.prev.certs', 'certificados'), c.cursos + ' · ' + c.horas + ' h'),
      linha(t('cv.prev.skills', 'competências'), c.skills)
    );
  }

  function selecionar(id, interacao) {
    areaAtual = areaValida(perfil, id);
    filtroSkill = null;
    document.querySelectorAll('.switch-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.area === areaAtual)));
    const v = montarArea(perfil, areaAtual);
    const sheet = document.getElementById('sheet');
    comFlip(sheet, () => renderSheet(v));
    if (interacao) {
      imprimir(sheet, v);
      const url = new URL(window.location.href);
      if (areaAtual === 'geral') url.searchParams.delete('area'); else url.searchParams.set('area', areaAtual);
      history.replaceState(null, '', url.pathname + url.search + url.hash);
      const ativo = document.querySelector('.switch-btn[aria-pressed="true"]');
      if (ativo && ativo.parentElement.parentElement.scrollWidth > ativo.parentElement.parentElement.clientWidth) {
        ativo.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduz ? 'auto' : 'smooth' });
      }
    } else {
      logar(v, true);
    }
    previa(areaAtual);
  }

  function imprimir(sheet, v) {
    logar(v, false);
    if (reduz) return;
    sheet.classList.remove('is-printing');
    void sheet.offsetWidth;
    sheet.classList.add('is-printing');
  }

  let timerLog = 0;
  function logar(v, instantaneo) {
    const box = document.getElementById('sheet-log');
    const c = contagem(v);
    const texto = '$ curriculo --area ' + v.area.id + '  ·  ' + t('cv.log', '{e} empregos, {t} tópicos, {p} projetos, {c} certificados', { e: v.experiencias.length, t: c.topicos, p: c.projetos, c: c.cursos });
    clearInterval(timerLog);
    if (instantaneo || reduz) { box.replaceChildren(texto + '  ', el('span', { class: 'ok', text: t('cv.log.pronto', 'pronto') })); return; }
    let i = 0;
    timerLog = setInterval(() => {
      i += 3;
      if (i >= texto.length) {
        clearInterval(timerLog);
        box.replaceChildren(texto + '  ', el('span', { class: 'ok', text: t('cv.log.pronto', 'pronto') }));
        return;
      }
      box.replaceChildren(texto.slice(0, i), el('span', { class: 'caret' }));
    }, 14);
  }

  /* Reordenação animada: os mesmos fatos mudam de lugar em vez de piscar. */
  function comFlip(container, render) {
    const antes = {};
    if (!reduz) container.querySelectorAll('[data-key]').forEach((n) => { antes[n.dataset.key] = n.getBoundingClientRect(); });
    render();
    if (reduz) return;
    container.querySelectorAll('[data-key]').forEach((n, i) => {
      const a = antes[n.dataset.key];
      if (!a) { n.style.animationDelay = Math.min(i, 12) * 25 + 'ms'; n.classList.add('flip-enter'); return; }
      const d = n.getBoundingClientRect();
      const dx = a.left - d.left, dy = a.top - d.top;
      if (!dx && !dy) return;
      n.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      n.style.transition = 'none';
      requestAnimationFrame(() => {
        n.classList.add('flip-move');
        n.style.transition = '';
        n.style.transform = '';
        n.addEventListener('transitionend', () => n.classList.remove('flip-move'), { once: true });
      });
    });
  }

  function icone(nome) {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    if (nome === 'down') s.setAttribute('class', 'down');
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', nome === 'down' ? 'M12 3v12m0 0l-5-5m5 5l5-5M4 21h16' : 'M4 4h11l5 5v11H4zM8 12h8M8 16h6');
    s.appendChild(p);
    return s;
  }

  function renderSheet(v) {
    const sheet = document.getElementById('sheet');
    sheet.classList.remove('is-filtering');
    sheet.setAttribute('aria-labelledby', 'sheet-title');
    const head = el('header', { class: 'sheet-head' }, [
      el('div', null, [
        el('p', { class: 'sheet-kind', text: t('cv.tipo', 'currículo') + ' · ' + v.area.titulo_cv }),
        el('h3', { class: 'sheet-title', id: 'sheet-title', text: v.area.nome }),
        el('p', { class: 'sheet-summary', text: v.area.resumo })
      ]),
      el('div', { class: 'sheet-actions' }, [
        el('a', { class: 'btn', href: v.pdf, download: 'Wendel-Ventura-' + v.area.id + '.pdf' }, [icone('down'), t('cv.baixar', 'Baixar PDF')]),
        el('a', { class: 'btn btn-ghost', href: 'cv.html?area=' + v.area.id }, [icone('ler'), t('cv.ler', 'Ler versão completa')])
      ])
    ]);

    const skills = el('section', { class: 'sheet-section' }, [
      el('h4', { class: 'sheet-h' }, [el('span', { text: t('cv.h.skills', 'competências') }), el('span', { text: t('cv.h.skills.dica', 'clique para ver onde aparece') })]),
      el('p', { class: 'skill-note', id: 'skill-note', 'aria-live': 'polite' }),
      el('div', { class: 'skills' }, v.competencias.map((c) => el('div', { 'data-key': 'sk-' + c.id }, [
        el('h5', { text: c.nome }),
        el('ul', { role: 'list' }, c.itens.map((it) => el('li', null, [el('button', { type: 'button', class: 'skill', 'aria-pressed': 'false', 'data-skill': it, text: it })])))
      ])))
    ]);

    const certs = el('section', { class: 'sheet-section' }, [
      el('h4', { class: 'sheet-h' }, [el('span', { text: t('cv.h.certs', 'certificados desta área') }), el('span', { text: v.cursos.length + ' · ' + contagem(v).horas + ' h' })]),
      v.cursos.length ? el('ul', { class: 'certs-strip', role: 'list' }, v.cursos.slice(0, 9).map((c) => el('li', { 'data-key': 'ct-' + c.id }, [
        el('button', { type: 'button', class: 'cert-mini', 'data-cert': c.id, 'aria-label': t('cv.cert.ver', 'Ver certificado:') + ' ' + c.titulo, title: c.titulo }, [el('img', { src: c.img, alt: '', loading: 'lazy', width: '120', height: '85' })])
      ]))) : el('p', { class: 'skill-note', text: t('cv.cert.vazio', 'Sem certificados específicos para esta área.') }),
      el('p', { class: 'cert-more' }, [el('a', { href: 'cursos.html?area=' + v.area.id, text: t('cv.cert.todos', 'Ver todos os certificados desta área') })])
    ]);

    const xps = el('section', { class: 'sheet-section' }, [
      el('h4', { class: 'sheet-h' }, [el('span', { text: t('cv.h.xp', 'experiência') }), el('span', { text: t('cv.h.xp.dica', 'mais recente primeiro') })]),
      el('ol', { class: 'xp-list', role: 'list' }, v.experiencias.map((e) => el('li', { class: 'xp' + (e.bullets.length ? '' : ' is-brief'), 'data-key': 'xp-' + e.id }, [
        el('div', { class: 'xp-head' }, [
          el('div', null, [el('p', { class: 'xp-role', text: e.cargo }), el('p', { class: 'xp-org', text: e.empresa })]),
          el('span', { class: 'xp-date', text: periodo(e) })
        ]),
        e.bullets.length ? el('ul', null, e.bullets.map((b) => el('li', { 'data-texto': b.texto, text: b.texto }))) : null
      ])))
    ]);

    const projs = el('section', { class: 'sheet-section' }, [
      el('h4', { class: 'sheet-h' }, [el('span', { text: t('cv.h.proj', 'projetos que comprovam') })]),
      el('ul', { class: 'pj-list', role: 'list' }, v.projetos.map((p) => el('li', { class: 'pj', 'data-key': 'pj-' + p.id, 'data-texto': p.nome + ' ' + p.descricao + ' ' + p.stack.join(' ') }, [
        el('div', { class: 'pj-top' }, [
          p.link ? el('a', { class: 'pj-name', href: p.link, text: p.nome }) : el('span', { class: 'pj-name', text: p.nome }),
          el('span', { class: 'pj-kind', text: TIPOS[p.tipo].toLowerCase() + ' · ' + p.contexto })
        ]),
        el('p', { text: p.descricao })
      ])))
    ]);

    sheet.replaceChildren(head, el('div', { class: 'sheet-body' }, [
      el('div', null, [skills, certs]),
      el('div', null, [xps, projs])
    ]));
  }

  /* Clicar numa competência mostra onde ela aparece na versão aberta. */
  function ligarSkills() {
    const sheet = document.getElementById('sheet');
    sheet.addEventListener('click', (e) => {
      const b = e.target.closest('.skill');
      if (b) { destacar(b.dataset.skill === filtroSkill ? null : b.dataset.skill); return; }
      const c = e.target.closest('.cert-mini');
      if (c) abrirCert(c.dataset.cert);
    });
  }
  function destacar(skill) {
    filtroSkill = skill;
    const sheet = document.getElementById('sheet');
    const nota = document.getElementById('skill-note');
    sheet.querySelectorAll('.skill').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.skill === skill)));
    sheet.querySelectorAll('[data-texto]').forEach((n) => {
      n.classList.remove('hit');
      if (n.tagName === 'LI' && !n.classList.contains('pj')) n.textContent = n.dataset.texto;
    });
    sheet.querySelectorAll('.pj p mark').forEach((m) => m.replaceWith(m.textContent));
    if (!skill) { sheet.classList.remove('is-filtering'); nota.textContent = ''; return; }
    const termos = (perfil.busca[skill] || [skill]).map(norm);
    let nTop = 0, nProj = 0;
    sheet.querySelectorAll('[data-texto]').forEach((n) => {
      const tx = norm(' ' + n.dataset.texto + ' ');
      if (!termos.some((x) => tx.includes(x))) return;
      n.classList.add('hit');
      if (n.classList.contains('pj')) nProj++; else { nTop++; marcar(n, termos); }
    });
    const nCert = montarArea(perfil, areaAtual).cursos.filter((c) => termos.some((x) => norm(c.titulo).includes(x))).length;
    sheet.classList.toggle('is-filtering', nTop + nProj > 0);
    nota.replaceChildren(
      el('b', { text: skill }), ': ',
      nTop + nProj + nCert === 0
        ? t('cv.skill.semmencao', 'listada como competência, sem menção direta nos tópicos desta versão. Veja a versão geral ou os certificados.')
        : t('cv.skill.achou', '{lista} nesta versão.', { lista: [nTop && plural(nTop, t('w.topico', 'tópico'), t('w.topicos', 'tópicos')), nProj && plural(nProj, t('w.projeto', 'projeto'), t('w.projetos', 'projetos')), nCert && plural(nCert, t('w.certificado', 'certificado'), t('w.certificados', 'certificados'))].filter(Boolean).join(', ') })
    );
  }
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  function marcar(li, termos) {
    const txt = li.dataset.texto;
    const nt = norm(txt);
    const faixas = [];
    termos.forEach((t) => { let i = nt.indexOf(t.trim()); while (t.trim() && i !== -1) { faixas.push([i, i + t.trim().length]); i = nt.indexOf(t.trim(), i + 1); } });
    if (!faixas.length) return;
    faixas.sort((a, b) => a[0] - b[0]);
    const frag = [];
    let pos = 0;
    faixas.forEach(([a, b]) => { if (a < pos) return; frag.push(txt.slice(pos, a), el('mark', { text: txt.slice(a, b) })); pos = b; });
    frag.push(txt.slice(pos));
    li.replaceChildren(...frag);
  }

  /* ── Visualizador de certificado ───────────────────────── */
  function abrirCert(id) {
    const c = perfil.cursos.find((x) => x.id === id);
    const m = document.getElementById('cert-modal');
    if (!c || !m) return;
    document.getElementById('cert-modal-title').textContent = c.titulo;
    const img = document.getElementById('cert-modal-img');
    img.src = c.img; img.alt = t('cert.alt', 'Certificado do curso') + ' ' + c.titulo;
    document.getElementById('cert-modal-meta').textContent = [c.emissor, c.programa, c.horas ? c.horas + ' h' : null, c.data].filter(Boolean).join(' · ');
    document.getElementById('cert-modal-pdf').href = c.pdf;
    if (typeof m.showModal === 'function') m.showModal(); else window.open(c.pdf, '_blank');
  }
  function ligarModal() {
    const m = document.getElementById('cert-modal');
    if (!m) return;
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) m.close(); });
  }

  /* ── Projetos ──────────────────────────────────────────── */
  function renderProjetos() {
    const barra = document.getElementById('proj-filter');
    const lista = document.getElementById('proj-list');
    const tipos = ['todos'].concat(Object.keys(TIPOS).filter((tp) => perfil.projetos.some((p) => p.tipo === tp)));
    barra.replaceChildren(...tipos.map((tp) => el('button', { type: 'button', class: 'chip', 'data-tipo': tp, 'aria-pressed': String(tp === 'todos') }, [
      tp === 'todos' ? t('proj.todos', 'Todos') : TIPOS[tp],
      el('span', { text: String(tp === 'todos' ? perfil.projetos.length : perfil.projetos.filter((p) => p.tipo === tp).length) })
    ])));
    const desenhar = (tipo) => {
      const itens = perfil.projetos.filter((p) => tipo === 'todos' || p.tipo === tipo);
      comFlip(lista, () => lista.replaceChildren(...itens.map((p, i) => el('li', { class: 'ledger-row', 'data-key': 'lg-' + p.id }, [
        el('span', { class: 'ledger-idx', text: String(i + 1).padStart(2, '0') }),
        el('div', null, [
          el('h3', { text: p.nome }),
          el('p', { class: 'ledger-ctx' }, [el('i', { class: 'type-dot type-' + p.tipo, 'aria-hidden': 'true' }), TIPOS[p.tipo].toLowerCase() + ' · ' + p.contexto])
        ]),
        el('p', { text: p.descricao }),
        el('div', { class: 'ledger-tech' }, p.stack.map((s) => el('span', { text: s })).concat(p.link ? [el('a', { href: p.link, text: p.link_rotulo || 'Abrir' })] : []))
      ]))));
    };
    barra.addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      barra.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      desenhar(b.dataset.tipo);
      FX.recalcular();
    });
    desenhar('todos');
  }

  /* ── Trajetória, serviços, formação, contato ───────────── */
  const GLIFOS = [
    'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zm0 0v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
    'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4',
    'M4 20V11M10 20V5M16 20v-6M21 20H3',
    'M9 15l6-6M7.5 12.5l-2 2a3.5 3.5 0 0 0 5 5l2-2M16.5 11.5l2-2a3.5 3.5 0 0 0-5-5l-2 2',
    'M3 5h18v14H3zM3 9h18M6 7h.01M9 7h.01',
    'M3 4h18v16H3zM3 10h18M3 15h18M9 4v16',
    'M3 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M17 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M10 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0M6 7.8l5 8.4M18 7.8l-5 8.4M7 6h10',
    'M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.2 4.5 4.5 0 0 0 7 18z',
    'M3 5h18v14H3zM8 10l-2 2 2 2M16 10l2 2-2 2M13 9l-2 6',
    'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5'
  ];
  function glifo(i) {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'service-glyph'); s.setAttribute('aria-hidden', 'true');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.6');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    const p = document.createElementNS(ns, 'path'); p.setAttribute('d', GLIFOS[i % GLIFOS.length]);
    s.appendChild(p);
    return s;
  }

  function renderResto() {
    const tl = document.getElementById('timeline');
    tl.replaceChildren(...perfil.experiencias.map((e) => el('li', { 'data-reveal': '' }, [
      el('span', { class: 'tl-date', text: periodo(e) }),
      el('div', null, [
        el('p', { class: 'tl-role', text: e.cargo }),
        el('p', { class: 'tl-org', text: e.empresa + ' · ' + e.local }),
        el('p', { class: 'tl-text', text: e.bullets[0].texto }),
        e.detalhes ? el('button', { type: 'button', class: 'tl-more', 'aria-expanded': 'false', 'aria-controls': 'tl-det-' + e.id }, [t('tl.mais', 'Ver mais'), el('i', { 'aria-hidden': 'true' })]) : null,
        e.detalhes ? el('div', { class: 'tl-details', id: 'tl-det-' + e.id }, [el('div', null, [el('div', { class: 'tl-groups' }, e.detalhes.map((g) => el('div', null, [
          el('h4', { text: g.grupo }),
          el('ul', { role: 'list' }, g.itens.map((it) => el('li', { text: it })))
        ])))])]) : null
      ])
    ])));
    tl.addEventListener('click', (ev) => {
      const b = ev.target.closest('.tl-more');
      if (!b) return;
      const aberto = b.getAttribute('aria-expanded') === 'true';
      b.setAttribute('aria-expanded', String(!aberto));
      b.firstChild.textContent = aberto ? t('tl.mais', 'Ver mais') : t('tl.menos', 'Ver menos');
      setTimeout(FX.recalcular, 520);
    });

    const rumo = document.getElementById('rumo-grid');
    if (rumo && perfil.estudando) {
      rumo.replaceChildren(...perfil.estudando.map((s, i) => el('article', { class: 'track', 'data-reveal': '', style: '--d:' + i }, [
        el('p', { class: 'track-status' }, [el('i', { 'aria-hidden': 'true' }), s.status]),
        el('h3', { text: s.area }),
        el('p', { class: 'track-text', text: s.texto }),
        el('ul', { class: 'track-list', role: 'list' }, s.itens.map((it) => el('li', { text: it })))
      ])));
      rumo.querySelectorAll('[data-reveal]').forEach((n) => FX.observar(n));
      const prox = document.getElementById('rumo-next');
      prox.replaceChildren(...perfil.proximos.map((p) => el('li', null, [el('span', { class: 'nx-tag', text: p.area }), el('strong', { text: p.nome }), el('span', { class: 'nx-text', text: p.texto })])));
    }
    const fill = el('span', { class: 'tl-fill', 'aria-hidden': 'true' });
    tl.parentElement.insertBefore(fill, tl);
    tl.querySelectorAll('[data-reveal]').forEach((n) => FX.observar(n));

    const srv = document.getElementById('services');
    srv.replaceChildren(...perfil.servicos.map((s, i) => el('li', { class: 'service' }, [
      glifo(i), el('h3', { text: s.nome }), el('p', { text: s.texto }), el('p', { class: 'service-price', text: t('srv.apartir', 'a partir de {preco}', { preco: I18N.preco(s.preco_brl, perfil.cambio) }) + (s.unidade === 'dashboard' ? ' ' + t('srv.pordash', 'por dashboard') : '') })
    ])));
    srv.setAttribute('data-reveal', '');
    FX.observar(srv);
    document.getElementById('services-foot').textContent = perfil.servicos_rodape;
    const wa = perfil.pessoa.whatsapp + '?text=' + encodeURIComponent(t('wa.msg', 'Olá, Wendel. Quero conversar sobre um projeto com a Ventura Analytics.'));
    const waBtn = document.getElementById('services-wa');
    waBtn.href = wa; waBtn.target = '_blank'; waBtn.rel = 'noopener';
    const emp = perfil.empresa;
    const fundada = I18N.idioma.startsWith('en-') ? emp.fundada : emp.fundada.toLowerCase();
    document.getElementById('company').textContent = emp.razao_social + ' · CNPJ ' + emp.cnpj + ' · ' + emp.regime + ' · ' + t('emp.fundada', 'fundada em') + ' ' + fundada;

    document.getElementById('edu').replaceChildren(...perfil.formacao.map((f) => el('li', null, [
      el('span', { class: 'what', text: f.titulo }), el('span', { class: 'where', text: f.instituicao }), el('span', { class: 'when', text: f.periodo })
    ])));
    document.getElementById('certs-link').textContent = t('sobre.certs', 'Ver os {n} certificados ({h} h)', { n: perfil.cursos.length, h: perfil.cursos_total_horas });

    const p = perfil.pessoa;
    const grid = document.getElementById('contact-grid');
    grid.replaceChildren(
      el('button', { type: 'button', class: 'contact-card', 'data-copy': p.email }, [el('small', { text: 'e-mail' }), el('span', { text: p.email }), el('em', { text: t('ct.copiar', 'clique para copiar') })]),
      el('a', { class: 'contact-card', href: wa, target: '_blank', rel: 'noopener' }, [el('small', { text: 'whatsapp' }), el('span', { text: p.telefone }), el('em', { text: t('ct.conversa', 'abrir conversa') })]),
      el('a', { class: 'contact-card', href: p.linkedin, target: '_blank', rel: 'noopener' }, [el('small', { text: 'linkedin' }), el('span', { text: 'in/wendelventura' }), el('em', { text: t('ct.perfil', 'abrir perfil') })]),
      el('a', { class: 'contact-card', href: p.github, target: '_blank', rel: 'noopener' }, [el('small', { text: 'github' }), el('span', { text: 'Wendel-Ventura' }), el('em', { text: t('ct.repos', 'ver repositórios') })])
    );
    grid.addEventListener('click', (e) => {
      const b = e.target.closest('[data-copy]');
      if (!b) return;
      const ok = () => FX.toast(t('toast.copiado', 'E-mail copiado:') + ' ' + b.dataset.copy);
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(b.dataset.copy).then(ok, () => { window.location.href = 'mailto:' + b.dataset.copy; });
      else window.location.href = 'mailto:' + b.dataset.copy;
    });
    document.getElementById('footer-company').textContent = 'Ventura Analytics · ' + emp.razao_social + ' · CNPJ ' + emp.cnpj;
    document.getElementById('footer-updated').textContent = t('rodape.atualizado', 'dados atualizados em {d} · feito à mão', { d: new Intl.DateTimeFormat(I18N.idioma, { dateStyle: 'medium' }).format(new Date(perfil.atualizado_em + 'T12:00:00')) });
  }

  /* ── Decisões técnicas (acordeão) ──────────────────────── */
  function decisoes() {
    document.getElementById('decisions').addEventListener('click', (e) => {
      const b = e.target.closest('button[aria-expanded]');
      if (b) b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true'));
    });
  }

  /* ── Busca rápida (Ctrl+K) ─────────────────────────────── */
  function paleta() {
    const dlg = document.getElementById('palette');
    const input = document.getElementById('palette-input');
    const lista = document.getElementById('palette-list');
    if (typeof dlg.showModal !== 'function') { document.getElementById('palette-open').hidden = true; return; }
    const itens = [
      [t('pal.curriculos', 'Currículos por área'), '#curriculos', t('pal.secao', 'seção')], [t('pal.case', 'Case Adiante'), '#case', t('pal.secao', 'seção')], [t('pal.sim', 'Simulador do painel'), '#case', t('pal.secao', 'seção')],
      [t('pal.projetos', 'Projetos e entregas'), '#projetos', t('pal.secao', 'seção')], [t('pal.trajetoria', 'Trajetória'), '#trajetoria', t('pal.secao', 'seção')], [t('pal.rumo', 'Para onde estou indo'), '#rumo', t('pal.secao', 'seção')],
      [t('pal.servicos', 'Serviços'), '#servicos', t('pal.secao', 'seção')], [t('pal.sobre', 'Sobre, formação e idiomas'), '#sobre', t('pal.secao', 'seção')],
      [t('pal.contato', 'Contato'), '#contato', t('pal.secao', 'seção')], [t('pal.certs', 'Certificados'), 'cursos.html', t('pal.pagina', 'página')]
    ].concat(perfil.areas.map((a) => [a.nome, '?area=' + a.id, t('pal.curriculo', 'currículo')]))
      .concat(perfil.areas.map((a) => ['PDF · ' + a.nome, 'curriculos/' + I18N.sufixoPdf() + 'wendel-ventura-' + a.id + '.pdf', 'download']))
      .concat(I18N.IDIOMAS.map((l) => [l.nome, 'lang:' + l.code, t('pal.idioma', 'idioma')]));
    let sel = 0, vis = itens;
    const desenhar = () => {
      const q = norm(input.value.trim());
      vis = itens.filter((i) => norm(i[0]).includes(q) || norm(i[2]).includes(q));
      sel = Math.min(sel, Math.max(vis.length - 1, 0));
      lista.replaceChildren(...vis.map((i, k) => el('li', null, [el('a', { href: i[1], role: 'option', 'aria-selected': String(k === sel) }, [el('span', { text: i[0] }), el('small', { text: i[2] })])])));
    };
    const abrir = () => { input.value = ''; sel = 0; desenhar(); dlg.showModal(); input.focus(); };
    const ir = (href) => {
      dlg.close();
      if (href.startsWith('lang:')) { I18N.trocar(href.slice(5)); return; }
      if (href === '#case' && window.Caso) { window.Caso.abrir(); return; }
      if (href.startsWith('?area=')) {
        selecionar(href.slice(6), true);
        document.getElementById('curriculos').scrollIntoView({ behavior: reduz ? 'auto' : 'smooth' });
      } else if (href.startsWith('#')) {
        document.querySelector(href).scrollIntoView({ behavior: reduz ? 'auto' : 'smooth' });
      } else window.location.href = href;
    };
    document.getElementById('palette-open').addEventListener('click', abrir);
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dlg.open ? dlg.close() : abrir(); }
    });
    input.addEventListener('input', () => { sel = 0; desenhar(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, vis.length - 1); desenhar(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); desenhar(); }
      if (e.key === 'Enter' && vis[sel]) { e.preventDefault(); ir(vis[sel][1]); }
    });
    lista.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) { e.preventDefault(); ir(a.getAttribute('href')); } });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  }

  /* ── Início ────────────────────────────────────────────── */
  /* ── Seletor de idioma (topo) ──────────────────────────── */
  function seletorIdioma() {
    const nav = document.getElementById('nav');
    const atual = I18N.IDIOMAS.find((l) => l.code === I18N.idioma);
    const caixa = el('div', { class: 'lang' });
    const btn = el('button', { type: 'button', class: 'lang-btn', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': t('lang.escolher', 'Escolher idioma') + ': ' + atual.nome }, [
      el('span', { class: 'lang-globe', 'aria-hidden': 'true' }), el('span', { text: atual.curto })
    ]);
    const menu = el('ul', { class: 'lang-menu', role: 'listbox', 'aria-label': t('lang.escolher', 'Escolher idioma') }, I18N.IDIOMAS.map((l) => el('li', null, [
      el('button', { type: 'button', role: 'option', 'aria-selected': String(l.code === I18N.idioma), lang: l.code, 'data-lang': l.code }, [
        el('span', { text: l.nome }), el('small', { text: l.moeda })
      ])
    ])));
    caixa.append(btn, menu);
    nav.insertBefore(caixa, nav.querySelector('.nav-cta'));
    const fechar = () => { caixa.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', () => {
      const aberto = caixa.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(aberto));
      if (aberto) (menu.querySelector('[aria-selected="true"]') || menu.querySelector('button')).focus();
    });
    menu.addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b) I18N.trocar(b.dataset.lang); });
    menu.addEventListener('keydown', (e) => {
      const bs = Array.from(menu.querySelectorAll('button'));
      const i = bs.indexOf(document.activeElement);
      if (e.key === 'Escape') { fechar(); btn.focus(); }
      if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
    });
    document.addEventListener('click', (e) => { if (!caixa.contains(e.target)) fechar(); });
  }

  /* ── Idiomas que falo e que trabalho por escrito ───────── */
  function renderIdiomas() {
    const box = document.getElementById('langs');
    if (!box || !perfil.idiomas) return;
    const lista = (itens) => el('ul', { role: 'list' }, itens.map((x) => el('li', null, [el('span', { text: x.nome }), el('small', { text: x.nivel })])));
    box.replaceChildren(
      el('h3', { text: t('idi.titulo', 'Idiomas') }),
      el('div', { class: 'langs-grid' }, [
        el('div', null, [el('h4', { text: t('idi.fala', 'Falo e trabalho') }), lista(perfil.idiomas.fala)]),
        el('div', null, [el('h4', { text: t('idi.escrita', 'Trabalho por escrito, com tradução') }), lista(perfil.idiomas.escrita)])
      ]),
      el('p', { class: 'langs-note', text: perfil.idiomas.nota })
    );
  }

  carregarPerfil().then((p) => {
    perfil = p;
    I18N.aplicar();
    prepararTipos();
    seletorIdioma();
    renderIdiomas();
    renderSwitch();
    ligarSkills();
    ligarModal();
    selecionar(new URLSearchParams(window.location.search).get('area') || 'geral', false);
    renderProjetos();
    renderResto();
    decisoes();
    paleta();
    FX.recalcular();
  }).catch((err) => {
    console.error(err);
    document.getElementById('sheet').replaceChildren(el('p', { style: 'padding:2rem' }, [t('erro.dados', 'Não foi possível carregar os dados do site. Abra pelo servidor local (python -m http.server) ou'), ' ', el('a', { href: 'curriculo.pdf', text: t('erro.pdf', 'baixe o currículo em PDF') }), '.']));
  });
})();
