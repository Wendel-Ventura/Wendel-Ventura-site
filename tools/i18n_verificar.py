"""Confere as traduções em data/i18n/<código>.json contra data/i18n/fonte.json.

Verifica: JSON válido, mesmas chaves de interface, mesma estrutura de conteúdo (chaves e
tamanho das listas), marcadores {x} preservados, tags <strong>/<b>/<kbd> preservadas e
textos que ficaram idênticos ao português (possível esquecimento).

Uso:  python tools/i18n_verificar.py            (todos os idiomas)
      python tools/i18n_verificar.py fr ja      (só alguns)
Sai com código 1 se houver erro.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PASTA = RAIZ / "data" / "i18n"
IDIOMAS = ["pt-PT", "en-US", "en-GB", "es", "fr", "it", "ja"]
MARC = re.compile(r"\{\w+\}")
TAG = re.compile(r"</?(?:strong|b|kbd|em)>")


def comparar(fonte, alvo, caminho, erros, iguais):
    if isinstance(fonte, dict):
        if not isinstance(alvo, dict):
            erros.append(f"{caminho}: esperado objeto")
            return
        for k in fonte:
            if k not in alvo:
                erros.append(f"{caminho}.{k}: faltando")
            else:
                comparar(fonte[k], alvo[k], f"{caminho}.{k}", erros, iguais)
        for k in alvo:
            if k not in fonte:
                erros.append(f"{caminho}.{k}: chave a mais")
    elif isinstance(fonte, list):
        if not isinstance(alvo, list) or len(alvo) != len(fonte):
            erros.append(f"{caminho}: lista com tamanho diferente")
            return
        for i, (a, b) in enumerate(zip(fonte, alvo)):
            comparar(a, b, f"{caminho}[{i}]", erros, iguais)
    elif isinstance(fonte, str):
        if not fonte.strip():
            return
        if not isinstance(alvo, str) or not alvo.strip():
            erros.append(f"{caminho}: texto vazio")
            return
        if sorted(MARC.findall(fonte)) != sorted(MARC.findall(alvo)):
            erros.append(f"{caminho}: marcadores diferentes {MARC.findall(fonte)} -> {MARC.findall(alvo)}")
        if len(TAG.findall(fonte)) != len(TAG.findall(alvo)):
            erros.append(f"{caminho}: tags diferentes")
        if alvo == fonte and len(fonte) > 24 and re.search(r"[a-zà-ú]{4,} [a-zà-ú]{4,}", fonte):
            iguais.append(caminho)


def main() -> None:
    fonte = json.loads((PASTA / "fonte.json").read_text(encoding="utf-8"))
    alvo_idiomas = sys.argv[1:] or IDIOMAS
    falhou = False
    for code in alvo_idiomas:
        arq = PASTA / f"{code}.json"
        if not arq.exists():
            print(f"{code}: arquivo não existe")
            falhou = True
            continue
        try:
            dados = json.loads(arq.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            print(f"{code}: JSON inválido: {e}")
            falhou = True
            continue
        erros, iguais = [], []
        comparar(fonte["ui"], dados.get("ui", {}), "ui", erros, iguais)
        comparar(fonte["conteudo"], dados.get("conteudo", {}), "conteudo", erros, iguais)
        # termos de busca podem ser listas de tamanhos diferentes
        erros = [e for e in erros if not e.startswith("conteudo.busca.") or "faltando" in e or "a mais" in e]
        print(f"{code}: {'ok' if not erros else str(len(erros)) + ' erro(s)'}" + (f", {len(iguais)} texto(s) idêntico(s) ao português" if iguais else ""))
        for e in erros[:30]:
            print("   -", e)
        for c in iguais[:15]:
            print("   ? igual:", c)
        falhou = falhou or bool(erros)
    sys.exit(1 if falhou else 0)


if __name__ == "__main__":
    main()
