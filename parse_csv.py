"""Parse lls_qa_element.csv and output structured test data for Ref 1-10 to JSON."""
import csv
import io
import json
import re

# Decode with GBK
with open('lls_qa_element.csv', 'rb') as f:
    raw = f.read()
text = raw.decode('gbk')

reader = csv.reader(io.StringIO(text))
rows = list(reader)

header = rows[0]
test_cases = []

for i, row in enumerate(rows):
    if i == 0:
        continue
    ref = row[0].strip()
    try:
        ref_num = int(ref)
    except:
        continue
    if ref_num > 10:
        continue
    
    dl = row[5].strip() if len(row) > 5 else ''
    click_match = re.search(r'clickID:\s*"([^"]*)"', dl)
    
    url = row[6].strip() if len(row) > 6 else ''
    cls = row[7].strip() if len(row) > 7 else ''
    name = row[8].strip() if len(row) > 8 else ''
    
    case = {
        "ref": ref_num,
        "section": row[1].strip(),
        "requirement": row[2].strip(),
        "description": row[3].strip(),
        "implement_notes": row[4].strip()[:200],
        "clickID": click_match.group(1) if click_match else None,
        "event_type": "CLICK" if click_match else "PAGEVIEW",
        "url": url,
        "css_class": cls,
        "name": name,
        "data_layer_raw": dl[:500]
    }
    test_cases.append(case)

# Write output
with open('test_cases_ref1_10.json', 'w', encoding='utf-8') as f:
    json.dump({"header": header, "cases": test_cases}, f, ensure_ascii=False, indent=2)

print(f"Wrote {len(test_cases)} test cases to test_cases_ref1_10.json")
print(f"Header: {header}")
