"""Extrai os textos em português do site para os tradutores.

1. Marca no HTML (index.html, cursos.html, cv.html) os textos estáticos ainda sem chave:
   - elemento só com texto            -> data-i18n="chave"
   - elemento com <strong>/<b>/<kbd>  -> data-i18n-html="chave"
   - aria-label, placeholder, alt     -> data-i18n-attr="atributo|chave"
   Elementos já marcados não mudam; chaves novas continuam a numeração.
2. Lê as chamadas t('chave', 'texto') dos arquivos JS.
3. Gera data/i18n/fonte.json com tudo que precisa de tradução: ui (chave -> texto) e
   conteudo (os campos traduzíveis de data/perfil.json, pelos mesmos ids).

Uso (na raiz do site):  python tools/i18n_extrair.py
Depois, traduza fonte.json para cada idioma em data/i18n/<código>.json, mesmas chaves.
"""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PAGINAS = ["index.html", "cursos.html", "cv.html"]
JS = sorted(f for f in (RAIZ / "assets" / "js").glob("*.js") if f.name != "i18n.js")
TAGS = "h1|h2|h3|h4|h5|p|li|span|a|button|dt|dd|small|figcaption|label|title|desc|th|td|option"
NAO_TRADUZIR = {"Ventura Analytics", "Wendel", "Ventura", "Ctrl K", "Esc", "PT", "enter", "rolar"}
STACK = {"TypeScript", "NestJS 11", "Prisma 6", "PostgreSQL", "Amazon Redshift", "React 18", "Vite", "TanStack Query",
         "react-hook-form", "Zod", "Tailwind CSS", "Recharts", "Vitest", "Testing Library", "AWS Lambda", "Amazon S3",
         "Amazon Cognito", "CloudWatch", "Docker", "GitHub Actions", "n8n", "aprovar-acordo.html", "feat/renegociacao"}


def tem_letra(s: str) -> bool:
    return bool(re.search(r"[A-Za-zÀ-ÿ]", s))


def marcar(pagina: str, ui: dict, contador: list) -> str:
    caminho = RAIZ / pagina
    h = caminho.read_text(encoding="utf-8")
    prefixo = pagina.split(".")[0]

    def nova_chave() -> str:
        contador[0] += 1
        return f"{prefixo}.{contador[0]:03d}"

    # título e descrição da página
    m = re.search(r"<title>([^<]+)</title>", h)
    if m:
        ui[f"meta.title.{prefixo}"] = html.unescape(m.group(1))
    m = re.search(r'<meta name="description" content="([^"]+)"', h)
    if m:
        ui[f"meta.description.{prefixo}"] = html.unescape(m.group(1))

    def so_texto(mo: re.Match) -> str:
        tag, attrs, texto = mo.group(1), mo.group(2), mo.group(3)
        limpo = html.unescape(texto).strip()
        if "data-i18n" in attrs:
            chave = re.search(r'data-i18n="([^"]+)"', attrs)
            if chave:
                ui[chave.group(1)] = re.sub(r"\s+", " ", limpo)
            return mo.group(0)
        if not limpo or not tem_letra(limpo) or limpo in NAO_TRADUZIR or limpo in STACK or tag == "title" and "<head>" in h[: mo.start()][-400:]:
            return mo.group(0)
        chave = nova_chave()
        ui[chave] = re.sub(r"\s+", " ", limpo)
        return f'<{tag}{attrs} data-i18n="{chave}">{texto}</{tag}>'


    def com_inline(mo: re.Match) -> str:
        tag, attrs, interno = mo.group(1), mo.group(2) or "", mo.group(3)
        if "data-i18n" in attrs:
            chave = re.search(r'data-i18n-html="([^"]+)"', attrs)
            if chave:
                ui[chave.group(1)] = re.sub(r"\s+", " ", interno.strip())
            return mo.group(0)
        chave = nova_chave()
        ui[chave] = re.sub(r"\s+", " ", interno.strip())
        return f'<{tag}{attrs} data-i18n-html="{chave}">{interno}</{tag}>'

    IN = "strong|b|kbd|em"
    peca = rf"<(?:{IN})>[^<]*</(?:{IN})>"
    h = re.sub(rf"<(p|li|span|h2|h3)((?:\s[^>]*)?)>((?:[^<]|{peca})*?{peca}(?:[^<]|{peca})*)</\1>", com_inline, h)
    h = re.sub(rf"<({TAGS})((?:\s[^>]*)?)>([^<]+)</\1>", so_texto, h)

    def atributos(mo: re.Match) -> str:
        tag = mo.group(0)
        if "data-i18n-attr" in tag or tag.startswith("<html") or tag.startswith("<meta"):
            for par in re.findall(r'data-i18n-attr="([^"]+)"', tag):
                for item in par.split(";"):
                    a, k = item.split("|")
                    v = re.search(rf'\s{a}="([^"]*)"', tag)
                    if v:
                        ui[k] = html.unescape(v.group(1))
            return tag
        pares = []
        for a in ("aria-label", "placeholder", "alt"):
            v = re.search(rf'\s{a}="([^"]+)"', tag)
            if v and tem_letra(v.group(1)) and v.group(1) not in NAO_TRADUZIR:
                chave = nova_chave()
                ui[chave] = html.unescape(v.group(1))
                pares.append(f"{a}|{chave}")
        if not pares:
            return tag
        return tag[:-1].rstrip("/") + f' data-i18n-attr="{";".join(pares)}"' + (" />" if tag.endswith("/>") else ">")

    h = re.sub(r"<[a-zA-Z][^<>]*\s(?:aria-label|placeholder|alt)=\"[^\"]*\"[^<>]*>", atributos, h)
    with open(caminho, "w", encoding="utf-8", newline="\n") as f:
        f.write(h)
    return h


def chamadas_js(ui: dict) -> None:
    padrao = re.compile(r"""\bt\(\s*'([\w.\-]+)'\s*,\s*'((?:[^'\\]|\\.)*)'""")
    for f in JS:
        for chave, texto in padrao.findall(f.read_text(encoding="utf-8")):
            ui[chave] = texto.encode().decode("unicode_escape").encode("latin-1").decode("utf-8") if "\\" in texto else texto


def nos_simulador(ui: dict) -> None:
    """Os nós do simulador são traduzidos por chave dinâmica: sim.<nó>.t|s|d."""
    s = (RAIZ / "assets" / "js" / "simulador.js").read_text(encoding="utf-8")
    for no, t, sub, d in re.findall(r"(\w+):\s*\{[^}]*?t: '([^']*)', s: '([^']*)', d: '([^']*)'", s):
        ui[f"sim.{no}.t"], ui[f"sim.{no}.s"], ui[f"sim.{no}.d"] = t, sub, d


def conteudo() -> dict:
    p = json.loads((RAIZ / "data" / "perfil.json").read_text(encoding="utf-8"))
    return {
        "pessoa": {"titulo": p["pessoa"]["titulo"], "local": p["pessoa"]["local"], "idiomas": p["pessoa"]["idiomas"]},
        "empresa": {"regime": p["empresa"]["regime"], "fundada": p["empresa"]["fundada"]},
        "competencias": {k: {"nome": v["nome"], "itens": v["itens"]} for k, v in p["competencias"].items()},
        "busca": p["busca"],
        "experiencias": {e["id"]: {"cargo": e["cargo"], "local": e["local"], "inicio": e["inicio"], "fim": e["fim"],
                                   "bullets": {b["id"]: b["texto"] for b in e["bullets"]},
                                   **({"detalhes": e["detalhes"]} if e.get("detalhes") else {})} for e in p["experiencias"]},
        "projetos": {x["id"]: {k: x[k] for k in ("nome", "contexto", "descricao", "link_rotulo") if x.get(k)} for x in p["projetos"]},
        "formacao": {x["id"]: {"titulo": x["titulo"], "periodo": x["periodo"]} for x in p["formacao"]},
        "areas": {x["id"]: {"nome": x["nome"], "dica": x["dica"], "titulo_cv": x["titulo_cv"], "resumo": x["resumo"]} for x in p["areas"]},
        "cursos_categorias": p["cursos_categorias"],
        "servicos": [{"nome": s["nome"], "texto": s["texto"]} for s in p["servicos"]],
        "servicos_rodape": p["servicos_rodape"],
        "estudando": p["estudando"],
        "proximos": p["proximos"],
        "idiomas": p["idiomas"],
    }


def main() -> None:
    ui: dict = {}
    for pagina in PAGINAS:
        h = (RAIZ / pagina).read_text(encoding="utf-8")
        prefixo = pagina.split(".")[0]
        nums = [int(n) for n in re.findall(rf'"{prefixo}\.(\d+)"', h)]
        marcar(pagina, ui, [max(nums) if nums else 0])
    chamadas_js(ui)
    nos_simulador(ui)
    saida = RAIZ / "data" / "i18n" / "fonte.json"
    saida.parent.mkdir(exist_ok=True)
    saida.write_text(json.dumps({"_leia": "Gerado por tools/i18n_extrair.py. Não edite à mão: é a fonte em português para as traduções.",
                                 "ui": dict(sorted(ui.items())), "conteudo": conteudo()}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(ui)} textos de interface; fonte em {saida.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()
