from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from pathlib import Path

from docx import Document

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "source"
OUT_JS = ROOT / "site" / "data" / "questions.js"
OUT_JSON = ROOT / "tools" / "questions.audit.json"

CHAPTERS = {
    1: ("毛泽东思想及其历史地位", "毛泽东思想的形成发展、主要内容、活的灵魂与历史地位"),
    2: ("新民主主义革命理论", "新民主主义革命的总路线、基本纲领、发展道路与三大法宝"),
    3: ("社会主义改造理论", "从新民主主义到社会主义的转变、社会主义改造道路与历史经验"),
    4: ("社会主义建设道路初步探索的理论成果", "初步探索的重要理论成果、意义与经验教训"),
    5: ("中国特色社会主义理论体系的形成发展", "中国特色社会主义理论体系的时代背景、形成过程与主要内容"),
    6: ("邓小平理论", "邓小平理论的首要基本理论问题、主要内容与历史地位"),
    7: ("“三个代表”重要思想", "“三个代表”重要思想的形成、核心观点与历史地位"),
    8: ("科学发展观", "科学发展观的形成、科学内涵、主要内容与历史地位"),
}
CN_NUM = {c: i for i, c in enumerate("一二三四五六七八九十", 1)}
SECTION_RE = re.compile(r"^([一二三四五六七八九十]+)[、.．]\s*(单选题|多选题|判断题)")
QUESTION_RE = re.compile(r"^(\d+)\s*[.、．]\s*(.*)$")
ANSWER_GROUP_RE = re.compile(r"[\(（]\s*([A-Da-d](?:[\s、,，]*[A-Da-d])*)\s*[\)）]")

# Obvious source typos / broken punctuation that were checked manually against
# the original DOCX content. Answers are never changed here.
TEXT_FIXES: dict[str, list[tuple[str, str, str]]] = {
    "c1-s02": [("stem", "....", "……")],
    "c1-s07": [("stem", "指导照想", "指导思想")],
    "c1-s19": [
        ("stem", "其兴也淳焉", "其兴也勃焉"),
        ("stem", "一人一家，一团体，一地方", "一人、一家、一团体、一地方"),
        ("stem", "毛泽东说:我们已经找至新路", "毛泽东说：我们已经找到新路"),
    ],
    "c1-m12": [("stem", "之一一实事求是", "之一——实事求是")],
    "c1-m14": [("stem", "毛泽东思想在（）。", "毛泽东思想（）。")],
    "c1-m15": [("stem", "新境界。不断开辟马克思主义中国化时代化新境界。", "新境界。")],
    "c2-m07": [("optionA", "“毕其功于一役””", "“毕其功于一役”")],
    "c3-s20": [("optionD", "思想基本原则", "四项基本原则")],
    "c3-m08": [
        ("optionA", "和平地实现了和平关系的深刻变革", "和平地实现了生产关系的深刻变革"),
        ("optionB", "由低级到高级逐步过渡的形势", "由低级到高级逐步过渡的形式"),
    ],
    "c4-s02": [("optionD", "人艮", "人民")],
    "c4-m08": [("optionD", "社会主义主义革命", "社会主义革命")],
    "c5-m01": [("optionA", "盲目求和急于过渡", "盲目求纯和急于过渡")],
    "c5-m06": [("stem", "提出“贯彻’三个代表’重要思想，（）。", "提出“贯彻‘三个代表’重要思想，（）”。")],
    "c6-s03": [("stem", "（）邓小平第一次", "（），邓小平第一次")],
    "c6-s04": [("optionB", "《解放思想实事求是，团结一致向前看》", "《解放思想，实事求是，团结一致向前看》")],
    "c6-s06": [("stem", "党十二届三中全会", "党的十二届三中全会")],
    "c6-s07": [
        ("optionA", "党十一届三中全会公报", "党的十一届三中全会公报"),
        ("optionC", "党十五大报告", "党的十五大报告"),
    ],
    "c6-s12": [
        ("optionA", "党十三大报告", "党的十三大报告"),
        ("optionC", "党十五大报告", "党的十五大报告"),
    ],
    "c6-s13": [("optionC", "解放思想，实事求是思想路线", "解放思想、实事求是的思想路线")],
    "c6-s14": [("optionB", "《解放思想，实事求，团结一致向前看》", "《解放思想，实事求是，团结一致向前看》")],
    "c6-s17": [("stem", "指是", "指的是")],
    "c6-s20": [("optionB", "科学兴国战略", "科教兴国战略")],
    "c6-s23": [("optionD", "党的十三", "党的十三大")],
    "c6-m02": [("stem", "一是（），一是（）。”", "一是（），一是（）。")],
    "c6-m06": [("stem", "社会主义本质是：（）”", "社会主义本质是（）。”")],
    "c6-m09": [("optionD", "“一国两制””", "“一国两制”")],
    "c7-s02": [("stem", "逻辑起点（）", "逻辑起点是（）")],
    "c7-s06": [
        (
            "stem",
            "“三个代表”重要思想是有机联系科学体系，“贯彻‘三个代表’要求，本质在（）",
            "“三个代表”重要思想是有机联系的科学体系，贯彻“三个代表”要求，本质在（）",
        )
    ],
    "c7-s13": [("stem", "市场经体制", "市场经济体制")],
    "c7-s15": [("stem", "社会主义(初级阶段)基本经济制度是（）", "社会主义初级阶段基本经济制度是（）")],
    "c7-m02": [("stem", "强调:“三个代表”", "强调：“三个代表”")],
    "c7-m04": [("optionA", "发展先进文化的、实现", "发展先进文化、实现")],
    "c8-s07": [("stem", "发展方向是（）", "发展方向的是（）")],
    "c8-s10": [("optionA", "求真务实坚持党的先进性", "求真务实")],
    "c8-s11": [("optionB", "创造性地建设什么样的党、怎样建设党的问题", "创造性地回答了建设什么样的党、怎样建设党的问题")],
    "c8-s18": [("stem", "必须坚持的主题（）", "必须坚持的主题是（）")],
    "c8-s19": [("stem", "必须坚持的主线（）", "必须坚持的主线是（）")],
    "c8-m02": [("optionB", "体现了我们党", "我们党")],
    "c8-m03": [("optionC", "管理创新转变，", "管理创新转变")],
    "c8-m13": [("stem", "新形势下，党面临（）的是长期的、复杂的、严峻的”。", "新形势下，党面临的（）是长期的、复杂的、严峻的。”")],
    "c8-m14": [("stem", "新形势下,", "新形势下，")],
}


def apply_text_fixes(question: dict) -> None:
    """Apply the small, explicit proofreading list and global punctuation cleanups."""
    qid = question["id"]
    for field, old, new in TEXT_FIXES.get(qid, []):
        if field == "stem":
            if old not in question["stem"]:
                raise ValueError(f"Fix source text not found for {qid} stem: {old!r}")
            question["stem"] = question["stem"].replace(old, new, 1)
        else:
            key = field.removeprefix("option")
            option = next(o for o in question["options"] if o["key"] == key)
            if old not in option["text"]:
                raise ValueError(f"Fix source text not found for {qid} option {key}: {old!r}")
            option["text"] = option["text"].replace(old, new, 1)

    def polish(text: str) -> str:
        text = text.replace("<共产党人>", "〈共产党人〉")
        text = text.replace("””", "”").replace("““", "“")
        text = re.sub(r"\.{3,}", "……", text)
        text = re.sub(r"(?<!的)党(?=十一|十二|十三|十四|十五|十六|十七|十八|十九|二十)", "党的", text)
        return text

    question["stem"] = polish(question["stem"])
    # A colon directly before an answer blank is redundant in this bank.
    question["stem"] = re.sub(r"[:：]\s*（\s*）", "（）", question["stem"])
    for option in question["options"]:
        option["text"] = polish(option["text"])


def normalize_space(value: str) -> str:
    value = value.replace("\u00a0", " ").replace("\u3000", " ").replace("\t", " ")
    value = re.sub(r"[ ]{2,}", " ", value).strip()
    # The DOCX files contain accidental spaces inside Chinese phrases (e.g. 社会主 义).
    value = re.sub(r"(?<=[\u3400-\u9fff》”’）])\s+(?=[\u3400-\u9fff《“‘（])", "", value)
    value = re.sub(r"\s+([，。；：！？、）】》”’])", r"\1", value)
    value = re.sub(r"([（【《“‘])\s+", r"\1", value)
    return value.strip()


def split_document(path: Path) -> list[str]:
    document = Document(path)
    lines: list[str] = []
    for paragraph in document.paragraphs:
        for raw in paragraph.text.split("\n"):
            line = normalize_space(raw)
            if line:
                lines.append(line)
    return lines


def parse_chapter(path: Path):
    match = re.search(r"第([一二三四五六七八九十]+)章", path.name)
    if not match:
        raise ValueError(f"Cannot infer chapter from {path.name}")
    chapter_no = CN_NUM[match.group(1)]
    section_type: str | None = None
    records: list[dict] = []
    current: dict | None = None

    def finish() -> None:
        nonlocal current
        if current is not None:
            records.append(current)
            current = None

    for line in split_document(path):
        section = SECTION_RE.match(line)
        if section:
            finish()
            section_type = "single" if section.group(2) == "单选题" else "multiple"
            continue
        qmatch = QUESTION_RE.match(line)
        if qmatch and section_type:
            finish()
            current = {
                "chapter": chapter_no,
                "type": section_type,
                "number": int(qmatch.group(1)),
                "stem_raw": line,
                "option_lines": [],
                "source": path.name,
            }
        elif current is not None:
            current["option_lines"].append(line)
    finish()
    return records


def extract_answer(record: dict) -> tuple[str, str]:
    raw = record["stem_raw"]
    matches = list(ANSWER_GROUP_RE.finditer(raw))
    if not matches:
        raise ValueError(f"No answer found: ch{record['chapter']} {record['type']} {record['number']}")
    if len(matches) == 1:
        letters = re.sub(r"[^A-Da-d]", "", matches[0].group(1)).upper()
    elif record["type"] == "multiple" and all(len(re.sub(r"[^A-Da-d]", "", m.group(1))) == 1 for m in matches):
        # Some questions use several inline blanks whose letters are themselves the answer key.
        letters = "".join(re.sub(r"[^A-Da-d]", "", m.group(1)).upper() for m in matches)
    else:
        raise ValueError(
            f"Ambiguous answer markers: ch{record['chapter']} {record['type']} {record['number']}: "
            + repr([m.group(0) for m in matches])
        )

    letters = "".join(sorted(set(letters)))
    expected_len_ok = len(letters) == 1 if record["type"] == "single" else len(letters) >= 2
    if not expected_len_ok:
        raise ValueError(
            f"Answer does not match type: ch{record['chapter']} {record['type']} {record['number']}: {letters}"
        )

    stem = raw
    for m in reversed(matches):
        stem = stem[:m.start()] + "（　）" + stem[m.end():]
    stem = QUESTION_RE.match(stem).group(2).strip()
    stem = normalize_space(stem)
    stem = re.sub(r"[。；]\s*[:：]\s*$", "。", stem)
    return letters, stem


def extract_options(record: dict, stem: str) -> list[dict]:
    raw_lines = record["option_lines"]
    if len(raw_lines) != 4:
        raise ValueError(
            f"Expected 4 option lines: ch{record['chapter']} {record['type']} {record['number']}: {raw_lines}"
        )

    texts: list[str] = []
    for i, raw in enumerate(raw_lines):
        expected = "ABCD"[i]
        cleaned = raw
        # Normal forms: "A.xxx", "A、xxx", "A．xxx", "A xxx".
        cleaned = re.sub(rf"^{expected}\s*[.、．:：]?\s*", "", cleaned)
        # A few first options lost their labels when automatic numbering was flattened.
        if i == 0 and re.match(r"^[A-D][.、．]\s*", cleaned):
            cleaned = re.sub(r"^[A-D][.、．]\s*", "", cleaned)
        texts.append(normalize_space(cleaned))

    # Source typo: option B accidentally absorbed option C in chapter 1, single choice 3.
    if record["chapter"] == 1 and record["type"] == "single" and record["number"] == 3:
        if texts[1].endswith(texts[2]) and len(texts[1]) > len(texts[2]):
            texts[1] = texts[1][: -len(texts[2])].strip()

    options = [{"key": key, "text": text} for key, text in zip("ABCD", texts)]
    if any(not item["text"] for item in options):
        raise ValueError(f"Empty option after cleanup: ch{record['chapter']} {record['type']} {record['number']}: {raw_lines}")
    return options


def main() -> None:
    source_files = list(SOURCE.glob("*.docx"))
    if len(source_files) != 8:
        raise SystemExit(f"Expected 8 DOCX files, found {len(source_files)}")

    questions: list[dict] = []
    counts: dict[tuple[int, str], int] = defaultdict(int)
    for chapter_no in range(1, 9):
        chapter_file = next((p for p in source_files if f"第{list(CN_NUM)[chapter_no - 1]}章" in p.name), None)
        if chapter_file is None:
            raise SystemExit(f"Missing source for chapter {chapter_no}")
        for record in parse_chapter(chapter_file):
            counts[(record["chapter"], record["type"])] += 1
            number = counts[(record["chapter"], record["type"])]
            if number != record["number"]:
                raise ValueError(
                    f"Question numbering is not consecutive in chapter {record['chapter']} {record['type']}: "
                    f"expected {number}, got {record['number']}"
                )
            answer, stem = extract_answer(record)
            options = extract_options(record, stem)
            qtype = record["type"]
            qid = f"c{record['chapter']}-{'s' if qtype == 'single' else 'm'}{record['number']:02d}"
            question = {
                "id": qid,
                "chapter": record["chapter"],
                "type": qtype,
                "number": record["number"],
                "stem": stem,
                "options": options,
                "answer": answer,
                "source": record["source"],
            }
            apply_text_fixes(question)
            questions.append(question)

    if len(questions) != 295:
        raise SystemExit(f"Expected 295 questions, parsed {len(questions)}")

    # Integrity checks
    ids = [q["id"] for q in questions]
    assert len(set(ids)) == len(ids)
    for q in questions:
        labels = [o["key"] for o in q["options"]]
        assert labels == list("ABCD"), (q["id"], labels)
        assert set(q["answer"]) <= set("ABCD"), (q["id"], q["answer"])
        assert len(set(o["text"] for o in q["options"])) == 4, (q["id"], q["options"])
        if q["type"] == "single":
            assert len(q["answer"]) == 1, q["id"]
        else:
            assert len(q["answer"]) >= 2, q["id"]

    payload = {
        "meta": {
            "title": "毛泽东思想和中国特色社会主义理论体系概论 · 选择题题库",
            "total": len(questions),
            "single": sum(q["type"] == "single" for q in questions),
            "multiple": sum(q["type"] == "multiple" for q in questions),
            "chapters": [
                {"id": chapter_no, "title": title, "description": desc} for chapter_no, (title, desc) in CHAPTERS.items()
            ],
            "sourceFiles": sorted(p.name for p in source_files),
            "editorialFixes": sorted(TEXT_FIXES),
            "notes": "题干、选项与答案均据原始 DOCX 题库整理；已对少量缺失的选项编号和明显录入笔误做规范化处理，未改动答案。",
        },
        "questions": questions,
    }

    OUT_JS.parent.mkdir(parents=True, exist_ok=True)
    OUT_JS.write_text(
        "// Auto-generated from the source DOCX bank. Do not edit by hand.\n"
        "window.MAOGAIGAOKAO_BANK = " + json.dumps(payload, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Parsed {len(questions)} questions: {payload['meta']['single']} single, {payload['meta']['multiple']} multiple")
    print("Per chapter:")
    for chapter_no in range(1, 9):
        single = sum(q["chapter"] == chapter_no and q["type"] == "single" for q in questions)
        multiple = sum(q["chapter"] == chapter_no and q["type"] == "multiple" for q in questions)
        print(f"  {chapter_no}: {single} single + {multiple} multiple = {single + multiple}")


if __name__ == "__main__":
    main()
