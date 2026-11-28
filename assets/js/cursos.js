/* Galeria de certificados, gerada a partir de data/perfil.json.
   ?area=<id> abre já filtrado pelos certificados daquela versão do currículo. */
(function () {
  'use strict';
  const { carregarPerfil, montarArea, areaValida, el } = window.Perfil;
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  carregarPerfil().then((perfil) => {
    const cats = perfil.cursos_categorias;
    const grid = document.getElementById('cert-grid');
    const q = document.getElementById('cert-q');
    const barraArea = document.getElementById('cert-area');
    const barra = document.getElementById('cert-filter');
    const contador = document.getElementById('cert-count');
    const modal = document.getElementById('cert-modal');
    const pArea = new URLSearchParams(location.search).get('area');
    let area = pArea ? areaValida(perfil, pArea) : 'todas';
    let cat = 'todos';

    window.I18N && window.I18N.aplicar();
    document.getElementById('certs-lead').textContent = t('certs.lead', '{n} cursos concluídos, {h} horas no total, com o certificado original para conferir. Os nomes dos cursos aparecem como no certificado.', { n: perfil.cursos.length, h: perfil.cursos_total_horas });

    const areas = [{ id: 'todas', nome: t('certs.todas', 'Todas as áreas') }].concat(perfil.areas.filter((a) => a.id !== 'geral'));
    barraArea.replaceChildren(...areas.map((a) => el('button', { type: 'button', class: 'chip', 'data-area': a.id, 'aria-pressed': String(a.id === area), text: a.nome })));
    barra.replaceChildren(...['todos'].concat(Object.keys(cats)).map((c) => el('button', {
      type: 'button', class: 'chip', 'data-cat': c, 'aria-pressed': String(c === 'todos'), text: c === 'todos' ? t('certs.todos', 'Todos os temas') : cats[c]
    })));

    const idsArea = (id) => id === 'todas' ? null : new Set(montarArea(perfil, id).cursos.map((c) => c.id));

    const desenhar = () => {
      const termo = norm(q.value.trim());
      const permitidos = idsArea(area);
      const itens = perfil.cursos.filter((c) => (!permitidos || permitidos.has(c.id)) && (cat === 'todos' || c.categoria === cat) && norm(c.titulo).includes(termo));
      const horas = itens.reduce((s, c) => s + (c.horas || 0), 0);
      contador.textContent = itens.length + ' ' + (itens.length === 1 ? t('w.certificado', 'certificado') : t('w.certificados', 'certificados')) + ' · ' + horas + ' h';
      if (!itens.length) {
        grid.replaceChildren(el('li', { class: 'cert-count' }, [t('certs.vazio', 'Nenhum curso com esse filtro. Limpe a busca ou escolha outra área ou tema.')]));
        return;
      }
      grid.replaceChildren(...itens.map((c, i) => el('li', { 'data-reveal': '', style: '--d:' + (i % 4) }, [el('button', { type: 'button', class: 'cert', 'data-id': c.id }, [
        el('span', { class: 'frame' }, [el('img', { src: c.img, alt: '', loading: 'lazy', width: '320', height: '226' })]),
        el('span', { class: 'cert-cat', text: cats[c.categoria] }),
        el('span', { class: 'cert-title', text: c.titulo }),
        el('span', { class: 'cert-meta', text: [c.emissor.replace(/ \(.*\)/, ''), c.horas ? c.horas + ' h' : null, c.ano].filter(Boolean).join(' · ') })
      ])])));
      grid.querySelectorAll('[data-reveal]').forEach((n) => window.FX.observar(n));
    };

    barraArea.addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      area = b.dataset.area;
      barraArea.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      history.replaceState(null, '', area === 'todas' ? location.pathname : '?area=' + area);
      desenhar();
    });
    barra.addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      cat = b.dataset.cat;
      barra.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      desenhar();
    });
    q.addEventListener('input', desenhar);

    grid.addEventListener('click', (e) => {
      const b = e.target.closest('.cert');
      if (!b) return;
      const c = perfil.cursos.find((x) => x.id === b.dataset.id);
      document.getElementById('cert-modal-title').textContent = c.titulo;
      const img = document.getElementById('cert-modal-img');
      img.src = c.img; img.alt = t('cert.alt', 'Certificado do curso') + ' ' + c.titulo;
      document.getElementById('cert-modal-meta').textContent = [c.emissor, c.programa, c.horas ? c.horas + ' h' : null, c.data].filter(Boolean).join(' · ');
      document.getElementById('cert-modal-pdf').href = c.pdf;
      if (typeof modal.showModal === 'function') modal.showModal(); else window.open(c.pdf, '_blank');
    });
    modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) modal.close(); });
    desenhar();
  }).catch(() => {
    document.getElementById('cert-grid').replaceChildren(el('li', { class: 'cert-count', text: 'Não foi possível carregar a lista. Abra o site pelo servidor local (python -m http.server).' }));
  });
})();
