/* Página de leitura do currículo. É também a fonte dos PDFs (tools/gerar_curriculos.py
   imprime esta página com o Chrome), então site, leitura e PDF mostram o mesmo conteúdo. */
(function () {
  'use strict';
  const { carregarPerfil, montarArea, areaValida, el, periodo } = window.Perfil;
  const TIPOS = {};

  function render(perfil, id) {
    Object.assign(TIPOS, { profissional: t('tipo.profissional', 'Profissional'), freelance: t('tipo.freelance', 'Freelance'), pessoal: t('tipo.pessoal', 'Produto próprio'), estudo: t('tipo.estudo', 'Projeto de curso') });
    const v = montarArea(perfil, id);
    const p = v.pessoa;
    document.title = p.nome + ' - ' + t('pdf.curriculo', 'Currículo') + ' - ' + v.area.nome;
    document.getElementById('pdf-link').href = v.pdf;
    document.getElementById('pdf-link').setAttribute('download', 'Wendel-Ventura-' + v.area.id + '.pdf');

    const contato = [p.local, p.telefone, p.email, p.linkedin.replace('https://www.', ''), p.github.replace('https://', '')];
    const blocos = [
      el('header', null, [
        el('h1', { text: p.nome }),
        el('p', { class: 'cv-title', text: v.area.titulo_cv }),
        el('p', { class: 'contact' }, contato.map((c) => el('span', { text: c })))
      ]),
      el('h2', { text: t('pdf.resumo', 'Resumo profissional') }),
      el('p', { class: 'summary', text: v.area.resumo }),
      el('h2', { text: t('pdf.competencias', 'Competências') }),
      el('ul', { class: 'skills' }, v.competencias.map((c) => el('li', null, [el('strong', { text: c.nome + ': ' }), c.itens.join(', ')]))),
      el('h2', { text: t('pdf.experiencia', 'Experiência profissional') })
    ];
    v.experiencias.forEach((e) => {
      blocos.push(el('section', { class: 'job' }, [
        el('div', { class: 'job-head' }, [
          el('span', { class: 'job-title', text: e.empresa + ' | ' + e.cargo }),
          el('span', { class: 'job-meta', text: e.local + ' | ' + periodo(e) })
        ]),
        e.bullets.length ? el('ul', null, e.bullets.map((b) => el('li', { text: b.texto }))) : null
      ]));
    });
    blocos.push(el('h2', { text: t('pdf.projetos', 'Projetos relevantes') }));
    v.projetos.forEach((pr) => {
      const link = pr.link && pr.link.startsWith('http') ? ' ' + pr.link.replace('https://', '') : '';
      blocos.push(el('div', { class: 'proj' }, [
        el('p', null, [el('span', { class: 'proj-name', text: pr.nome }), el('span', { class: 'small', text: ' | ' + TIPOS[pr.tipo] + ', ' + pr.contexto })]),
        el('p', { text: pr.descricao + ' ' + t('pdf.tecnologias', 'Tecnologias:') + ' ' + pr.stack.join(', ') + '.' + link })
      ]));
    });
    blocos.push(el('h2', { text: t('pdf.formacao', 'Formação') }));
    blocos.push(el('ul', { class: 'skills' }, v.formacao.map((f) => el('li', { text: f.titulo + ' | ' + f.instituicao + (f.periodo ? ' | ' + f.periodo : '') }))));
    if (v.cursos.length) {
      blocos.push(el('h2', { text: t('pdf.cursos', 'Cursos e certificações') }));
      const porEmissor = {};
      v.cursos.forEach((c) => {
        const k = c.emissor + (c.programa ? ', ' + t('pdf.programa', 'programa') + ' ' + c.programa : '');
        (porEmissor[k] = porEmissor[k] || []).push(c.titulo + (c.ano ? ' (' + c.ano + (c.horas ? ', ' + c.horas + ' h' : '') + ')' : ''));
      });
      blocos.push(el('ul', { class: 'skills' }, Object.keys(porEmissor).map((k) => el('li', null, [el('strong', { text: k + ': ' }), porEmissor[k].join('; ') + '.']))));
    }
    if (perfil.estudando && perfil.estudando.length) {
      blocos.push(el('h2', { text: t('pdf.estudos', 'Estudos em andamento') }));
      blocos.push(el('ul', { class: 'skills' }, perfil.estudando.map((s) => el('li', null, [el('strong', { text: s.area + ': ' }), s.itens.join('; ') + '.']))));
    }
    blocos.push(el('h2', { text: t('pdf.idiomas', 'Idiomas') }));
    blocos.push(el('p', { text: p.idiomas }));
    blocos.push(el('p', { class: 'footer-note', text: t('pdf.versao', 'Versão') + ': ' + v.area.nome + '. ' + t('pdf.outras', 'Outras versões e projetos em') + ' wendel-ventura.github.io/Wendel-Ventura-site' }));
    document.getElementById('cv').replaceChildren(...blocos);
    document.documentElement.setAttribute('data-ready', v.area.id);
  }

  carregarPerfil().then((perfil) => {
    if (window.I18N) window.I18N.aplicar();
    const sel = document.getElementById('area-select');
    perfil.areas.forEach((a) => sel.appendChild(el('option', { value: a.id, text: a.nome })));
    let id = areaValida(perfil, new URLSearchParams(location.search).get('area') || 'geral');
    sel.value = id;
    render(perfil, id);
    const qs = () => '?area=' + id + (window.I18N && window.I18N.idioma !== window.I18N.FONTE ? '&lang=' + window.I18N.idioma : '');
    sel.addEventListener('change', () => {
      id = sel.value;
      history.replaceState(null, '', qs());
      render(perfil, id);
    });
    const ls = document.getElementById('lang-select');
    if (ls && window.I18N) {
      window.I18N.IDIOMAS.forEach((l) => ls.appendChild(el('option', { value: l.code, lang: l.code, text: l.nome })));
      ls.value = window.I18N.idioma;
      ls.addEventListener('change', () => window.I18N.trocar(ls.value));
    }
  }).catch((err) => {
    document.getElementById('cv').replaceChildren(el('p', { text: 'Não foi possível carregar data/perfil.json. Abra pelo servidor local: python -m http.server. Detalhe: ' + err.message }));
  });
})();
