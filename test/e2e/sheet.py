# python3 sheet.py DIR: small copies of all pictures, eight on a sheet, printed as base64 lines (SHEET n ...), so a run can be looked at from its log
import base64, glob, io, sys
from PIL import Image, ImageDraw
files = sorted(glob.glob(sys.argv[1] + '/*.png'))
for n in range(0, len(files), 8):
    part = []
    for f in files[n:n + 8]:
        try: part.append((f.split('/')[-1], Image.open(f).convert('RGB')))
        except OSError: print('unreadable', f)
    if not part: continue
    small = [(name, i.resize((330, round(i.height * 330 / i.width)))) for name, i in part]
    sheet = Image.new('RGB', (340 * len(small), max(i.height for _, i in small) + 16), 'white')
    for k, (name, i) in enumerate(small):
        sheet.paste(i, (340 * k, 16)); ImageDraw.Draw(sheet).text((340 * k + 4, 2), name, fill='black')
    out = io.BytesIO(); sheet.save(out, 'JPEG', quality=62); text = base64.b64encode(out.getvalue()).decode()
    for at in range(0, len(text), 6000): print(f'SHEET {n // 8} {text[at:at + 6000]}')
