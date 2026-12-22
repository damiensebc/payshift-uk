from pathlib import Path
import shutil, zipfile
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parent.parent
BUILD, DIST = ROOT / "product" / "build", ROOT / "product" / "dist"
ICS = ROOT / "dist" / "downloads" / "uk-employer-2027-deadlines.ics"
NAVY, PURPLE, WHITE = "0F172A", "7C3AED", "FFFFFF"
THIN = Side(border_style="thin", color="CBD5E1")
GRID = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

def banner(ws, title, sub, cols):
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=cols)
    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=cols)
    c1 = ws.cell(1, 1, title); c1.fill = PatternFill("solid", fgColor=NAVY); c1.font = Font(name="Calibri", size=14, bold=True, color=WHITE)
    c2 = ws.cell(2, 1, sub); c2.fill = PatternFill("solid", fgColor="1E293B"); c2.font = Font(name="Calibri", size=10, italic=True, color="CBD5E1")

def build_payroll_wb(out: Path, brand="PayShift UK"):
    wb = Workbook(); ws = wb.active; ws.title = "NLW 2027 Budget"
    banner(ws, f"{brand} — April 2027 NLW & Employer Cost Budgeter", "£13.21 (21+), £11.27 (18–20), £8.31 (16–17/Apprentice) + 15% Employer NI + 3% Pension", 8)
    for i, h in enumerate(["Role / Staff Name", "Age Band", "Hrs/Wk", "2027 Rate (£)", "Annual Gross (£)", "Employer NI (£)", "3% Pension (£)", "Total Cost (£)"], 1):
        c = ws.cell(4, i, h); c.fill = PatternFill("solid", fgColor=PURPLE); c.font = Font(bold=True, color=WHITE); c.border = GRID
    sample = [("Barista (Example)", "21+", 32, 13.21), ("Supervisor (Example)", "21+", 37.5, 14.50), ("Saturday Staff", "16-17", 8, 8.31)]
    for r, (n, ab, h, rate) in enumerate(sample, 5):
        ws.cell(r, 1, n).border = GRID; ws.cell(r, 2, ab).border = GRID; ws.cell(r, 3, h).border = GRID
        c4 = ws.cell(r, 4, rate); c4.number_format = "£#,##0.00"; c4.border = GRID
        c5 = ws.cell(r, 5, f"=C{r}*D{r}*52"); c5.number_format = "£#,##0.00"; c5.border = GRID
        c6 = ws.cell(r, 6, f"=MAX(0,E{r}-5000)*0.15"); c6.number_format = "£#,##0.00"; c6.border = GRID
        c7 = ws.cell(r, 7, f"=MAX(0,MIN(E{r},50270)-6240)*0.03"); c7.number_format = "£#,##0.00"; c7.border = GRID
        c8 = ws.cell(r, 8, f"=E{r}+F{r}+G{r}"); c8.number_format = "£#,##0.00"; c8.border = GRID
    for r in range(8, 25):
        ws.cell(r, 5, f'=IF(C{r}="","",C{r}*D{r}*52)').number_format = "£#,##0.00"
        ws.cell(r, 6, f'=IF(E{r}="","",MAX(0,E{r}-5000)*0.15)').number_format = "£#,##0.00"
        ws.cell(r, 7, f'=IF(E{r}="","",MAX(0,MIN(E{r},50270)-6240)*0.03)').number_format = "£#,##0.00"
        ws.cell(r, 8, f'=IF(E{r}="","",E{r}+F{r}+G{r})').number_format = "£#,##0.00"
        for c in range(1, 9): ws.cell(r, c).border = GRID
    ws.cell(26, 4, "TEAM TOTAL:").font = Font(bold=True)
    for col_i in (5, 6, 7, 8):
        L = get_column_letter(col_i)
        cell = ws.cell(26, col_i, f"=SUM({L}5:{L}24)"); cell.font = Font(bold=True); cell.number_format = "£#,##0.00"; cell.border = GRID
    for i, w in enumerate([24, 12, 9, 13, 16, 15, 14, 16], 1): ws.column_dimensions[get_column_letter(i)].width = w
    wb.save(out)

def build_recycling_wb(out: Path, brand="PayShift UK"):
    wb = Workbook(); ws = wb.active; ws.title = "Simpler Recycling Audit"
    banner(ws, f"{brand} — Simpler Recycling (<10 FTE) Audit Log", "Deadline: 31 March 2027 (England) — Document all 4 waste streams & collector contracts.", 6)
    for i, h in enumerate(["Site / Area", "Waste Stream", "Bin Labelled?", "Collector Name", "Collection Freq.", "Contract Confirmed?"], 1):
        c = ws.cell(4, i, h); c.fill = PatternFill("solid", fgColor=NAVY); c.font = Font(bold=True, color=WHITE); c.border = GRID
    for r, s in enumerate(["Food Waste", "Paper & Card", "Dry Mixed Recycling", "General Residual"], 5):
        ws.cell(r, 1, "Main Premises").border = GRID; ws.cell(r, 2, s).border = GRID
        for c in range(3, 7): ws.cell(r, c, "Pending").border = GRID
    for i, w in enumerate([20, 22, 14, 22, 16, 20], 1): ws.column_dimensions[get_column_letter(i)].width = w
    wb.save(out)

def zip_dir(src, dst):
    DIST.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(src.rglob("*")):
            if f.is_file(): zf.write(f, arcname=f.relative_to(src))

def main():
    if BUILD.exists(): shutil.rmtree(BUILD)
    t1, t2 = BUILD / "t1", BUILD / "t2"; t1.mkdir(parents=True); t2.mkdir(parents=True)
    build_payroll_wb(t1 / "April-2027-NLW-and-Employer-NI-Budgeter.xlsx")
    build_recycling_wb(t1 / "Simpler-Recycling-2027-Audit-Log.xlsx")
    (t1 / "Spring-2027-Employer-Compliance-Checklist.html").write_text("<!DOCTYPE html><html><head><meta charset='utf-8'><title>Spring 2027 UK Employer Checklist</title></head><body style='font-family:Arial;max-width:780px;margin:32px auto;padding:0 20px;'><h1>Spring 2027 Small Employer Compliance Checklist</h1><ol><li>31 Mar 2027: Separate food, paper/card, dry recycling & residual waste (&lt;10 FTE).</li><li>1 Apr 2027: Apply NLW £13.21 (21+), £11.27 (18–20), £8.31 (16–17/Apprentice).</li><li>6 Apr 2027: Enable mandatory BIK payrolling for cars/vans/medical perks.</li><li>Update handbook for day-one bereavement leave.</li></ol></body></html>", encoding="utf-8")
    if ICS.exists(): shutil.copy2(ICS, t1 / "uk-employer-2027-deadlines.ics")
    (t1 / "README-START-HERE.txt").write_text("PayShift UK — Spring 2027 Small Employer Compliance Pack\n", encoding="utf-8")
    zip_dir(t1, DIST / "PayShift-UK-2027-Employer-Compliance-Pack.zip")

    build_payroll_wb(t2 / "Client-April-2027-NLW-Budgeter-Unbranded.xlsx", "Your Practice")
    build_recycling_wb(t2 / "Client-Simpler-Recycling-Audit-Unbranded.xlsx", "Your Practice")
    (t2 / "5-SME-Client-Compliance-Email-Templates.md").write_text("# 5 Ready-to-Send SME Client Emails (Spring 2027)\n\n## Email 1: NLW £13.21 Rise Alert\n...\n## Email 2: Simpler Recycling 31 Mar 2027\n...\n## Email 3: Mandatory BIK Payrolling\n...\n## Email 4: Apprentice Birthday Trigger Review\n...\n## Email 5: Quarterly Payroll Review Offer\n...\n", encoding="utf-8")
    (t2 / "LICENSE-UNLIMITED-CLIENT-USE.txt").write_text("Unlimited-client white-label licence for UK HR consultants, payroll bureaus & bookkeepers.\n", encoding="utf-8")
    zip_dir(t2, DIST / "PayShift-UK-HR-Bookkeeper-WhiteLabel-Pack.zip")
    print("Built 2 PayShift UK product archives.")

if __name__ == "__main__": main()
