from pathlib import Path
import json
import re
import shutil
import subprocess
import sys

root = Path(sys.argv[1] if len(sys.argv) > 1 else "dist") / "reports"
pdftotext = shutil.which("pdftotext")
def flat(value):
    return re.sub(r"\s+", "", value)

for report in json.loads((root / "index.json").read_text(encoding="utf-8"))["reports"]:
    pdf = root / report["slug"] / "report.pdf"
    assert pdf.read_bytes().startswith(b"%PDF-")
    if pdftotext:
        # Preserve content order for mixed Latin/CJK titles; layout heuristics
        # can reorder adjacent font runs even when the PDF displays correctly.
        text = subprocess.check_output([pdftotext, "-raw", "-enc", "UTF-8", str(pdf), "-"], encoding="utf-8")
        assert text.count("\f") > 2, report["slug"]
    else:
        from pypdf import PdfReader
        pages = PdfReader(str(pdf)).pages
        assert len(pages) > 2, report["slug"]
        text = "\n".join(page.extract_text() for page in pages)
    assert flat(report["title"]) in flat(text), report["slug"]
    assert "参考资料" in flat(text), report["slug"]
    print("Verified selectable title and references:", report["slug"], pdf.stat().st_size)
