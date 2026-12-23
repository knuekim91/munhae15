# -*- coding: utf-8 -*-
"""
교과 문해력 학생 활동지 생성기 (기본 문해력 학습지와는 별도 파일)

원본: ../../data/subjects/<과목>-wNN.js  (앱 문항을 그대로 읽으므로 앱과 활동지가 어긋나지 않는다)
만드는 것 (이 폴더에)
  <과목이름>_N주차_DayK_활동지.docx / .pdf   (Day마다 A4 1쪽)
  <과목이름>_N주차_활동지.pdf               (5일 모음, 앱 메뉴 링크가 여는 파일)

사용법:  python generate_subject.py [--only soc1-w00.js]
PDF 변환에는 Microsoft Word, JS를 읽는 데에는 node 가 필요하다.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

import pymupdf
import generate as g
import generate_v2 as v2
from docx.shared import Pt, Cm
from docx.enum.text import WD_TAB_ALIGNMENT

SHEETS = [
    {"data": "cm1-w00.js", "subject": "공통수학1", "grade": 1, "week": 0, "topic": "첫걸음 어휘",
     "field": "수학", "units": ["다항식", "방정식과 부등식", "경우의 수와 행렬"]},
    {"data": "soc1-w00.js", "subject": "통합사회1", "grade": 1, "week": 0, "topic": "첫걸음 어휘",
     "field": "사회", "units": ["통합적 관점과 행복", "자연환경과 인간", "문화와 생활공간"]},
]


def day_tag(sheet, n):
    if n <= 3:
        return "학습%s %s" % ("①②③"[n - 1], sheet["units"][n - 1])
    return {4: "종합 점검", 5: "주간 복습"}[n]


def load_days(js_name):
    path = os.path.join(HERE, "..", "..", "data", "subjects", js_name)
    code = ("const src=require('fs').readFileSync(process.argv[1],'utf8');"
            "const f=new Function('window', src+'\\nreturn DAY_CONTENT;');"
            "process.stdout.write(JSON.stringify(f({})));")
    out = subprocess.run(["node", "-e", code, path], capture_output=True, check=True).stdout
    data = json.loads(out.decode("utf-8"))
    return [data[k] for k in sorted(data)]


def header(doc, sheet, n, intro):
    g.p(doc, "경북여상 교과 문해력  ·  %s 학생 활동지" % sheet["subject"], size=14, bold=True, color=v2.ACCENT, after=1)
    sub = doc.add_paragraph()
    g.tight(sub, 0, 2)
    sub.paragraph_format.tab_stops.add_tab_stop(Cm(17.8), WD_TAB_ALIGNMENT.RIGHT)
    g.set_run_font(sub.add_run("%d주차 · %s  —  Day %d · %s" % (sheet["week"], sheet["topic"], n, day_tag(sheet, n))),
                   size=10.5, bold=True)
    name = doc.add_paragraph()
    g.tight(name, 0, 1)
    name.alignment = 2  # 오른쪽 정렬
    g.set_run_font(name.add_run("%d학년 ＿＿반 ＿＿번  이름 ＿＿＿＿＿＿      ＿＿월 ＿＿일" % sheet["grade"]),
                   size=9.5, bold=True, color=v2.GRAY)
    g.p(doc, intro, size=8.5, color=v2.GRAY, before=1, after=3)


def writing_activity(doc, field):
    """종이 활동지에만 있는 쓰기 활동 (앱에는 없다)."""
    v2.title_line(doc, "✍ 내 말로 설명하기 — 오늘 낱말을 골라 쓰세요", size=9, before=4, after=1)
    rows = [("낱말 ① (　　　　　)", "뜻을 내 말로"),
            ("낱말 ② (　　　　　)", "뜻을 내 말로"),
            ("둘 중 한 낱말로", "%s 문장 만들기" % field)]
    table = doc.add_table(rows=len(rows), cols=2)
    table.style = "Table Grid"
    g.keep_table_together(table)
    for row, (label, hint) in zip(table.rows, rows):
        lc, wc = row.cells
        lc.width, wc.width = Cm(4.6), Cm(13.2)
        g.set_cell_shading(lc, v2.LIGHT)
        g.set_cell_margins(lc, 40, 40, 90, 60)
        g.set_cell_margins(wc, 40, 40, 90, 60)
        g.mixed_run(g.tight(lc.paragraphs[0], 0, 0), [(label, 8.3, True, None)])
        g.mixed_run(g.tight(wc.paragraphs[0], 0, 0), [(hint, 7.5, False, v2.GRAY)])
        v2.set_row_height(row, 620)


def build_day(sheet, n, d, out_path):
    doc = g.base_document()
    sec = doc.sections[0]
    sec.top_margin, sec.bottom_margin = Cm(0.7), Cm(0.5)
    header(doc, sheet, n, d["intro"])
    v2.render_extras(doc, d, "top")

    if "words" in d:
        v2.word_grid(doc, d["words"])
        v2.title_line(doc, "확인 문제 — 알맞은 말을 빈칸에 쓰세요", size=9, before=2, after=1)
        v2.checkpoint_grid(doc, d["checkpoints"])
        if d.get("confusable"):
            v2.title_line(doc, "⭐ 헷갈리기 쉬운 어휘", size=9, before=2, after=1)
            v2.confusable_box(doc, d["confusable"])
        writing_activity(doc, sheet["field"])
    else:
        for i, s in enumerate(d["sections"]):
            v2.title_line(doc, v2.num_title(i, s["title"]), before=2, after=1)
            if s["type"] == "passage":
                v2.passage_box(doc, s["body"])
                v2.choice_grid(doc, s["items"], four=True)
            elif s["type"] == "fill":
                v2.fill_grid(doc, s["items"])
            else:
                v2.choice_grid(doc, s["items"], four=False)
            v2.spacer(doc, 2)

    v2.render_extras(doc, d, "bottom")
    if d.get("quote"):
        g.quote_box(doc, d["quote"])
    g.save_with_retry(doc, out_path)


def main():
    only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
    for sheet in SHEETS:
        if only and sheet["data"] != only:
            continue
        prefix = "%s_%d주차" % (sheet["subject"], sheet["week"])
        tmp = tempfile.mkdtemp(prefix="ws_subj_")
        docs = []
        for n, d in enumerate(load_days(sheet["data"]), 1):
            path = os.path.join(tmp, "%s_Day%d_활동지.docx" % (prefix, n))
            build_day(sheet, n, d, path)
            docs.append(path)
        pages = v2.convert_pdfs(docs)
        bad = {k: c for k, c in pages.items() if c != 1}
        if bad and "--preview" not in sys.argv:
            sys.exit("1쪽이 아닌 활동지: %s (임시 폴더: %s)" % (bad, tmp))

        merged = pymupdf.open()
        for dp in docs:
            with pymupdf.open(os.path.splitext(dp)[0] + ".pdf") as one:
                merged.insert_pdf(one)
        merged.save(os.path.join(tmp, "%s_활동지.pdf" % prefix), garbage=4, deflate=True)
        merged.close()

        out = HERE
        if "--preview" in sys.argv:
            out = os.path.abspath(sys.argv[sys.argv.index("--preview") + 1])
        os.makedirs(out, exist_ok=True)
        for f in os.listdir(tmp):
            shutil.copyfile(os.path.join(tmp, f), os.path.join(out, f))
        shutil.rmtree(tmp, ignore_errors=True)
        print("OK:", prefix, pages)


if __name__ == "__main__":
    main()
