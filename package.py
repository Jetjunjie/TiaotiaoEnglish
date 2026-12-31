from base64 import b64encode
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
page = (root / 'index.html').read_text()
page = page.replace('<link rel="stylesheet" href="style.css">', '<style>' + (root / 'style.css').read_text() + '</style>')
for script in ['lessons.js', 'course.js', 'voices.js', 'practice.js', 'study.js', 'app.js']:
    page = page.replace(f'<script src="{script}"></script>', '<script>' + (root / script).read_text() + '</script>')
for asset in ['cat.svg', 'forest.svg']:
    page = page.replace(asset, 'data:image/svg+xml;base64,' + b64encode((root / asset).read_bytes()).decode())
(root / 'Tiaotiao-English.html').write_text(page)
with ZipFile(root / 'Tiaotiao-English.zip', 'w', ZIP_DEFLATED) as archive:
    for image in root.glob('preview-*.png'):
        archive.write(image, 'Tiaotiao-English/' + image.name)
    for name in ['course.js','study.js','units.txt','build_course.py']:
        archive.write(root / name, 'Tiaotiao-English/' + name)
    archive.write(root / '启动英语练习.command', 'Tiaotiao-English/启动英语练习.command')
    for name in ['index.html', 'style.css', 'cat.svg', 'forest.svg', 'lessons.js', 'app.js', 'package.py', 'import_pdf.py', 'README.md', 'voices.js', 'practice.js', 'server.cjs', 'speech.cjs', 'package.json', 'package-lock.json']:
        archive.write(root / name, 'Tiaotiao-English/' + name)
