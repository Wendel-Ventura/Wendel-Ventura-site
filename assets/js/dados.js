/* Leitura da base única (data/perfil.json) e montagem de cada versão de currículo.
   Usado pelo site, pela página de leitura (cv.html) e, através dela, pelos PDFs.
   Uma versão só seleciona, ordena e destaca fatos; o texto nunca muda entre áreas. */
(function (global) {
  'use strict';

  let cache = null;

  function carregarPerfil() {
    if (!cache) {
      const idioma = global.I18N ? global.I18N.carregar() : Promise.resolve();
      cache = Promise.all([fetch('data/perfil.json', { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error('Não foi possível ler data/perfil.json (HTTP ' + r.status + ').');
        return r.json();
      }), idioma]).then(function (res) {
        return global.I18N ? global.I18N.mesclar(res[0]) : res[0];
      });
    }
    return cache;
  }

  function porId(lista) {
    const m = {};
    lista.forEach(function (x) { m[x.id] = x; });
    return m;
  }

  function areaValida(perfil, id) {
    return perfil.areas.some(function (a) { return a.id === id; }) ? id : 'geral';
  }

  function montarArea(perfil, areaId) {
    const area = perfil.areas.find(function (a) { return a.id === areaId; }) || perfil.areas[0];
    const projs = porId(perfil.projetos);

    // Empregos sempre em ordem cronológica inversa (padrão de recrutamento e ATS), todos
    // presentes para não abrir lacuna. A área escolhe só quais tópicos de cada um aparecem.
    const experiencias = perfil.experiencias.map(function (e) {
      const bullets = e.bullets.filter(function (b) { return b.areas.indexOf(area.id) !== -1; });
      return Object.assign({}, e, { bullets: bullets });
    });

    const projetos = area.projetos.map(function (id) {
      if (!projs[id]) throw new Error('Projeto inexistente na área ' + area.id + ': ' + id);
      return projs[id];
    });

    const competencias = area.competencias.map(function (id) {
      return Object.assign({ id: id }, perfil.competencias[id]);
    });

    const regra = area.cursos || { categorias: [], incluir: [] };
    const cursos = perfil.cursos.filter(function (c) {
      return regra.categorias.indexOf(c.categoria) !== -1 || regra.incluir.indexOf(c.id) !== -1;
    });

    return {
      area: area,
      pessoa: perfil.pessoa,
      empresa: perfil.empresa,
      experiencias: experiencias,
      projetos: projetos,
      competencias: competencias,
      cursos: cursos,
      formacao: perfil.formacao,
      pdf: 'curriculos/' + (global.I18N ? global.I18N.sufixoPdf() : '') + 'wendel-ventura-' + area.id + '.pdf'
    };
  }

  function el(tag, attrs, filhos) {
    const n = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        const v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'text') n.textContent = v;
        else if (k === 'class') n.className = v;
        else n.setAttribute(k, v === true ? '' : v);
      });
    }
    (filhos || []).forEach(function (f) {
      if (f === null || f === undefined) return;
      n.appendChild(typeof f === 'string' ? document.createTextNode(f) : f);
    });
    return n;
  }

  function periodo(e) { return e.inicio + ' – ' + e.fim; }

  global.Perfil = { carregarPerfil: carregarPerfil, montarArea: montarArea, areaValida: areaValida, el: el, periodo: periodo };
})(window);
