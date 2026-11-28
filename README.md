# Ventura Analytics · Wendel Ventura

Portfólio e currículos por área de atuação. HTML, CSS e JavaScript vanilla, sem build e sem
dependências de runtime. Hospedado no GitHub Pages (push na `main` publica).

[Site](https://wendel-ventura.github.io/Wendel-Ventura-site/) · [LinkedIn](https://www.linkedin.com/in/wendelventura) · [GitHub](https://github.com/Wendel-Ventura)

## Estrutura

```
├── index.html            hero com seletor de área, currículos, case Adiante, projetos, trajetória, serviços, contato
├── cv.html               currículo para leitura (?area=<id>); é também a fonte dos PDFs
├── cursos.html           galeria de certificados
├── data/perfil.json      BASE ÚNICA: pessoa, experiências, projetos, formação, cursos e áreas
├── assets/css/           site.css (site e certificados) e cv.css (currículo e impressão)
├── assets/js/            dados.js (lê a base e monta cada versão), site.js (conteúdo e interação),
│                         fx.js (conciliação ao vivo no hero, decodificação, trilho, magnetismo),
│                         caso.js (janela do case com a intro do computador),
│                         simulador.js (simulador do case Adiante), cv.js, cursos.js
├── curriculos/           PDFs gerados: pt-BR na raiz, outros idiomas em curriculos/<código>/
├── data/i18n/            fonte.json (gerado) e uma tradução por idioma
├── tools/                gerar_curriculos.py, i18n_extrair.py, i18n_verificar.py
├── curriculo.pdf         currículo anterior, mantido como referência
├── certificados_img/ e certificados_pdf/
└── pictures/
```

## Rodar local

O site lê `data/perfil.json` com `fetch`, então precisa de um servidor (abrir o arquivo direto
no navegador não carrega os dados):

```bash
python -m http.server 8765
# http://localhost:8765
```

## Atualizar informações

Edite só `data/perfil.json`:

- **Fatos** ficam em `experiencias`, `formacao`, `projetos` e `cursos`. Cargo, data e resultado são
  escritos uma vez e aparecem iguais em todas as versões.
- **Cada tópico de experiência** tem `areas`: a lista de versões em que ele aparece.
- **Cada área** em `areas` define título do currículo, resumo, grupos de competência (`competencias`),
  projetos que comprovam (`projetos`) e cursos (por categoria ou id).
- Os empregos aparecem sempre em ordem cronológica inversa e todos estão em todas as versões, para
  não abrir lacuna. Os que não se relacionam com a área aparecem só com cargo e período.
- Para criar uma área nova, adicione um objeto em `areas` e inclua o id dela no `areas` dos tópicos.

Depois de editar CSS ou JS, troque o `?v=` nos `<link>`/`<script>` dos HTML para evitar cache antigo.

## Gerar os PDFs

Precisa de Chrome ou Edge instalado (nenhuma biblioteca Python extra):

```bash
python tools/gerar_curriculos.py              # todas as áreas
python tools/gerar_curriculos.py analytics    # uma área
python tools/gerar_curriculos.py --verificar  # só confere os PDFs existentes
```

O script imprime `cv.html?area=<id>` em PDF com o Chrome headless e confere, com `pdftotext`
(vem no Git Bash), se cada PDF tem o resumo, todos os cargos, os tópicos e os projetos da versão e
nenhum tópico de outra versão. Sai com código 1 se algo não bater. Gere os PDFs de novo sempre que
mudar o `perfil.json`.

Os PDFs são de coluna única, com texto selecionável e títulos padrão (Resumo, Competências,
Experiência, Projetos, Formação, Cursos, Idiomas), o formato que sistemas de recrutamento leem melhor.

## Idiomas e moeda

O site existe em pt-BR (fonte), pt-PT, en-US, en-GB, es, fr, it e ja. O visitante escolhe no seletor do
topo; a escolha fica salva no navegador e também funciona por link (`?lang=fr`).

- **Fonte:** o português está no HTML (marcado com `data-i18n`) e em `data/perfil.json`.
- **Traduções:** `data/i18n/<código>.json`, com `ui` (textos da interface) e `conteudo` (sobreposição do
  `perfil.json` pelos mesmos ids).
- **Moeda:** real no pt-BR; euro em pt-PT, en-GB, es, fr e it; dólar em en-US e ja. Em espanhol, francês
  e italiano lidos de fora da Europa (pelo idioma do navegador), dólar. Os preços ficam em real em
  `servicos[].preco_brl` e são convertidos pela cotação em `cambio` (arredondados para cima, de 50 em 50).

Fluxo ao mudar textos:

```bash
python tools/i18n_extrair.py      # marca textos novos no HTML e gera data/i18n/fonte.json
# traduza os campos novos em cada data/i18n/<código>.json (mesmas chaves)
python tools/i18n_verificar.py    # confere chaves, estrutura, {marcadores} e tags em todos os idiomas
python tools/gerar_curriculos.py  # gera e confere os PDFs de todos os idiomas
```

No JavaScript, todo texto visível passa por `t('chave', 'texto em português')`.

## Interação, acessibilidade e movimento

- Hero com conciliação simulada entre três fontes (canvas). Pausa fora da tela e com a aba oculta.
- Seletor de área com prévia, folha do currículo que se reimprime e destaque por competência
  (o mapa de termos fica em `busca`, no `perfil.json`).
- O case Adiante abre em janela própria por "Ler case" (em Projetos, no menu ou em `#case`), com uma
  intro de computador que dá zoom na tela. Na segunda abertura vai direto. O simulador mostra sucesso,
  clique duplo barrado pela trava e acesso negado; é ilustrativo.
- Trajetória com "Ver mais" (campo `detalhes` de cada experiência) e seção "Para onde estou indo"
  (campos `estudando` e `proximos`), que também aparece nos PDFs como "Estudos em andamento".
- Teclado em tudo (setas no seletor, `Ctrl+K` abre a busca rápida), foco visível e
  `prefers-reduced-motion` respeitado: sem animação, com o conteúdo todo visível.
- `cursos.html?area=<id>` abre os certificados filtrados pela área.

---

Ventura Analytics · Wendel Ventura de Almeida LTDA · CNPJ 62.476.111/0001-26
