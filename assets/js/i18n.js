/* Idiomas e moeda. O português do Brasil é a fonte: está no HTML e em data/perfil.json.
   Os outros idiomas ficam em data/i18n/<código>.json, com:
     ui        textos da interface (chave -> texto), usados pelo HTML (data-i18n) e pelo JS (t())
     conteudo  sobreposição de data/perfil.json, pelos mesmos ids
   Moeda: real no pt-BR; euro em português de Portugal e idiomas europeus; dólar no resto. */
(function (global) {
  'use strict';

  const IDIOMAS = [
    { code: 'pt-BR', nome: 'Português (Brasil)', curto: 'PT', moeda: 'BRL' },
    { code: 'pt-PT', nome: 'Português (Portugal)', curto: 'PT-PT', moeda: 'EUR' },
    { code: 'en-US', nome: 'English (US)', curto: 'EN', moeda: 'USD' },
    { code: 'en-GB', nome: 'English (UK)', curto: 'EN-GB', moeda: 'EUR' },
    { code: 'es', nome: 'Español', curto: 'ES', moeda: 'EUR' },
    { code: 'fr', nome: 'Français', curto: 'FR', moeda: 'EUR' },
    { code: 'it', nome: 'Italiano', curto: 'IT', moeda: 'EUR' },
    { code: 'ja', nome: '日本語', curto: 'JA', moeda: 'USD' }
  ];
  const FONTE = 'pt-BR';
  // Países da Europa (para espanhol e francês lidos fora da Europa usarem dólar).
  const EUROPA = 'AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GI GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM UA VA XK'.split(' ');

  const estado = { idioma: FONTE, moeda: 'BRL', ui: {}, conteudo: null };
  let pronto = null;

  function porCodigo(c) { return IDIOMAS.find((i) => i.code === c); }

  function escolher() {
    const q = new URLSearchParams(location.search).get('lang');
    if (q && porCodigo(q)) return q;
    try { const s = localStorage.getItem('idioma'); if (s && porCodigo(s)) return s; } catch (e) { /* sem armazenamento */ }
    const nav = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || FONTE]);
    for (const l of nav) {
      if (porCodigo(l)) return l;
      const base = l.split('-')[0];
      if (base === 'pt') return /-(PT|AO|MZ)$/i.test(l) ? 'pt-PT' : 'pt-BR';
      if (base === 'en') return /-(GB|IE)$/i.test(l) ? 'en-GB' : 'en-US';
      const achou = IDIOMAS.find((i) => i.code === base);
      if (achou) return achou.code;
    }
    return FONTE;
  }

  function moedaPara(code) {
    const info = porCodigo(code);
    if (code === 'es' || code === 'fr' || code === 'it') {
      const regiao = ((navigator.language || '').split('-')[1] || '').toUpperCase();
      const mesmaLingua = (navigator.language || '').split('-')[0] === code;
      if (mesmaLingua && regiao && EUROPA.indexOf(regiao) === -1) return 'USD';
    }
    return info ? info.moeda : 'BRL';
  }

  function carregar() {
    if (pronto) return pronto;
    estado.idioma = escolher();
    // Links com ?lang também definem a preferência para navegar entre as páginas.
    if (porCodigo(new URLSearchParams(location.search).get('lang'))) {
      try { localStorage.setItem('idioma', estado.idioma); } catch (e) { /* sem armazenamento */ }
    }
    estado.moeda = moedaPara(estado.idioma);
    document.documentElement.lang = estado.idioma;
    if (estado.idioma === FONTE) { pronto = Promise.resolve(estado); return pronto; }
    pronto = fetch('data/i18n/' + estado.idioma + '.json', { cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((j) => { estado.ui = j.ui || {}; estado.conteudo = j.conteudo || null; return estado; })
      .catch((err) => {
        console.warn('Tradução indisponível (' + estado.idioma + '), mantendo português.', err);
        estado.idioma = FONTE; estado.moeda = 'BRL'; document.documentElement.lang = FONTE;
        return estado;
      });
    return pronto;
  }

  // t('chave', 'texto em português', { n: 3 }) -> texto no idioma atual
  function t(chave, padrao, vars) {
    let s = (estado.ui && estado.ui[chave] != null) ? estado.ui[chave] : padrao;
    if (s == null) s = chave;
    if (vars) Object.keys(vars).forEach((k) => { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  // Aplica traduções aos elementos marcados no HTML.
  function aplicar(raiz) {
    if (estado.idioma === FONTE) return;
    const r = raiz || document;
    r.querySelectorAll('[data-i18n]').forEach((el) => { const v = estado.ui[el.dataset.i18n]; if (v != null) el.textContent = v; });
    r.querySelectorAll('[data-i18n-html]').forEach((el) => { const v = estado.ui[el.dataset.i18nHtml]; if (v != null) el.innerHTML = sanear(v); });
    r.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      el.dataset.i18nAttr.split(';').forEach((par) => {
        const [attr, chave] = par.split('|');
        const v = estado.ui[chave];
        if (attr && v != null) el.setAttribute(attr, v);
      });
    });
    const pagina = ((location.pathname.split('/').pop() || 'index.html').split('.')[0]) || 'index';
    const tit = estado.ui['meta.title.' + pagina]; if (tit) document.title = tit;
    const desc = estado.ui['meta.description.' + pagina]; if (desc) { const m = document.querySelector('meta[name="description"]'); if (m) m.setAttribute('content', desc); }
  }
  // Só permite as marcações inline usadas no texto-fonte.
  function sanear(html) {
    return String(html).replace(/<(?!\/?(strong|b|em|kbd|br)\b)[^>]*>/gi, '');
  }

  // Sobrepõe o conteúdo traduzido em data/perfil.json, pelos mesmos ids.
  function mesclar(perfil) {
    const ov = estado.conteudo;
    if (!ov) return perfil;
    const p = JSON.parse(JSON.stringify(perfil));
    const copiar = (alvo, fonte, campos) => campos.forEach((c) => { if (fonte && fonte[c] != null) alvo[c] = fonte[c]; });
    if (ov.pessoa) copiar(p.pessoa, ov.pessoa, ['titulo', 'local', 'idiomas']);
    if (ov.empresa) copiar(p.empresa, ov.empresa, ['regime', 'fundada']);
    if (ov.competencias) Object.keys(p.competencias).forEach((k) => {
      const o = ov.competencias[k]; if (!o) return;
      const orig = p.competencias[k].itens.slice();
      copiar(p.competencias[k], o, ['nome', 'itens']);
      // termos de busca seguem o item original
      p.competencias[k].itens.forEach((it, i) => { if (ov.busca && ov.busca[orig[i]]) p.busca[it] = ov.busca[orig[i]]; else if (p.busca[orig[i]]) p.busca[it] = p.busca[orig[i]]; });
    });
    p.experiencias.forEach((e) => {
      const o = ov.experiencias && ov.experiencias[e.id]; if (!o) return;
      copiar(e, o, ['cargo', 'local', 'inicio', 'fim', 'detalhes']);
      if (o.bullets) e.bullets.forEach((b) => { if (o.bullets[b.id]) b.texto = o.bullets[b.id]; });
    });
    p.projetos.forEach((x) => { const o = ov.projetos && ov.projetos[x.id]; if (o) copiar(x, o, ['nome', 'contexto', 'descricao', 'link_rotulo']); });
    p.formacao.forEach((x) => { const o = ov.formacao && ov.formacao[x.id]; if (o) copiar(x, o, ['titulo', 'periodo', 'instituicao']); });
    p.areas.forEach((x) => { const o = ov.areas && ov.areas[x.id]; if (o) copiar(x, o, ['nome', 'dica', 'titulo_cv', 'resumo']); });
    if (ov.cursos_categorias) Object.assign(p.cursos_categorias, ov.cursos_categorias);
    ['servicos', 'estudando', 'proximos'].forEach((k) => {
      if (Array.isArray(ov[k])) p[k] = p[k].map((x, i) => Object.assign({}, x, ov[k][i] || {}));
    });
    if (ov.servicos_rodape) p.servicos_rodape = ov.servicos_rodape;
    if (ov.idiomas) p.idiomas = ov.idiomas;
    return p;
  }

  // Preço "a partir de": base em real, convertido pela cotação guardada na base e arredondado para cima.
  function preco(brl, cambio) {
    const moeda = estado.moeda;
    let v = brl;
    if (moeda !== 'BRL' && cambio && cambio[moeda]) v = Math.ceil((brl / cambio[moeda]) / 50) * 50;
    return new Intl.NumberFormat(estado.idioma, { style: 'currency', currency: moeda, maximumFractionDigits: 0 }).format(v);
  }

  function trocar(code) {
    if (!porCodigo(code) || code === estado.idioma) return;
    try { localStorage.setItem('idioma', code); } catch (e) { /* sem armazenamento */ }
    const url = new URL(location.href);
    if (code === FONTE) url.searchParams.delete('lang'); else url.searchParams.set('lang', code);
    location.href = url.toString();
  }

  global.I18N = {
    IDIOMAS, FONTE, carregar, t, aplicar, mesclar, preco, trocar,
    get idioma() { return estado.idioma; },
    get moeda() { return estado.moeda; },
    sufixoPdf() { return estado.idioma === FONTE ? '' : estado.idioma + '/'; }
  };
  global.t = t;
})(window);
