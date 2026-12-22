from pathlib import Path
import zipfile
DIST = Path(__file__).resolve().parent.parent / "product" / "dist"
for name, n in [("PayShift-UK-2027-Employer-Compliance-Pack.zip", 4), ("PayShift-UK-HR-Bookkeeper-WhiteLabel-Pack.zip", 4)]:
    p = DIST / name
    assert p.exists(), f"Missing {p}"
    with zipfile.ZipFile(p) as zf:
        assert zf.testzip() is None
        assert len(zf.namelist()) >= n
        print(f"PASS: {name} ({len(zf.namelist())} files, {p.stat().st_size:,} bytes)")
