"""Gera os PDFs de currículo a partir de data/perfil.json, sem dependências externas.

Como funciona: sobe um servidor HTTP local, abre cv.html?area=<id> no Chrome (ou Edge)
em modo headless e imprime em PDF. A página de leitura do site e o PDF saem do mesmo
HTML, então o conteúdo é o mesmo. Depois confere, com pdftotext (se existir), se cada
PDF contém o resumo, os cargos e os tópicos daquela versão.

Uso (na raiz do site):
    python tools/gerar_curriculos.py                 # todas as áreas, em todos os idiomas traduzidos
    python tools/gerar_curriculos.py analytics fr    # só uma área e um idioma (combine à vontade)
    python tools/gerar_curriculos.py --verificar     # só confere os PDFs existentes

Os PDFs em português ficam em curriculos/; os outros idiomas em curriculos/<código>/.
"""
from __future__ import annotations

import functools
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import unicodedata
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAIDA = RAIZ / "curriculos"
NAVEGADORES = [
    os.environ.get("CHROME_PATH", ""),
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome", "chromium", "chromium-browser",
]


def achar_navegador() -> str:
    for c in NAVEGADORES:
        if not c:
            continue
        if Path(c).exists():
            return c
        achado = shutil.which(c)
        if achado:
            return achado
    sys.exit("Chrome/Edge não encontrado. Defina CHROME_PATH com o caminho do executável.")


class Silencioso(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):  # noqa: A002 - assinatura da classe base
        """Silencia o log de cada requisição."""


def subir_servidor() -> ThreadingHTTPServer:
    handler = functools.partial(Silencioso, directory=str(RAIZ))
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


FONTE = "pt-BR"
IDIOMAS = ["pt-BR", "pt-PT", "en-US", "en-GB", "es", "fr", "it", "ja"]


def pasta(idioma: str) -> Path:
    return SAIDA if idioma == FONTE else SAIDA / idioma


def gerar(navegador: str, porta: int, area: str, idioma: str) -> Path:
    destino_dir = pasta(idioma)
    destino_dir.mkdir(parents=True, exist_ok=True)
    destino = destino_dir / f"wendel-ventura-{area}.pdf"
    perfil_tmp = tempfile.mkdtemp(prefix="cv-chrome-")
    url = f"http://127.0.0.1:{porta}/cv.html?area={area}" + ("" if idioma == FONTE else f"&lang={idioma}")
    try:
        cmd = [
            navegador, "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
            f"--user-data-dir={perfil_tmp}", f"--lang={idioma}", "--no-pdf-header-footer", "--virtual-time-budget=10000",
            f"--print-to-pdf={destino}", url,
        ]
        subprocess.run(cmd, check=True, capture_output=True, timeout=180)
    finally:
        shutil.rmtree(perfil_tmp, ignore_errors=True)
    if not destino.exists() or destino.stat().st_size < 5000:
        sys.exit(f"Falha ao gerar {destino}.")
    return destino


def mesclar(perfil: dict, idioma: str) -> dict:
    """Mesma sobreposição que assets/js/i18n.js aplica no navegador."""
    if idioma == FONTE:
        return perfil
    arq = RAIZ / "data" / "i18n" / f"{idioma}.json"
    ov = json.loads(arq.read_text(encoding="utf-8")).get("conteudo") or {}
    p = json.loads(json.dumps(perfil))
    for k, c in p["competencias"].items():
        o = ov.get("competencias", {}).get(k, {})
        c.update({x: o[x] for x in ("nome", "itens") if x in o})
    for e in p["experiencias"]:
        o = ov.get("experiencias", {}).get(e["id"], {})
        e.update({x: o[x] for x in ("cargo", "local", "inicio", "fim") if x in o})
        for b in e["bullets"]:
            b["texto"] = o.get("bullets", {}).get(b["id"], b["texto"])
    for x in p["projetos"]:
        o = ov.get("projetos", {}).get(x["id"], {})
        x.update({k: o[k] for k in ("nome", "contexto", "descricao") if k in o})
    for x in p["areas"]:
        o = ov.get("areas", {}).get(x["id"], {})
        x.update({k: o[k] for k in ("nome", "titulo_cv", "resumo") if k in o})
    return p


def _norm(s: str) -> str:
    # Sem espaços: o pdftotext quebra linhas no meio das frases (e japonês não usa espaço).
    s = unicodedata.normalize("NFKC", s).replace("–", "-").replace("—", "-")
    return re.sub(r"\s+", "", s).lower()


def verificar(perfil: dict, area_id: str, idioma: str) -> list[str]:
    """Confere se o PDF contém o conteúdo da versão naquele idioma."""
    pdf = pasta(idioma) / f"wendel-ventura-{area_id}.pdf"
    if not pdf.exists():
        return [f"{pdf.relative_to(RAIZ)} não existe"]
    exe = shutil.which("pdftotext")
    if not exe:
        return ["pdftotext não encontrado: conferência de conteúdo pulada (instale poppler ou use o Git Bash)"]
    texto = _norm(subprocess.run([exe, "-enc", "UTF-8", str(pdf), "-"], capture_output=True, check=True).stdout.decode("utf-8"))
    area = next(a for a in perfil["areas"] if a["id"] == area_id)
    projs = {p["id"]: p for p in perfil["projetos"]}
    corte = 30 if idioma == "ja" else 70
    esperados = [perfil["pessoa"]["nome"], area["titulo_cv"], area["resumo"][:corte]]
    for e in perfil["experiencias"]:
        esperados.append(e["cargo"])
        esperados += [b["texto"][:corte] for b in e["bullets"] if area_id in b["areas"]]
    esperados += [projs[p]["nome"] for p in area["projetos"]]
    problemas = [f"faltando no PDF: {s[:50]}…" for s in esperados if _norm(s) not in texto]
    for e in perfil["experiencias"]:
        for b in e["bullets"]:
            if area_id not in b["areas"] and _norm(b["texto"][:corte]) in texto:
                problemas.append(f"tópico fora da versão: {b['id']}")
    return problemas


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    so_verificar = "--verificar" in sys.argv
    perfil = json.loads((RAIZ / "data" / "perfil.json").read_text(encoding="utf-8"))
    ids = [a["id"] for a in perfil["areas"]]
    disponiveis = [i for i in IDIOMAS if i == FONTE or (RAIZ / "data" / "i18n" / f"{i}.json").exists()]
    langs = [a for a in args if a in IDIOMAS] or disponiveis
    areas = [a for a in args if a not in IDIOMAS] or ids
    for a in areas:
        if a not in ids:
            sys.exit(f"Área ou idioma desconhecido: {a}. Áreas: {', '.join(ids)}. Idiomas: {', '.join(IDIOMAS)}")

    if not so_verificar:
        nav = achar_navegador()
        srv = subir_servidor()
        try:
            for lg in langs:
                for a in areas:
                    p = gerar(nav, srv.server_address[1], a, lg)
                    print(f"gerado  {p.relative_to(RAIZ)}  ({p.stat().st_size // 1024} KB)")
        finally:
            srv.shutdown()

    falhas = 0
    for lg in langs:
        dados = mesclar(perfil, lg)
        for a in areas:
            probs = verificar(dados, a, lg)
            if probs and probs[0].startswith("pdftotext"):
                print(probs[0])
                sys.exit(0)
            print(f"{'ok    ' if not probs else 'ERRO  '}  {lg:6} {a}")
            for pr in probs:
                print("        -", pr)
            falhas += bool(probs)
    sys.exit(1 if falhas else 0)


if __name__ == "__main__":
    main()
