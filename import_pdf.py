import json
import re
import sys
from pathlib import Path

import pymupdf

rows = []
with pymupdf.open(sys.argv[1]) as document:
    for page in list(document)[2:]:
        lines = []
        for line in page.get_text().splitlines()[4:]:
            if not line.isdigit():
                lines.append(line.strip())
                continue
            assert int(line) == len(rows) + 1, (line, lines)
            split = next(index for index, text in enumerate(lines) if re.search('[一-鿿]', text))
            english = ' '.join(lines[:split]).strip()
            chinese = ''.join(lines[split:])
            assert english and chinese and re.search('[a-zA-Z]', english), (line, lines)
            rows.append([english, chinese])
            lines = []
        assert not lines, lines
assert len(rows) == 1123
Path(__file__).with_name('lessons.js').write_text('const lessons = ' + json.dumps(rows, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
