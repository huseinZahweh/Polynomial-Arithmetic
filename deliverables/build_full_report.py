"""Build the final report from this source and report-figures/.

From the repository root, run:
    python -m pip install reportlab
    python deliverables/build_full_report.py
"""

from __future__ import annotations

import json
from pathlib import Path
from xml.sax.saxutils import escape

import reportlab
from reportlab import rl_config
from reportlab.graphics.shapes import Drawing, Line, Rect, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Image, KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from reportlab.platypus.tableofcontents import TableOfContents


HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FIGURES = HERE / "report-figures"
ASSETS = ROOT / "presentation" / "assets"
OUT = HERE / "Finite-Field-Lab-Full-Report.pdf"
REPO = "https://github.com/huseinZahweh/Polynomial-Arithmetic"
LIVE = "https://finite-field-lab.onrender.com"
REVIEW = f"{REPO}/blob/main/Related_Findings/related_findings_and_literature_review.md"
MARGIN = 39
WIDTH = A4[0] - 2 * MARGIN
GAP = 12

INK = colors.HexColor("#151D31")
SUB = colors.HexColor("#48566D")
ACCENT = colors.HexColor("#176659")
TEAL = colors.HexColor("#DCEDE7")
AMBER = colors.HexColor("#F4BD58")
PALE = colors.HexColor("#F2F5F9")
LINE = colors.HexColor("#D9E0E8")
WHITE = colors.white


def font_setup():
    font_dir = Path(reportlab.__file__).parent / "fonts"
    for name, file in (("Body", "Vera"), ("Body-Bold", "VeraBd"),
                       ("Body-Italic", "VeraIt"), ("Body-BoldItalic", "VeraBI")):
        pdfmetrics.registerFont(TTFont(name, str(font_dir / (file + ".ttf"))))
    pdfmetrics.registerFontFamily("Body", normal="Body", bold="Body-Bold",
                                 italic="Body-Italic", boldItalic="Body-BoldItalic")


font_setup()
STYLES = {}


def style(name, size, leading, *, font="Body", color=INK, **settings):
    STYLES[name] = ParagraphStyle(name, fontName=font, fontSize=size, leading=leading, textColor=color, **settings)


style("cover-kicker", 10, 15, font="Body-Bold", color=AMBER, spaceAfter=19)
style("cover-title", 51, 55, font="Body-Bold", color=WHITE, spaceAfter=13)
style("cover-sub", 19, 26, color=WHITE)
style("cover-meta", 10, 16, color=SUB, spaceAfter=7)
style("body", 10.25, 15.1, spaceAfter=7)
style("small", 9, 13, color=SUB, spaceAfter=7)
style("section", 20.5, 26, font="Body-Bold", spaceBefore=19, spaceAfter=8, keepWithNext=True)
style("sub", 12.5, 17, font="Body-Bold", color=ACCENT, spaceBefore=11, spaceAfter=5, keepWithNext=True)
style("label", 10.25, 14, font="Body-Bold", spaceBefore=7, spaceAfter=4, keepWithNext=True)
style("table-caption", 9, 12, font="Body-Bold", spaceBefore=6, spaceAfter=4, keepWithNext=True)
style("caption", 9, 13, spaceBefore=5, spaceAfter=6)
style("cell", 9.1, 12.5)
style("cell-head", 9, 12, font="Body-Bold", color=WHITE)
style("reference", 9.6, 14.2, leftIndent=27, firstLineIndent=-27, spaceAfter=7)
style("toc-main", 9.7, 13.7, font="Body-Bold", leftIndent=0, rightIndent=27)
style("toc-sub", 9, 12.5, color=SUB, leftIndent=13, rightIndent=27)


def para(text, kind="body"):
    return Paragraph(text, STYLES[kind])


def link(label, url):
    return f'<link href="{escape(url)}" color="#176659"><u>{escape(label)}</u></link>'


def asset(name):
    report_asset = FIGURES / name
    return report_asset if report_asset.is_file() else ASSETS / name


def fit_image(name, width, max_height=None):
    path = asset(name)
    source_width, source_height = ImageReader(str(path)).getSize()
    scale = width / source_width
    if max_height:
        scale = min(scale, max_height / source_height)
    picture = Image(str(path), width=source_width * scale, height=source_height * scale)
    picture.hAlign = "CENTER"
    return picture


class ReportDocument(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        heading = getattr(flowable, "report_heading", None)
        if heading is None:
            return
        key, title, level, include = heading
        self.canv.bookmarkPage(key)
        self.canv.addOutlineEntry(title, key, level=level)
        if include:
            self.notify("TOCEntry", (level, title, self.page, key))


def page_furniture(canvas, document):
    canvas.setTitle("Finite Field Lab | Final Project Report")
    canvas.setAuthor("Hassan Tarhini, Husein Zahweh, Hussein Abbas and Ali Zahreddine")
    canvas.setSubject("EECE 455/632 Project 3 | Polynomial arithmetic in binary finite fields")
    canvas.setStrokeColor(LINE)
    canvas.line(MARGIN, 34, A4[0] - MARGIN, 34)
    canvas.setFillColor(SUB)
    canvas.setFont("Body", 8)
    canvas.drawString(MARGIN, 21, "FINITE FIELD LAB   /   EECE 455/632   /   FALL 2026")
    canvas.drawRightString(A4[0] - MARGIN, 21, f"{document.page:02d}")
    if document.page > 1:
        canvas.setFillColor(ACCENT)
        canvas.setFont("Body-Bold", 8)
        canvas.drawString(MARGIN, A4[1] - 27, "FINAL PROJECT REPORT")
        canvas.setFillColor(SUB)
        canvas.setFont("Body", 8)
        canvas.drawRightString(A4[0] - MARGIN, A4[1] - 27, "POLYNOMIAL ARITHMETIC IN BINARY FINITE FIELDS")


class Report:
    def __init__(self):
        self.story = []
        self.figures = 0
        self.tables = 0

    def p(self, text, kind="body"):
        self.story.append(para(text, kind))

    def heading(self, key, title, level=0, *, include=True):
        heading = para(title, "section" if level == 0 else "sub")
        heading.report_heading = (key, title, level, include)
        self.story.append(heading)

    def table(self, title, headers, rows, fractions):
        self.tables += 1
        self.p(f"Table {self.tables}. {title}", "table-caption")
        cells = [[para(text, "cell-head") for text in headers]]
        cells += [[para(text, "cell") for text in row] for row in rows]
        grid = Table(cells, colWidths=[WIDTH * fraction for fraction in fractions], repeatRows=1, hAlign="LEFT")
        grid.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), INK),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [WHITE, PALE]),
            ("LINEBELOW", (0, 0), (-1, -1), 0.4, LINE),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        self.story.extend([grid, Spacer(1, 7)])

    def figure(self, name, caption, *, max_width=WIDTH, max_height=None):
        self.figures += 1
        graphic = fit_image(name, max_width, max_height) if isinstance(name, str) else name
        label = para(f"<b>Figure {self.figures}.</b> {caption}", "caption")
        self.story.append(KeepTogether([graphic, label]))

    def pair(self, left, right):
        column = (WIDTH - GAP) / 2
        cells = []
        for name, caption in (left, right):
            self.figures += 1
            cells.append([fit_image(name, column), para(f"<b>Figure {self.figures}.</b> {caption}", "caption")])
        grid = Table([cells], colWidths=[column + GAP / 2] * 2, hAlign="LEFT")
        grid.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (0, 0), 0),
            ("RIGHTPADDING", (1, 0), (1, 0), 0),
            ("LEFTPADDING", (1, 0), (1, 0), GAP / 2),
            ("RIGHTPADDING", (0, 0), (0, 0), GAP / 2),
            ("TOPPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        self.story.append(grid)


def architecture():
    rows = [
        ("Browser workbench", "HTML, CSS and ES modules", "BigInt notation previews, tours, playback and export"),
        ("FastAPI service", "Pydantic request and response schemas", "Same-origin HTTP, validation, dispatch and proof assembly"),
        ("Arithmetic engine", "Framework-free Python", "Registry, integer polynomial operations and structured traces"),
    ]
    drawing = Drawing(WIDTH, 210)
    for index, (label, tech, description) in enumerate(rows):
        y = 150 - index * 73
        drawing.add(Rect(0, y, WIDTH, 56, fillColor=PALE, strokeColor=LINE, rx=5, ry=5))
        drawing.add(String(13, y + 35, label, fontName="Body-Bold", fontSize=12, fillColor=INK))
        drawing.add(String(WIDTH - 14, y + 35, tech, fontName="Body", fontSize=8.8,
                           textAnchor="end", fillColor=ACCENT))
        drawing.add(String(13, y + 15, description, fontName="Body", fontSize=9, fillColor=SUB))
        if index < len(rows) - 1:
            x = WIDTH / 2
            drawing.add(Line(x, y - 3, x, y - 14, strokeColor=ACCENT))
            drawing.add(Line(x - 3, y - 10, x, y - 14, strokeColor=ACCENT))
            drawing.add(Line(x + 3, y - 10, x, y - 14, strokeColor=ACCENT))
    return drawing


def testing_pyramid(evidence):
    layers = [
        ("Chromium browser", evidence["tests"]["e2e"]),
        ("Security and quality", evidence["tests"]["security"] + evidence["tests"]["quality"]),
        ("API integration", evidence["tests"]["api"]),
        ("Engine unit tests", evidence["tests"]["engine"]),
        ("Independent arithmetic and validation audit", evidence["audit"]["total"]),
    ]
    drawing = Drawing(WIDTH, 140)
    for index, (label, count) in enumerate(layers):
        width = 257 + 64 * index
        x = (WIDTH - width) / 2
        y = 112 - index * 27
        fill = (TEAL, PALE, PALE, colors.HexColor("#284B53"), INK)[index]
        text = WHITE if index > 2 else INK
        drawing.add(Rect(x, y, width, 23, fillColor=fill, strokeColor=None, rx=4, ry=4))
        drawing.add(String(x + 11, y + 8, label, fontName="Body-Bold", fontSize=9.2, fillColor=text))
        drawing.add(String(x + width - 11, y + 8, f"{count:,}", fontName="Body", fontSize=9.2,
                           textAnchor="end", fillColor=text))
    return drawing


def timing_chart():
    groups = ((163, 3.7, 8.4), (233, 7.6, 24.1), (239, 17.6, 16.5),
              (283, 14.4, 35.3), (409, 25.6, 65.4), (571, 48.4, 133.6))
    drawing = Drawing(WIDTH, 195)
    bottom, scale = 30, 0.94
    for tick in (0, 30, 60, 90, 120):
        y = bottom + tick * scale
        drawing.add(Line(37, y, WIDTH - 7, y, strokeColor=LINE))
        drawing.add(String(31, y - 3, str(tick), fontName="Body", fontSize=8, fillColor=SUB, textAnchor="end"))
    series = ((AMBER, "Sparse"), (ACCENT, "Dense"))
    drawing.add(String(6, 169, "Mean milliseconds", fontName="Body-Bold", fontSize=9, fillColor=INK))
    for index, (color, label) in enumerate(series):
        x = WIDTH - 139 + 74 * index
        drawing.add(Rect(x, 169, 10, 8, fillColor=color, strokeColor=None))
        drawing.add(String(x + 15, 169, label, fontName="Body", fontSize=9, fillColor=SUB))
    for group, (m, *values) in enumerate(groups):
        x = 71 + 77 * group
        drawing.add(String(x, 16, str(m), fontName="Body-Bold", fontSize=9, fillColor=INK, textAnchor="middle"))
        for index, value in enumerate(values):
            bar = x - 15 + 29 * index
            height = value * scale
            drawing.add(Rect(bar - 10, bottom, 20, height, fillColor=series[index][0], strokeColor=None))
            drawing.add(String(bar, bottom + height + 4, f"{value:.1f}", fontName="Body",
                               fontSize=8, fillColor=INK, textAnchor="middle"))
    drawing.add(String(WIDTH / 2, 1, "Field degree m (bits)", fontName="Body", fontSize=8,
                       fillColor=SUB, textAnchor="middle"))
    return drawing


def cover_and_summary(report, evidence):
    hero = Table([[[para("EECE 455/632   /   FALL 2026   /   PROJECT 3", "cover-kicker"),
                   para("Finite Field Lab", "cover-title"),
                   para("Polynomial arithmetic in binary finite fields", "cover-sub")]]], colWidths=[WIDTH])
    hero.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, 0), INK),
        ("LEFTPADDING", (0, 0), (0, 0), 25),
        ("RIGHTPADDING", (0, 0), (0, 0), 25),
        ("TOPPADDING", (0, 0), (0, 0), 42),
        ("BOTTOMPADDING", (0, 0), (0, 0), 39),
    ]))
    report.story.extend([hero, Spacer(1, 16)])
    report.p("<b>Final project report</b> · Cryptography and Network Security", "cover-meta")
    report.figure("team.jpg", "Project team from left to right. Hassan Tarhini, Husein Zahweh, Hussein Abbas and Ali Zahreddine.")
    report.story.extend([Spacer(1, 3), Table([
        [para("<b>Hassan Tarhini · M2</b><br/>Multiplication, core API, workbench UI and visual learning tools", "cell"),
         para("<b>Husein Zahweh · M3</b><br/>Inverse, division, verification, Lessons and Applications", "cell")],
        [para("<b>Hussein Abbas · M1</b><br/>Field registry, notation, additive operations and utilities", "cell"),
         para("<b>Ali Zahreddine · M4</b><br/>Workbench, trace visualizers, integration and student testing", "cell")],
    ], colWidths=[WIDTH / 2] * 2, style=TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PALE),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("LEFTPADDING", (0, 0), (-1, -1), 11),
        ("RIGHTPADDING", (0, 0), (-1, -1), 11),
    ])), Spacer(1, 15)])
    report.p(f"December 4, 2026 · Repository revision <b>{evidence['revision']}</b><br/>"
             f"{link('Live workbench', LIVE + '/workbench/')}   ·   {link('Source repository', REPO)}", "cover-meta")
    report.story.append(PageBreak())

    report.heading("summary", "Executive summary", include=False)
    report.p("Finite Field Lab implements the EECE 455/632 brief for exact polynomial arithmetic in GF(2<super>163</super>) "
             "and five other cryptographic degrees. One Python engine provides six operations, a shared field registry and "
             "binary, hexadecimal and polynomial notation. The workbench makes each operation inspectable through "
             "Shift-and-XOR, reduction or Extended Euclid traces and verifies inverses and quotients by multiplying back.")
    report.p("The same engine supports interactive lessons, visualizations, games, irreducibility checks and four "
             "cryptography demonstrations. The Lab Guide offers local calculations and grounded explanations with an "
             "offline fallback. The implementation, verification and teaching design are documented against a review of "
             "78 sources and three informal student sessions.")
    automated = sum(evidence["tests"].values())
    audit = evidence["audit"]
    report.table("Project at a glance", ("Measure", "Verified scope"), [
        ("Fields", "13 fields · degrees 2 through 8, plus 163, 233, 239, 283, 409 and 571"),
        ("Operations", "6 · addition, subtraction, reduction, multiplication, inverse and division"),
        ("Automated suite", f"{automated:,} passing tests · see Table 9 for the breakdown"),
        ("Independent audit", f"{audit['total']:,} cases, {audit['failed']} failures"),
        ("Literature review", "78 sources, 7 themes and 5 knowledge gaps"),
        ("Repository", f"{evidence['commits']} commits · revision {evidence['revision']}"),
    ], (0.27, 0.73))

    report.p("Contents", "section")
    toc = TableOfContents(
        levelStyles=[STYLES["toc-main"], STYLES["toc-sub"]],
        dotsMinLevel=0,
        tableStyle=TableStyle([
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 1.1),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 1.1),
        ]),
    )
    report.story.append(toc)


def introduction_and_mathematics(report):
    report.heading("introduction", "1. Introduction")
    report.heading("project-brief", "1.1 Project brief", 1, include=False)
    report.p("Project 3 requires software that adds, subtracts, reduces, multiplies, inverts and divides polynomials "
             "in GF(2<super>163</super>). The same design must extend to degrees 233, 239, 283, 409 and 571 "
             "and accept and return binary or hexadecimal values.")
    report.heading("objectives", "1.2 Objectives", 1, include=False)
    report.p("Use one exact engine across all supported degrees. Make the steps and proof identities visible "
             "alongside the answer, use textbook vectors as regression tests, and connect the arithmetic to "
             "standard cryptographic constructions and active practice.")
    report.heading("traceability", "1.3 Requirements traceability", 1)
    report.table("Course requirements and their verification", ("Requirement", "Implementation", "Evidence"), [
        ("GF(2<super>163</super>) arithmetic", "Registered polynomial basis and shared engine",
         "Large-field identities (Table 10) and independent audit (Table 9)"),
        ("Six operations", "XOR, polynomial remainder, Shift-and-XOR, Extended Euclid and inverse-then-multiply",
         "Five textbook checks and three large-field checks (Table 10)"),
        ("Five further large degrees", "Degree and modulus are registry data. Algorithms are degree-generic.",
         "Same audit quotas and checks across all six large degrees"),
        ("Binary and hexadecimal I/O", "One integer representation with binary, hex and polynomial views",
         "Parser, API and browser tests. Live previews in Section 7.4"),
    ], (0.23, 0.43, 0.34))
    report.heading("team", "1.4 Team and organisation", 1, include=False)
    report.p("Each of the four students owned a planned milestone and its verification. The team integrated the "
             "engine, API and workbench and reviewed the shared deliverables together. Section 10 records the timeline.")

    report.heading("math", "2. Mathematical background")
    report.p("GF(2<super>m</super>) is the polynomial ring over GF(2) reduced modulo an irreducible degree-<i>m</i> "
             "polynomial. Bit <i>i</i> is the coefficient of x<super>i</super>. For example, hex 53 is binary "
             "01010011 and represents x<super>6</super> + x<super>4</super> + x + 1. The AES modulus 11B is "
             "x<super>8</super> + x<super>4</super> + x<super>3</super> + x + 1 [1, 2, 3].")
    report.table("Polynomial operations and examples", ("Operation", "Rule", "GF(2<super>8</super>) check"), [
        ("Add and subtract", "XOR coefficient by coefficient. Each element is its own additive inverse.", "57 XOR 83 = D4"),
        ("Modulo reduction", "XOR a shifted modulus into the leading term until the remainder degree is below <i>m</i>.",
         "100 mod 11B = 1B"),
        ("Multiply", "Form reduced powers of x times the first operand. XOR the copies selected by the set bits of the second.",
         "57 × 83 = C1<br/>02 × 87 = 15"),
        ("Inverse", "Start Table 4.7 with A = (1, 0, modulus) and B = (0, 1, reduced operand). "
         "Update the triples by quotient, multiplication and XOR. If B<sub>3</sub> = 1, B<sub>2</sub> is the inverse. "
         "If B<sub>3</sub> = 0, A<sub>3</sub> is the gcd.", "83<super>−1</super> = 80<br/>95<super>−1</super> = 8A"),
        ("Divide", "Multiply by the divisor's inverse. Multiply the quotient back to check the reduced dividend.", "C1 ÷ 83 = 57"),
        ("Irreducibility", "Repeated squaring and gcd checkpoints detect factors. An irreducible modulus guarantees "
         "an inverse for each nonzero residue [1, 19].", "x<super>8</super> + 1 is reducible"),
    ], (0.18, 0.60, 0.22))
    report.heading("where-used", "Where these fields are used", 1, include=False)
    report.p("<b>AES</b> uses GF(2<super>8</super>) in the S-box. <b>XTS-AES</b> multiplies each tweak by x and "
             "<b>GCM/GHASH</b> accumulates authentication blocks in GF(2<super>128</super>), using their respective "
             "bit conventions [3, 4, 5]. <b>Binary ECC</b> applies field operations to curve group laws. "
             "NIST SP 800-186 deprecates binary curves and strongly recommends prime-field curves for new implementations. "
             "The lab retains B-163 as a historical teaching example [6].")


def literature_review(report):
    report.heading("literature", "3. Literature review")
    report.p(f"{link('Read the full 78-source literature review on GitHub', REVIEW)}", "small")
    report.p("The review asks which field algorithms expose useful intermediate steps, how the reviewed standards use "
             "binary fields, and what makes an interactive tool support learning. Its conclusions guided the choices below.")
    report.table("Seven themes and design implications", ("Theme", "Synthesis and platform implication"), [
        ("1 · Foundations", "An integer polynomial basis gives one exact representation for every degree and notation [1, 2]."),
        ("2 · Arithmetic algorithms", "Optimized implementations preserve the same algebraic identities. The teaching path "
         "uses Shift-and-XOR and Table 4.7 to expose reduction and gcd decisions [1, 2]."),
        ("3 · Standards and applications", "AES, XTS and GHASH provide symmetric examples. Binary ECC gives historical "
         "context for the larger fields [3-6]."),
        ("4 · Security and transparency", "Showing operand-dependent branches and iteration counts makes the arithmetic explainable "
         "and exposes timing variation. Use public practice values [7]."),
        ("5 · Comparable platforms", "General libraries support large fields through programming. Learning tools often specialize "
         "in small fields or one cipher, as summarized in Table 5 [12-18, 20]."),
        ("6 · Active learning", "Worked steps help learners build schemas. Editable examples, self-checks and compact result views "
         "support different levels of experience [8-10, 21]."),
        ("7 · Games and tutoring", "Timed feedback and grounded hints give practice opportunities. Game and AI effects vary with "
         "instructional design and the constraints on help [11, 22]."),
    ], (0.23, 0.77))
    report.table("Platform comparison from the literature review", ("Platform", "Binary-field scope", "Explanation or practice"), [
        ("MATLAB gf [12]", "Through GF(2<super>16</super>)", "Programmable arrays and arithmetic"),
        ("SageMath [13] and galois [14]", "Large fields by programming", "General-purpose computational tools"),
        ("MiniWebtool [15] and UNB [16]", "Through GF(2<super>6</super>) and GF(2<super>8</super>), respectively",
         "MiniWebtool advertises steps. UNB returns final values."),
        ("AESvisual [17] and CrypTool AES [18]", "GF(2<super>8</super>)", "Cipher-specific steps or dependencies"),
        ("ECvisual [20]", "Elliptic-curve examples", "Curve-specific walkthroughs"),
        ("Finite Field Lab", "13 fields, up to GF(2<super>571</super>)", "Arithmetic traces, proofs, practice, guide and four applications"),
    ], (0.30, 0.30, 0.40))
    report.table("Knowledge gaps and responses", ("Gap", "Finding", "Response"), [
        ("G1", "Large field sizes and detailed traces seldom appear together in the tools reviewed.",
         "One engine and trace interface span the textbook and cryptographic sizes."),
        ("G2", "Passive visualization offers limited opportunity to reason.",
         "Bit toggles, editable inputs, guided prediction and self-checks."),
        ("G3", "Binary ECC alone gives an incomplete picture of today's uses.",
         "Teach AES, XTS and GHASH alongside B-163 and its standards context."),
        ("G4", "Visible execution and constant-time implementation have different goals.",
         "Declare the educational timing limitation and use synthetic operands."),
        ("G5", "Learning transfer in large-field arithmetic remains unevaluated here.",
         "Use the recorded sessions as usability evidence and run a controlled pre/post study."),
    ], (0.09, 0.42, 0.49))
    report.heading("framework", "Theoretical framework", 1, include=False)
    report.p("Cognitive load and expertise research support labeled worked steps plus a short path to the answer [8, 9]. "
             "Active visualization and low-stakes retrieval practice inform bit toggles, predictions and quizzes [10, 21]. "
             "Personal progress and scoped guidance support practice while leaving the reasoning with the learner [11, 22].")


def system_design(report):
    report.heading("architecture", "4. System design and architecture")
    report.heading("overview", "4.1 Overview", 1, include=False)
    report.p("The browser handles notation, navigation and playback. A single FastAPI process serves the static workbench "
             "and the JSON API. The service validates and dispatches requests to a framework-free engine, then serializes "
             "the exact result, trace and verification payload.")
    report.figure(architecture(), "Three-layer architecture from the same-origin browser to the reusable arithmetic engine.")
    report.heading("data-contract", "4.2 Shared data contract", 1)
    report.p("Python integers and JavaScript BigInt preserve exact polynomial bitmasks at all supported sizes. "
             "Requests carry a field degree, operation, notation, operands and trace flag. Responses carry normalized "
             "values in all three notations, elapsed time, optional structured steps and a proof result for inverse or division.")
    report.heading("layers", "4.3 Layer summary", 1, include=False)
    report.table("Implementation responsibilities by layer", ("Layer", "Key modules and responsibility"), [
        ("Engine", "<b>fields.py</b>, <b>polyrepr.py</b>, <b>additive.py</b>, <b>multiply.py</b>, "
         "<b>extended_euclid.py</b> and <b>verification.py</b> own field definitions, exact operations and proofs."),
        ("API", "<b>main.py</b>, <b>schemas.py</b>, <b>services.py</b>, <b>exploration_routes.py</b>, "
         "<b>assistant_routes.py</b> and <b>security.py</b> validate, dispatch and format requests."),
        ("Frontend", "<b>lab.js</b>, <b>notation.js</b>, <b>traces.js</b>, <b>lessons.js</b>, <b>visual.js</b>, "
         "<b>game.js</b>, <b>explorations.js</b> and <b>assistant.js</b> render the workspaces."),
        ("Data / Tests", "<b>data/</b> holds tutorial slides, sample operands and guide knowledge. "
         "<b>tests/</b> covers engine, API, security, quality and browsers. <b>tools/</b> contains the independent audit."),
    ], (0.19, 0.81))
    report.heading("dispatch", "4.4 Calculation lifecycle", 1, include=False)
    report.p("The browser sends an explicit input notation. The service parses each operand, reduces out-of-field "
             "inputs, executes the selected operation, and adds the corresponding multiplication-back check. "
             "For a non-invertible reduced input it returns a structured error with the terminating gcd trace.")
    report.heading("route-groups", "4.5 Route groups", 1, include=False)
    report.p("The workbench uses 15 core, exploration and guide endpoints. The same app also exposes metadata and a health probe "
             "for deployment. Static assets and built-in fonts are served from the same origin.")
    report.heading("large-inputs", "4.6 Large inputs", 1)
    report.p("The calculator accepts operands up to <b>4,194,304 bits</b>. Inputs up to <b>4,096 bits</b> can use "
             "the leading-term traced path. Above that threshold, block reduction keeps the cost linear "
             "in input length for each fixed field and returns a condensed initial-reduction record with the exact remainder. "
             "The engine uses sparse folding for suitable moduli and a byte lookup for the AES field. "
             "The Modulus explorer has its own 4,096-bit input cap.")
    report.heading("deployment", "4.7 Deployment", 1, include=False)
    report.p(f"Render serves the ASGI process behind Cloudflare and checks <b>/api/health</b>. Its GitHub integration handles "
             f"automatic deployments. GitHub Actions runs verification on pushes and pull requests. "
             f"The optional Lab Guide service falls back to its local knowledge base when disabled or unavailable. "
             f"See the {link('README', REPO + '/blob/main/README.md')} and {link('OpenAPI docs', LIVE + '/docs')}.")


def platform_features(report):
    report.heading("features", "5. Platform features")
    report.p("The navigation bar exposes seven workspaces. Tutorial tours explain the current screen. Share links "
             "capture the view and, where supported, its inputs. The Lab Guide is available throughout the workbench.")
    report.heading("home-calculator", "5.1 Home and Calculator", 1, include=False)
    report.p("<b>Home.</b> The directory points to the calculator, lessons, exploratory tools and guided practice. "
             "A worked XOR visual introduces binary coefficients.")
    report.p("<b>Calculator.</b> Select a field and notation, run one of the six operations, and inspect the result in "
             "step view, a grid or the classic textbook tables. Copy or export exact values and use a full-value inspector "
             "when long field elements are abbreviated.")
    report.pair(("feat-home.png", "Home links the learning paths and illustrates XOR with a four-bit example."),
                ("calc-hero.png", "The Calculator settings bind the selected degree to a registered irreducible modulus."))
    report.figure("calc-stepview.png",
                  "Shift-and-XOR step view. Previous and current states show the update before it is accumulated into the product.")

    report.heading("lessons-visual", "5.2 Lessons and Visual lab", 1, include=False)
    report.p("<b>Lessons.</b> Seven lessons combine worked examples, editable exercises and short self-checks. "
             "Concepts progress from the polynomial basis and XOR to verification.")
    report.p("<b>Visual lab.</b> Bit tiles expose coefficient-wise addition, the Shift-and-XOR belt shows reduction, "
             "and the multiplication clock walks the nonzero elements of a small field by powers of a generator.")
    report.pair(("feat-lessons.png", "The Lessons workspace groups the seven topics by concept."),
                ("lesson-self-check.png", "A lesson combines a worked operation with an immediate retrieval question."))
    report.pair(("feat-visual-add.png", "Editable coefficient tiles show where two ones cancel under XOR."),
                ("feat-clock.png", "The multiplication clock visualizes the cyclic structure of the nonzero elements."))

    report.heading("quest-modulus", "5.3 Field Quest and Modulus explorer", 1, include=False)
    report.p("<b>Field Quest.</b> Bit Vault asks learners to reach a target with a small set of arithmetic moves. "
             "Bit Runner applies the same moves at gates. Lightning Round supplies timed or untimed retrieval practice. Its feedback is captured in Section 7.4.")
    report.pair(("feat-vault.png", "Bit Vault presents a target, candidate moves and a move budget."),
                ("bit-runner.jpg", "Bit Runner requires a matching field value before crossing the next gate."))
    report.p("<b>Modulus explorer.</b> Submit a polynomial to inspect gcd checkpoints. For reducible inputs, "
             "the explorer reports a factor witness, using Berlekamp splitting when equal-degree factors require it.")
    report.figure("feat-modulus.png",
                  "The Modulus explorer labels a reducible candidate and presents factors and remainder verification.")

    report.heading("applications", "5.4 Applications", 1, include=False)
    report.p("Four tabs reuse the arithmetic engine for XTS tweak multiplication, binary elliptic-curve operations, "
             "GHASH block accumulation and AES byte substitution. Each exposes the field-level transitions and offers "
             "input import and result export.")
    report.pair(("feat-xts.png", "XTS-AES lists the tweak sequence and flags where the shift needs the reduction constant."),
                ("feat-ecc.png", "Binary ECC shows the point-doubling and point-addition formulas with arithmetic steps."))
    report.pair(("feat-ghash.png", "GHASH shows the block chain using the standard bit convention [4]."),
                ("sbox.jpg", "The AES S-box view displays the input byte, its field inverse and the affine output [3]."))

    report.heading("lab-guide", "5.5 Lab Guide", 1, include=False)
    report.p("The Guide finds relevant workspaces, explains a result in context and routes exact calculations to the "
             "local engine. Optional grounded AI helps with broader in-scope questions. Section 6 explains the refusal controls.")
    report.pair(("feat-guide-answer.png", "A scoped Guide response explains why the multiplication clock covers the nonzero elements."),
                ("feat-guide-refuse.png", "The Guide rejects an instruction override and redirects the visitor to platform topics."))


def security(report):
    report.heading("security", "6. Security and coding best practices")
    report.p("The public workbench accepts untrusted operands, uploaded files and Guide messages. Controls target "
             "browser script injection, malformed or resource-intensive input, leaked application secrets and Guide misuse.")
    report.table("Security controls and coding practices", ("Area", "Control", "Verification"), [
        ("Browser", "Same-origin scripts with inline scripts and eval disallowed. Frame, referrer, MIME and permission controls. "
         "HTTPS responses add HSTS. CORS allows the deployed site, local development and explicitly configured origins.",
         "Header, CORS and browser tests"),
        ("Validation", "Pydantic schemas, positional parser errors, field checks and operand caps. Unseeded random "
         "generation uses the OS cryptographic generator.", "Engine, API and security tests"),
        ("AI Guide", "Prompt-injection screening and fixed refusals, bounded untrusted context, structured and "
         "screened replies, per-client and global limits, daily AI budget and offline fallback.", "Guide unit and browser tests"),
        ("Code and dependencies", "Ruff checks correctness and security rules. Runtime and direct development "
         "dependencies are pinned. pip-audit checks runtime pins against a vulnerability database.",
         "Quality tests and CI"),
    ], (0.17, 0.61, 0.22))
    report.p("<b>Known limitations.</b> The transparent engine is non-constant-time. Its data-dependent execution is "
             "appropriate for teaching with public operands. Secret-dependent timing can leak information [7].")


def verification(report, evidence):
    report.heading("verification", "7. Testing, verification and visual evidence")
    report.heading("strategy", "7.1 Strategy", 1, include=False)
    report.p("Unit tests establish arithmetic and trace behavior, while API and browser tests exercise input-to-result paths. "
             "The independent audit uses MSB-first Horner reduction and a binary almost-inverse reference, catching errors "
             "that a multiply-back check alone could share with the implementation.")
    report.figure(testing_pyramid(evidence), "Testing pyramid. The independent audit runs separately from the pytest totals.")
    report.heading("automated", "7.2 Automated test results", 1)
    tests = evidence["tests"]
    audit = evidence["audit"]
    report.table("Automated verification at the report revision", ("Suite", "Passed", "Scope"), [
        ("Engine", str(tests["engine"]), "Operations, traces, field coverage, parsers and large inputs"),
        ("API", str(tests["api"]), "Request and response contracts, errors, operation matrix and utilities"),
        ("Security", str(tests["security"]), "Browser policy, validation, rate limits and Guide defenses"),
        ("Code quality", str(tests["quality"]), "Lint, dependency auditing, documentation and layer boundaries"),
        ("Chromium", str(tests["e2e"]), "Navigation, workflows, mobile layout and browser security"),
        ("Total pytest", f"<b>{sum(tests.values()):,}</b>", f"Python {evidence['python']} · no failures or skips"),
        ("Independent audit", f"<b>{audit['total']:,}</b>", f"{audit['failed']} failures, seed {audit['seed']} · "
         f"{audit['random']:,} randomized, {audit['edge']:,} edge and {audit['http']:,} HTTP validation cases"),
    ], (0.25, 0.15, 0.60))
    report.p(f"The local browser suite used Chrome with a {evidence['browser_action_delay_ms']} ms Playwright action delay "
             "after a Guide greeting timeout at default speed. "
             f"The {evidence['supplemental_passed']} supplemental regressions also passed.")
    report.p("GitHub Actions installs the pins, "
             "runs Ruff, pip-audit and pytest, checks the two audits, and runs the browser suite. It uploads the results "
             "as a correctness-evidence artifact.")
    report.heading("matrix", "7.3 Textbook verification matrix", 1)
    report.p("Each check passed against the local API in both hex and binary. The first five checks use the AES modulus "
             "and the Chapter 4/5 examples in Stallings [2]. The last three checks run across all six large degrees.")
    report.table("Eight textbook and large-field verification categories", ("Check", "Expected and observed result"), [
        ("Chapter 4 addition and subtraction", "57 XOR 83 = D4 (11010100)"),
        ("Chapter 4 multiplication", "57 × 83 = C1 (11000001)"),
        ("Chapter 5 multiplication", "02 × 87 = 15 (00010101)"),
        ("Chapter 4 Extended Euclid", "83<super>−1</super> = 80 (10000000), 3 iterations"),
        ("Chapter 5 AES field inverse", "95<super>−1</super> = 8A (10001010), 3 iterations"),
        ("Additive self-inverse", "A + A = A − A = 0 at each large degree"),
        ("Multiplicative inverse", "B × B<super>−1</super> = 1 at each large degree"),
        ("Division round trip", "(A ÷ B) × B = A mod m(x) at each large degree"),
    ], (0.45, 0.55))

    report.heading("edge-evidence", "7.4 Functional and edge-case testing screenshots", 1)
    report.p("Playwright captured the local FastAPI workbench at a 1,280 × 800 desktop viewport and a device pixel ratio of 2. "
             "The crops retain the relevant proof, result or validation control. All examples use public test data.")
    report.p("<b>Inverse and live proof.</b> The Chapter 5 preset returns 8A for 95<super>−1</super> in GF(2<super>8</super>). "
             "The green verification line records the exact field identity, while Table 4.7 exposes the Euclidean state.", "label")
    report.figure("test-inverse-proof.png", "The result is 8A. The live badge shows that the entered element times its inverse reduces to 1.")
    report.figure("test-inverse-table-47.png", "Table 4.7 shows the initialization and three Euclidean updates.")

    report.p("<b>Batch import.</b> The Calculator upload dialog imports the repository's demo-operands.json file. The parser "
             "loads four entries. The second pair supplies 02 and 87, displayed as 2 and 87 in the input fields.", "label")
    report.pair(("test-upload-dialog.png", "The file dialog exposes accepted formats, sample files and input limits."),
                ("test-upload-success.png", "The completion toast names the file and confirms that four pairs were loaded."))
    report.figure("test-upload-parsed.png", "The selected second pair fills A and B and immediately displays notation conversions.")

    report.p("<b>Non-invertible input.</b> Submitting hex 11B in the AES field reduces the operand to zero. "
             "The error links to the initial gcd state and explains why the inverse is undefined.", "label")
    report.figure("test-zero-inverse-alert.png", "The structured alert shows the zero-element error and offers the Step 0 trace.", max_width=390)
    report.figure("test-zero-inverse-gcd.png", "Opening the trace shows B<sub>3</sub> = 0 and A<sub>3</sub>(x) = gcd = 11B.")

    report.p("<b>Invalid notation and oversized input.</b> In Hex mode, 5G is rejected at character position 2 "
             "while the valid second operand remains convertible. On the Reduce path, x<super>4096</super> "
             "crosses the trace limit and produces the exact AES-field remainder 5E.", "label")
    report.figure("test-invalid-notation.png", "Input A shows the invalid character and position. Input B shows hex 83, "
                  "binary 10000011 and its polynomial expansion.")
    report.figure("test-oversized-reduction.png", "The 4,097-bit polynomial is reduced to the seven-bit value 5E. "
                  "The condensed trace records the original and reduced widths.")

    report.p("<b>Lightning Round and run outputs.</b> Practice mode confirms answer feedback without a timer. "
             "The run card consolidates the completed pytest and independent-audit outputs.", "label")
    report.pair(("test-lightning-round.png", "Lightning Round highlights the correct response and explains the arithmetic."),
                ("test-suite-audit.png", "The final pytest and independent-audit results for the report revision."))


def outcomes(report, evidence):
    report.heading("performance", "8. Performance")
    report.p("The reference benchmark ran ten traced inverses per field and operand density with seed 455. "
             "The highest mean in the original run was <b>133.6 ms</b>, for a dense 571-bit inverse. "
             f"A rerun at the report revision measured {evidence['benchmark_dense_571_ms']:.1f} ms for the same group. "
             "The chart preserves the original measurements. Hardware and trace settings affect elapsed time.")
    report.figure(timing_chart(), "Mean time per fully traced inverse in the six large fields. The values above each bar are milliseconds.")

    report.heading("evaluation", "9. User evaluation")
    report.table("Participants in the three AUB usability sessions", ("Participant", "Program or affiliation"), [
        ("Ahmad Zeinedine", "Computer Science and Engineering · E1"),
        ("Khalil El Kaaki", "Computer and Communications Engineering · E4 · AUB Cryptography Club secretary"),
        ("Issa Agha", "Mechanical Engineering · E2"),
    ], (0.32, 0.68))
    report.figure("student-sessions.jpg", "Three recorded student sessions, shown as a photo strip.", max_height=206)
    report.p("The sessions showed students from different programs using lessons, games and the calculator. They "
             "provided usability observations. For Gap G5, a controlled pre/post study should score explanations of "
             "equivalent XOR and reduction tasks with the same rubric and include an unseen transfer problem.")

    report.heading("project-management", "10. Project management and timeline")
    counts = evidence["source_lines"]
    report.p("<b>November 7-14, 2026.</b> The team committed the plan, parallel milestone specifications, course "
             "guidelines and initial literature review under <b>Related_Findings/</b>.")
    report.p("<b>Mid to late November 2026.</b> Work proceeded in parallel through M1 to M4, followed by integration "
             "(formerly M5), refinements (formerly M6), live deployment checks and student testing.")
    report.p("<b>Late November through December 4, 2026.</b> The team expanded and revised the literature review, "
             "added the Visual lab clock and Bit Runner, improved the Lab Guide, hardened security and finalized the report.")
    report.p(f"<b>Repository.</b> {evidence['commits']} commits by four contributors at {evidence['revision']}. "
             f"Tracked source contains {counts['engine']:,} engine, {counts['api']:,} API, {counts['frontend']:,} frontend "
             f"and {counts['tests']:,} test lines. Counts include blank lines and comments in Python, JavaScript, HTML and CSS.")
    report.p("<b>Tools.</b> Python, FastAPI and vanilla JavaScript power the workbench. Pytest, Playwright, Ruff and "
             "pip-audit support verification. GitHub Actions, Render and Cloudflare support delivery.")

    report.heading("conclusion", "11. Limitations, conclusion and future work")
    report.p("<b>Limitations, ethics and AI use.</b> The transparent engine uses non-constant-time execution [7]. "
             "Student sessions were informal and the stills come from recorded sessions described by the team as consented. "
             "The application uses no accounts or persistent personal records. The optional AI Guide sends bounded context to "
             "its provider. The team used AI for coding, drafting and review support and retained responsibility for the design, "
             "tests and claims.")
    report.p("<b>Conclusion.</b> One exact engine supports all required operations and degrees, including textbook "
             "traces and live arithmetic proofs. The audit and browser evidence show how the same mathematical contract "
             "holds from the API to the workbench.")
    report.p("<b>Future work.</b> Run the controlled pre/post learning study. Add a constant-time teaching comparison "
             "and a normal-basis inversion example. Move Guide rate limits to a shared store if deployment scales horizontally.")


REFERENCES = [
    (1, "Lidl, R., and Niederreiter, H. (1994). <i>Introduction to finite fields and their applications</i> "
        "(rev. ed.). Cambridge University Press.", "https://doi.org/10.1017/CBO9781139172769"),
    (2, "Stallings, W. (2020). <i>Cryptography and network security: Principles and practice</i> "
        "(8th ed.). Pearson.", ""),
    (3, "National Institute of Standards and Technology. (2023). <i>Advanced Encryption Standard (AES)</i> "
        "(FIPS 197, updated).", "https://csrc.nist.gov/pubs/fips/197/final"),
    (4, "Dworkin, M. (2007). <i>Galois/Counter Mode (GCM) and GMAC</i> (NIST SP 800-38D).",
        "https://csrc.nist.gov/pubs/sp/800/38d/final"),
    (5, "Dworkin, M. (2010). <i>The XTS-AES mode for confidentiality on storage devices</i> (NIST SP 800-38E).",
        "https://csrc.nist.gov/pubs/sp/800/38e/final"),
    (6, "Chen, L., Moody, D., Regenscheid, A., Robinson, A., and Randall, K. (2023). "
        "<i>Elliptic curve domain parameters</i> (NIST SP 800-186).", "https://csrc.nist.gov/pubs/sp/800/186/final"),
    (7, "Kocher, P. C. (1996). Timing attacks on implementations of Diffie-Hellman, RSA, DSS, and other systems. "
        "<i>CRYPTO '96</i>, 104-113.", "https://doi.org/10.1007/3-540-68697-5_9"),
    (8, "Atkinson, R. K., Derry, S. J., Renkl, A., and Wortham, D. (2000). Learning from examples. "
        "<i>Review of Educational Research</i>, 70(2), 181-214.", "https://doi.org/10.2307/1170661"),
    (9, "Kalyuga, S., Ayres, P., Chandler, P., and Sweller, J. (2003). The expertise reversal effect. "
        "<i>Educational Psychologist</i>, 38(1), 23-31.", "https://doi.org/10.1207/S15326985EP3801_4"),
    (10, "Naps, T. L., et al. (2002). Exploring the role of visualization and engagement in computer science education. "
         "<i>ITiCSE Working Group Reports</i>, 131-152.", "https://doi.org/10.1145/960568.782998"),
    (11, "Sailer, M., and Homner, L. (2020). The gamification of learning: A meta-analysis. "
         "<i>Educational Psychology Review</i>, 32(1), 77-112.", "https://doi.org/10.1007/s10648-019-09498-w"),
    (12, "MathWorks. <i>gf: Create Galois field array</i> [software documentation].",
         "https://www.mathworks.com/help/comm/ref/gf.html"),
    (13, "The Sage Developers. <i>SageMath</i> [software].", "https://www.sagemath.org/"),
    (14, "Hostetter, M. <i>galois: A NumPy extension for Galois fields</i> [software].",
         "https://github.com/mhostetter/galois"),
    (15, "MiniWebtool. <i>Ring and field calculator</i> [web application].", "https://miniwebtool.com/ring-and-field-calculator/"),
    (16, "Tervo, R. (2013). <i>GF(2<super>m</super>) calculator</i> [web application]. University of New Brunswick.",
         "https://www.ece.unb.ca/cgi-bin/tervo/calc2.pl"),
    (17, "Ma, J., Tao, J., Mayo, J., Shene, C.-K., Keranen, M., and Wang, C. (2016). AESvisual: A visualization tool for "
         "the AES cipher. <i>ITiCSE '16</i>, 230-235.", "https://doi.org/10.1145/2899415.2899425"),
    (18, "CrypTool Project. <i>AES (step-by-step)</i> [web application].",
         "https://www.cryptool.org/en/cto/aes-step-by-step"),
    (19, "Ben-Or, M. (1981). Probabilistic algorithms in finite fields. <i>22nd Annual Symposium on Foundations of "
         "Computer Science</i>, 394-398.", "https://doi.org/10.1109/SFCS.1981.37"),
    (20, "Tao, J., Ma, J., Keranen, M., Mayo, J., and Shene, C.-K. (2012). ECvisual: A visualization tool for elliptic "
         "curve based ciphers. <i>SIGCSE '12</i>, 571-576.", "https://doi.org/10.1145/2157136.2157298"),
    (21, "Roediger, H. L., and Karpicke, J. D. (2006). Test-enhanced learning. "
         "<i>Psychological Science</i>, 17(3), 249-255.", "https://doi.org/10.1111/j.1467-9280.2006.01693.x"),
    (22, "Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., and Mariman, R. (2025). Generative AI without "
         "guardrails can harm learning. <i>Proceedings of the National Academy of Sciences</i>, 122(26), e2422633122.",
         "https://doi.org/10.1073/pnas.2422633122"),
]


def references(report):
    report.heading("references", "References")
    report.p(f"The entries below are cited in this report. See the {link('complete 78-source review on GitHub', REVIEW)} "
             "for the annotated bibliography and literature matrix.")
    for number, citation, url in REFERENCES:
        source = f" {link('Source', url)}" if url else ""
        report.p(f"<b>[{number}]</b> {citation}{source}", "reference")


def main():
    rl_config.useA85 = 0
    evidence = json.loads((FIGURES / "verification-results.json").read_text(encoding="utf-8"))
    report = Report()
    cover_and_summary(report, evidence)
    introduction_and_mathematics(report)
    literature_review(report)
    system_design(report)
    platform_features(report)
    security(report)
    verification(report, evidence)
    outcomes(report, evidence)
    references(report)

    temporary_output = OUT.with_suffix(".pdf.tmp")
    document = ReportDocument(
        str(temporary_output), pagesize=A4, leftMargin=MARGIN - 6, rightMargin=MARGIN - 6, topMargin=41, bottomMargin=45,
        allowSplitting=True,
    )
    document.multiBuild(report.story, onFirstPage=page_furniture, onLaterPages=page_furniture)
    temporary_output.replace(OUT)


if __name__ == "__main__":
    main()
