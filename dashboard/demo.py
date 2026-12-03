#!/usr/bin/env python3
"""Run the whole pipeline end to end on the bundled demo data.

    python demo.py

It does what the scheduled routine did every day, minus the parts that need
the company's systems (downloading spreadsheets, Power BI and Prophix exports,
publishing over SSH):

  1. build the dashboard (build.py)          -> saida/Dashboard_*.html
  2. build the weekly deck (ppt/deck.js)     -> ppt/Weekly_Report_*.pptx
  3. build the recruiting report (drh/report_rs.js)
  4. embed both .pptx files and build again  (the download buttons need them)
  5. build the HR-only cut (build.py --so-aba drh)
  6. build the weekly e-mail (report/gerar_briefing.js --infografico --embutir)

Everything in dados/ is fictitious. See ../README.md.
"""
import base64
import pathlib
import shutil
import subprocess
import sys

RAIZ = pathlib.Path(__file__).resolve().parent
PY = sys.executable


def run(*cmd, cwd=RAIZ):
    print("$", " ".join(str(c) for c in cmd))
    subprocess.run([str(c) for c in cmd], cwd=cwd, check=True)


def embed(pptx_glob, folder, b64_name, name_file=None):
    found = sorted((RAIZ / folder).glob(pptx_glob))
    if not found:
        print("   (no %s found, skipping)" % pptx_glob)
        return
    pptx = found[-1]
    run(PY, "ppt/poppins.py", pptx)
    (RAIZ / folder / b64_name).write_text(
        base64.b64encode(pptx.read_bytes()).decode("ascii"), encoding="utf-8")
    if name_file:
        (RAIZ / folder / name_file).write_text(pptx.name, encoding="utf-8")


def main():
    run(PY, "build.py")
    run("node", "deck.js", cwd=RAIZ / "ppt")
    embed("Weekly_Report_*.pptx", "ppt", "pptx_b64.txt", "pptx_nome.txt")
    run("node", "drh/report_rs.js")
    embed("Relatorio_Vagas_RS_*.pptx", "drh", "rs_b64.txt", "rs_nome.txt")
    run(PY, "build.py")
    run(PY, "build.py", "--so-aba", "drh")
    run("node", "report/gerar_briefing.js", "--infografico", "--embutir")
    # the copies GitHub Pages serves (docs/ is the Pages folder)
    docs = RAIZ.parent / "docs"
    shutil.copyfile(RAIZ / "saida" / "Dashboard_Executivo_Demo.html", docs / "index.html")
    email = sorted((RAIZ / "report" / "saida").glob("briefing_*_infografico.html"))[-1]
    shutil.copyfile(email, docs / "email.html")
    print("\nOpen saida/Dashboard_Executivo_Demo.html in a browser "
          "(also copied to docs/index.html, the GitHub Pages site).")


if __name__ == "__main__":
    main()
