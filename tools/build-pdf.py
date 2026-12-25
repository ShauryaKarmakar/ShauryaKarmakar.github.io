"""Build the A4 PDF archive and regenerate the CV PDF.

Every page is printed by headless Chrome, in the fixed order below, and the
separate PDFs are merged into one file. Run from the project root:

    python tools/build-pdf.py

The preview server must be running on 127.0.0.1:4322, serving public/.
"""
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from pypdf import PdfReader, PdfWriter

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
BASE = "http://127.0.0.1:4322"
CHROME = Path(
    os.environ.get("CHROME")
    or shutil.which("google-chrome")
    or r"C:\Program Files\Google\Chrome\Application\chrome.exe"
)

ORDER = [
    "work.html",
    "about.html",
    "learn-more.html",
    "learning-from-others.html",
    "industry.html",
    "beyond.html",
    "development.html",
    "next.html",
]

COVER = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Shaurya Karmakar — Portfolio archive</title>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: #fff; color: #101014; }
  body {
    font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
    padding: 20mm 22mm;
    line-height: 1.5;
  }
  .site {
    margin: 0 0 3mm;
    font-size: 12pt;
    font-weight: 600;
  }
  .site + .kicker { margin-top: 10mm; }
  .site a { color: #101014; text-decoration: underline; text-underline-offset: 3px; }
  .kicker {
    font-family: ui-monospace, "Courier New", monospace;
    font-size: 10pt;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: #a3175f;
  }
  h1 {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 40pt;
    line-height: 1.02;
    font-weight: 600;
    margin: 8mm 0 5mm;
    letter-spacing: -0.01em;
  }
  .rule { height: 1px; background: #101014; margin: 8mm 0; }
  .lede { font-size: 12.5pt; color: #23232a; max-width: 120mm; }
  .meta {
    font-family: ui-monospace, "Courier New", monospace;
    font-size: 9pt;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #4a4a55;
    margin-top: 6mm;
  }
  h2 {
    font-family: ui-monospace, "Courier New", monospace;
    font-size: 9.5pt;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    margin: 10mm 0 4mm;
    padding-bottom: 2mm;
    border-bottom: 1px solid #c9c6d2;
  }
  ol { margin: 0; padding-left: 7mm; font-size: 11pt; }
  li { margin-bottom: 2.4mm; }
  li span { color: #4a4a55; }
  .foot {
    position: absolute;
    left: 22mm;
    right: 22mm;
    bottom: 18mm;
    font-size: 9pt;
    color: #4a4a55;
    border-top: 1px solid #c9c6d2;
    padding-top: 3mm;
  }
</style>
</head>
<body>
  <p class="site">Website: <a href="https://shauryakarmakar.github.io">https://shauryakarmakar.github.io</a></p>
  <p class="site">How AI was used: <a href="https://shauryakarmakar.github.io/declarations.html">https://shauryakarmakar.github.io/declarations.html</a></p>
  <p class="kicker">Portfolio · 2026</p>
  <h1>Shaurya<br>Karmakar</h1>
  <p class="meta">Immersive Software Engineering · University of Limerick</p>
  <div class="rule"></div>
  <p class="lede">Archive of the live portfolio: five projects, seven short reflections, and the curriculum vitae. Printed from shauryakarmakar.github.io in December 2026.</p>

  <h2>Contents</h2>
  <ol>
    <li>Selected work <span>— five projects</span></li>
    <li>About me <span>— profile, skills, direction</span></li>
    <li>Learn more <span>— three values with their evidence</span></li>
    <li>What I learned from others <span>— four talks and events</span></li>
    <li>Professional &amp; industry <span>— Career Connect and employer conversations</span></li>
    <li>Beyond the classroom <span>— three contributions with letters</span></li>
    <li>How I developed this year <span>— three activities and records</span></li>
    <li>Where am I going next? <span>— five goals, self-assessment, resources</span></li>
    <li>Curriculum vitae</li>
    <li>How AI was used</li>
  </ol>

  <p class="foot">Live: https://shauryakarmakar.github.io/ · Email: shauryakarmakar@gmail.com · LinkedIn: https://www.linkedin.com/in/shaurya-karmakar/</p>
</body>
</html>
"""


def print_pdf(url: str, out: Path, profile: Path | None = None) -> None:
    cmd = [
        str(CHROME),
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--no-first-run",
        "--no-default-browser-check",
        "--no-pdf-header-footer",
        "--virtual-time-budget=10000",
        f"--print-to-pdf={out}",
        url,
    ]
    if profile is not None:
        cmd.insert(-2, f"--user-data-dir={profile}")
    for attempt in range(1, 4):
        try:
            subprocess.run(
                cmd,
                check=True,
                timeout=120,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            print("printed", url, out.stat().st_size, flush=True)
            return
        except (subprocess.TimeoutExpired, subprocess.CalledProcessError) as exc:
            print("retry", attempt, url, exc, flush=True)
    raise SystemExit(f"could not print {url}")


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        tmpdir = Path(tmp)

        cover = tmpdir / "cover.html"
        cover.write_text(COVER, encoding="utf-8")

        parts = []
        cover_pdf = tmpdir / "00-cover.pdf"
        print_pdf(cover.as_uri(), cover_pdf, tmpdir / "profile-cover")
        parts.append(cover_pdf)

        for i, page in enumerate(ORDER, start=1):
            out = tmpdir / f"{i:02d}-{page.replace('.html', '')}.pdf"
            print_pdf(f"{BASE}/{page}", out, tmpdir / f"profile-{i}")
            parts.append(out)

        cv_pdf = tmpdir / "cv.pdf"
        print_pdf(f"{BASE}/cv/Shaurya-Karmakar-CV.html", cv_pdf, tmpdir / "profile-cv")
        parts.append(cv_pdf)

        # The declarations close the archive, so they are always its last page.
        decl_pdf = tmpdir / "declarations.pdf"
        print_pdf(f"{BASE}/declarations.html", decl_pdf, tmpdir / "profile-declarations")
        parts.append(decl_pdf)

        writer = PdfWriter()
        for part in parts:
            reader = PdfReader(str(part))
            for page in reader.pages:
                writer.add_page(page)

        writer.add_metadata(
            {
                "/Title": "Shaurya Karmakar — Portfolio archive (2026)",
                "/Author": "Shaurya Karmakar",
                "/Subject": "Immersive Software Engineering, University of Limerick",
                "/Keywords": "portfolio, software engineering, University of Limerick",
            }
        )

        # Chrome stores photographs uncompressed; re-save them as JPEG.
        for page in writer.pages:
            for image in page.images:
                raw = image.indirect_reference.get_object() if image.indirect_reference else {}
                if "/SMask" in raw:  # a transparent layer, not a photograph
                    continue
                try:
                    picture = image.image.convert("RGB")
                    picture.thumbnail((1300, 1300))
                    image.replace(picture, quality=80)
                except Exception as exc:  # keep the original picture
                    print("kept", image.name, exc)
        writer.compress_identical_objects()

        archive = PUBLIC / "cv" / "Shaurya-Karmakar-Portfolio-Archive.pdf"
        with archive.open("wb") as fh:
            writer.write(fh)
        print("archive pages:", len(writer.pages), archive.stat().st_size)

        # The CV page is the last part; copy it over the download on the site.
        (PUBLIC / "cv" / "Shaurya-Karmakar-CV.pdf").write_bytes(cv_pdf.read_bytes())
        print("cv pages:", len(PdfReader(str(cv_pdf)).pages))


if __name__ == "__main__":
    main()
