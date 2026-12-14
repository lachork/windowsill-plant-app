"""Make the Windowsill QR code PNG and a printable one-page card.
Usage: python tools/make_qr.py https://<user>.github.io/windowsill-plant-app/ qr
"""
import base64, html, os, sys
import qrcode
from qrcode.constants import ERROR_CORRECT_M

url, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
qr = qrcode.QRCode(error_correction=ERROR_CORRECT_M, box_size=16, border=4)  # border 4 = standard quiet zone
qr.add_data(url)
qr.make(fit=True)
png = os.path.join(out, 'windowsill-qr.png')
qr.make_image(fill_color='#17452c', back_color='white').save(png)
b64 = base64.b64encode(open(png, 'rb').read()).decode()

POT = '''<svg viewBox="0 0 100 122" width="120" height="146" aria-hidden="true">
<g transform="rotate(-52 50 68)"><ellipse cx="50" cy="53" rx="10" ry="15" fill="#3f9a5c"/></g>
<g transform="rotate(-26 50 68)"><ellipse cx="50" cy="49" rx="10" ry="19" fill="#2c7a47"/></g>
<g transform="rotate(0 50 68)"><ellipse cx="50" cy="46" rx="10" ry="22" fill="#3f9a5c"/></g>
<g transform="rotate(26 50 68)"><ellipse cx="50" cy="49" rx="10" ry="19" fill="#2c7a47"/></g>
<g transform="rotate(52 50 68)"><ellipse cx="50" cy="53" rx="10" ry="15" fill="#3f9a5c"/></g>
<path d="M24 77h52l-6 40a3 3 0 0 1-3 2.6H33a3 3 0 0 1-3-2.6Z" fill="#c8643b"/>
<rect x="19" y="66" width="62" height="13" rx="3.5" fill="#b0532d"/>
<rect x="44" y="83" width="12" height="28" rx="6" fill="#5ea3ff"/></svg>'''

card = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Windowsill – scan to install</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
@font-face {{ font-family: Outfit; src: url('../fonts/Outfit-latin.woff2') format('woff2'); font-weight: 100 900; }}
@font-face {{ font-family: 'Nunito Sans'; src: url('../fonts/NunitoSans-latin.woff2') format('woff2'); font-weight: 200 1000; }}
@page {{ size: A4 portrait; margin: 0; }}
* {{ box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
body {{ margin: 0; font-family: 'Nunito Sans', system-ui, sans-serif; color: #17261c; background: #eef3ef; }}
.page {{ width: 210mm; min-height: 297mm; margin: 0 auto; background: #fff; display: flex; flex-direction: column; align-items: center; }}
.band {{ width: 100%; background: #17452c; color: #fff; text-align: center; padding: 18mm 10mm 0; }}
.band h1 {{ font-family: Outfit, sans-serif; font-size: 48pt; margin: 0 0 4mm; letter-spacing: -.01em; }}
.band p {{ margin: 0 0 6mm; font-size: 15pt; color: #cfe3d5; }}
.ledge {{ width: 100%; height: 6mm; background: #0e2f1d; border-top: 1.2mm solid #2a6a45; }}
.qr {{ margin: 16mm 0 8mm; padding: 6mm; border: 1mm solid #17452c; border-radius: 8mm; }}
.qr img {{ width: 95mm; height: 95mm; display: block; image-rendering: pixelated; }}
.lines {{ text-align: center; font-size: 18pt; line-height: 1.5; }}
.lines strong {{ font-family: Outfit, sans-serif; font-size: 22pt; color: #17452c; display: block; }}
.url {{ margin-top: 10mm; font-size: 11pt; color: #536459; word-break: break-all; padding: 0 20mm; text-align: center; }}
@media screen {{ .page {{ margin: 8mm auto; box-shadow: 0 4px 24px rgba(0,0,0,.12); }} }}
</style></head>
<body><main class="page">
  <div class="band"><h1>Windowsill</h1><p>A calm little helper for your houseplants</p>{POT}</div>
  <div class="ledge"></div>
  <div class="qr"><img src="data:image/png;base64,{b64}" alt="QR code that opens the Windowsill app"></div>
  <div class="lines"><strong>Scan with your phone camera</strong>
  Then tap Share → Add to Home Screen (iPhone) or Install (Android)</div>
  <p class="url">{html.escape(url)}</p>
</main></body></html>'''
open(os.path.join(out, 'windowsill-card.html'), 'w', encoding='utf-8').write(card)
print('wrote', png, 'and windowsill-card.html')
