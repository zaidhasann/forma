import sys
import json
import io
import re
import pymupdf as fitz
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

BULLET_CHARS = ("•", "●", "▪", "◦", "–", "-", "*")
NUMBERED_RE = re.compile(r"^(\d+)[\.\)]\s+(.*)$")


def add_hyperlink(paragraph, url, text, font_size=10.5, bold=False, italic=False):
    part = paragraph.part
    r_id = part.relate_to(
        url,
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
        is_external=True,
    )
    hyperlink = OxmlElement("w:hyperlink")
    hyperlink.set(qn("r:id"), r_id)

    new_run = OxmlElement("w:r")
    rPr = OxmlElement("w:rPr")

    color = OxmlElement("w:color")
    color.set(qn("w:val"), "0563C1")
    rPr.append(color)

    u = OxmlElement("w:u")
    u.set(qn("w:val"), "single")
    rPr.append(u)

    if bold:
        rPr.append(OxmlElement("w:b"))
    if italic:
        rPr.append(OxmlElement("w:i"))

    sz = OxmlElement("w:sz")
    sz.set(qn("w:val"), str(int(font_size * 2)))
    rPr.append(sz)

    new_run.append(rPr)
    t = OxmlElement("w:t")
    t.set(qn("xml:space"), "preserve")
    t.text = text
    new_run.append(t)
    hyperlink.append(new_run)
    paragraph._p.append(hyperlink)


def add_bottom_border(paragraph):
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "6")
    bottom.set(qn("w:space"), "2")
    bottom.set(qn("w:color"), "CCCCCC")
    pBdr.append(bottom)
    pPr.append(pBdr)


def find_link_for_bbox(links, bbox):
    sx0, sy0, sx1, sy1 = bbox
    cx = (sx0 + sx1) / 2
    cy = (sy0 + sy1) / 2
    for link in links:
        uri = link.get("uri")
        rect = link.get("from")
        if uri and rect and rect.x0 <= cx <= rect.x1 and rect.y0 <= cy <= rect.y1:
            return uri
    return None


def convert_pdf_to_docx(input_pdf: str, output_docx: str):
    pdf = fitz.open(input_pdf)
    doc = Document()

    first_page = pdf[0]
    page_w_pt = first_page.rect.width
    page_h_pt = first_page.rect.height

    # Infer margins from first page content bounds, clamped to [28pt, 72pt]
    blocks = first_page.get_text("blocks")
    text_blocks = [b for b in blocks if b[6] == 0 and b[4].strip()]
    if text_blocks:
        left_pt = max(28.0, min(72.0, min(b[0] for b in text_blocks)))
        right_pt = max(28.0, min(72.0, page_w_pt - max(b[2] for b in text_blocks)))
        top_pt = max(28.0, min(64.0, min(b[1] for b in text_blocks)))
        bottom_pt = max(28.0, min(64.0, page_h_pt - max(b[3] for b in text_blocks)))
    else:
        left_pt = right_pt = top_pt = bottom_pt = 40.0

    for section in doc.sections:
        section.page_width = Pt(page_w_pt)
        section.page_height = Pt(page_h_pt)
        section.left_margin = Pt(left_pt)
        section.right_margin = Pt(right_pt)
        section.top_margin = Pt(top_pt)
        section.bottom_margin = Pt(bottom_pt)

    content_width_pt = max(200.0, page_w_pt - left_pt - right_pt)
    source_links_count = 0
    preserved_links_count = 0
    images_extracted = 0
    source_words = 0

    for page_idx, page in enumerate(pdf):
        links = page.get_links()
        source_links_count += sum(1 for l in links if l.get("uri"))
        source_words += len(page.get_text("text").split())

        text_dict = page.get_text("dict", flags=fitz.TEXT_PRESERVE_WHITESPACE)
        spans = []
        for block in text_dict.get("blocks", []):
            if block.get("type") == 0:
                for line in block.get("lines", []):
                    for span in line.get("spans", []):
                        if span.get("text", "").strip():
                            spans.append(span)

        spans.sort(key=lambda s: (round((s["bbox"][1] + s["bbox"][3]) / 2 / 3.0) * 3, s["bbox"][0]))
        visual_lines = []
        for sp in spans:
            cy = (sp["bbox"][1] + sp["bbox"][3]) / 2
            if visual_lines and abs(cy - visual_lines[-1]["cy"]) <= 3.5:
                visual_lines[-1]["spans"].append(sp)
            else:
                visual_lines.append({"cy": cy, "y0": sp["bbox"][1], "y1": sp["bbox"][3], "spans": [sp]})

        prev_y1 = None
        for vline in visual_lines:
            line_spans = sorted(vline["spans"], key=lambda s: s["bbox"][0])
            full_text = "".join(s["text"] for s in line_spans).strip()
            if not full_text:
                continue

            split_idx = None
            for idx in range(len(line_spans) - 1):
                gap = line_spans[idx + 1]["bbox"][0] - line_spans[idx]["bbox"][2]
                if gap > 35:
                    split_idx = idx + 1
                    break

            max_size = max(s["size"] for s in line_spans)
            all_bold = all((s["flags"] & 16) != 0 for s in line_spans if s["text"].strip())
            is_title = page_idx == 0 and prev_y1 is None and max_size >= 15.0
            is_heading = not is_title and (
                max_size >= 13.5 or (all_bold and full_text.isupper() and len(full_text) < 55)
            )

            is_bullet = len(full_text) > 1 and full_text[0] in BULLET_CHARS and full_text[1] in (" ", "\t")
            num_match = NUMBERED_RE.match(full_text) if not is_bullet else None

            if is_title:
                p = doc.add_paragraph(style="Title")
                p.paragraph_format.keep_with_next = True
            elif is_heading:
                p = doc.add_paragraph(style="Heading 1")
                p.paragraph_format.keep_with_next = True
            elif is_bullet:
                p = doc.add_paragraph(style="List Bullet")
                p.paragraph_format.left_indent = Inches(0.25)
                p.paragraph_format.first_line_indent = Inches(-0.15)
                p.paragraph_format.keep_together = True
            elif num_match:
                p = doc.add_paragraph(style="List Number")
                p.paragraph_format.left_indent = Inches(0.25)
                p.paragraph_format.first_line_indent = Inches(-0.15)
                p.paragraph_format.keep_together = True
            else:
                p = doc.add_paragraph(style="Normal")

            v_gap = max(0.0, vline["y0"] - prev_y1) if prev_y1 is not None else 0.0
            p.paragraph_format.line_spacing = 1.04
            p.paragraph_format.space_before = Pt(min(5.0, max(0.0, v_gap - 3.0))) if not is_heading else Pt(5)
            p.paragraph_format.space_after = Pt(1.0 if not is_heading else 2.0)
            prev_y1 = vline["y1"]

            if is_heading and full_text.isupper() and len(full_text) < 55:
                add_bottom_border(p)

            if split_idx is not None:
                p.paragraph_format.tab_stops.add_tab_stop(Pt(content_width_pt), WD_TAB_ALIGNMENT.RIGHT)

            strip_prefix = is_bullet or bool(num_match)
            for idx, sp in enumerate(line_spans):
                if split_idx is not None and idx == split_idx:
                    p.add_run("\t")

                txt = sp["text"]
                if strip_prefix and idx == 0:
                    if is_bullet:
                        txt = txt.lstrip("".join(BULLET_CHARS) + " \t")
                    elif num_match:
                        txt = re.sub(r"^\d+[\.\)]\s+", "", txt)
                    strip_prefix = False
                    if not txt:
                        continue

                size = max(8.5, min(20.0, sp["size"]))
                is_bold = (sp["flags"] & 16) != 0
                is_italic = (sp["flags"] & 2) != 0
                uri = find_link_for_bbox(links, sp["bbox"])

                if uri:
                    preserved_links_count += 1
                    add_hyperlink(p, uri, txt, font_size=size, bold=is_bold, italic=is_italic)
                else:
                    run = p.add_run(txt)
                    run.font.size = Pt(size)
                    run.bold = is_bold
                    run.italic = is_italic
                    if is_heading:
                        run.font.color.rgb = RGBColor(0x11, 0x18, 0x27)

        for img_info in page.get_images(full=True):
            xref = img_info[0]
            try:
                base_img = pdf.extract_image(xref)
                img_bytes = base_img["image"]
                img_p = doc.add_paragraph()
                img_p.add_run().add_picture(io.BytesIO(img_bytes), width=Pt(min(content_width_pt, 400)))
                images_extracted += 1
            except Exception:
                pass

        if page_idx < len(pdf) - 1:
            doc.add_page_break()

    doc.save(output_docx)

    docx_words = sum(len(p.text.split()) for p in doc.paragraphs)
    return {
        "success": True,
        "output": output_docx,
        "source_words": source_words,
        "docx_words": docx_words,
        "source_links": source_links_count,
        "preserved_links": preserved_links_count,
        "images_extracted": images_extracted,
    }


def main():
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Usage: pdf_to_docx.py <input.pdf> <output.docx>"}))
        sys.exit(1)

    result = convert_pdf_to_docx(sys.argv[1], sys.argv[2])
    print(json.dumps(result))


if __name__ == "__main__":
    main()
