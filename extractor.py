import fitz


def extract_blocks(pdf_path: str) -> list[dict]:
    doc = fitz.open(pdf_path)
    pages = []

    for page_num, page in enumerate(doc):
        blocks = []
        for block in page.get_text("dict")["blocks"]:
            if block["type"] != 0:  # skip images
                continue

            for line in block["lines"]:
                text = " ".join(span["text"] for span in line["spans"]).strip()
                if not text:
                    continue

                # use the dominant span for font info
                dominant = max(line["spans"], key=lambda s: len(s["text"]))
                blocks.append({
                    "text": text,
                    "size": round(dominant["size"], 1),
                    "bold": "Bold" in dominant["font"] or dominant["flags"] & 2**4,
                    "page": page_num + 1,
                    "y": round(line["bbox"][1], 1),
                })

        pages.append(blocks)

    doc.close()
    return pages
