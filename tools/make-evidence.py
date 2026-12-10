"""Convert the evidence originals in public/images/evidence to WebP.

Images are resized to a sensible width; PDFs are rendered at 150 dpi.
Run from the project root: python tools/make-evidence.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path("public/images/evidence")
MAX_W = 1400


def save_webp(im: Image.Image, out: Path) -> None:
    im = im.convert("RGB")
    if im.width > MAX_W:
        h = round(im.height * MAX_W / im.width)
        im = im.resize((MAX_W, h), Image.LANCZOS)
    im.save(out, "WEBP", quality=82, method=6)
    print(out, im.size)


def from_image(name: str, out: str) -> None:
    save_webp(Image.open(ROOT / name), ROOT / out)


def from_pdf(name: str, out: str) -> None:
    import fitz  # pymupdf

    doc = fitz.open(ROOT / name)
    page = doc[0]
    pix = page.get_pixmap(dpi=150)
    tmp = ROOT / (out + ".png")
    pix.save(tmp)
    save_webp(Image.open(tmp), ROOT / out)
    tmp.unlink()


for src, dst in [
    ("Letter from UAK.jpg", "uak-letter.webp"),
    ("Letter of recommendation by AIM.jpeg", "aim-letter.webp"),
    ("CS50p (1).jpeg", "cs50p.webp"),
    ("CS50x Harvard certificate.png", "cs50x.webp"),
    ("Trinity Grade 8 .jpeg", "trinity-grade-8.webp"),
]:
    from_image(src, dst)

for src, dst in [
    ("Shaurya_Karmakar_Tinker_Champ_certificate.pdf", "tinker-champ-certificate.webp"),
    ("ATL@ISB.pdf", "atl-isb-certificate.webp"),
]:
    from_pdf(src, dst)
