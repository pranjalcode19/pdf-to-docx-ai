from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH


STYLES = {
    "h1": {"size": 18, "bold": True},
    "h2": {"size": 15, "bold": True},
    "h3": {"size": 13, "bold": True},
    "paragraph": {"size": 11, "bold": False},
    "bullet": {"size": 11, "bold": False},
    "table_row": {"size": 10, "bold": False},
    "footer": {"size": 9, "bold": False},
}


def build_docx(classified: list[dict], output_path: str):
    doc = Document()

    # remove default empty paragraph
    for para in doc.paragraphs:
        p = para._element
        p.getparent().remove(p)

    for item in classified:
        block_type = item.get("type", "paragraph")
        text = item.get("text", "").strip()

        if not text or block_type == "ignore":
            continue

        style = STYLES.get(block_type, STYLES["paragraph"])

        if block_type == "table_row":
            cols = [c.strip() for c in text.split("|") if c.strip()]
            if not cols:
                cols = text.split()
            table = doc.add_table(rows=1, cols=len(cols))
            table.style = "Table Grid"
            for j, col in enumerate(cols):
                table.rows[0].cells[j].text = col
            continue

        if block_type == "bullet":
            para = doc.add_paragraph(style="List Bullet")
            text = text.lstrip("-•* ").strip()
        else:
            para = doc.add_paragraph()

        run = para.add_run(text)
        run.font.size = Pt(style["size"])
        run.font.bold = style["bold"]

        if block_type in ("h1", "h2"):
            para.alignment = WD_ALIGN_PARAGRAPH.LEFT

        if block_type == "footer":
            run.font.color.rgb = RGBColor(0x80, 0x80, 0x80)

    doc.save(output_path)
