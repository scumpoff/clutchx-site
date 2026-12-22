#!/usr/bin/env python3
"""Fabrique la démo publique « Aperçu de la version 1.0 » depuis la maquette : python3 site/outils/demo_v2.py
Entrée : design/maquette-v2/clutchx-v2.html. Sortie : site/static/essayer/v2/ (ne rien y modifier à la main).
La page est une simulation : aucune donnée du visiteur n'est lue, aucune requête ne sort (voir sa CSP)."""
import base64, hashlib, io, pathlib, re, shutil, urllib.parse
from PIL import Image
site = pathlib.Path(__file__).resolve().parents[1]
sortie = site / 'static/essayer/v2'
t = (site.parent / 'design/maquette-v2/clutchx-v2.html').read_text()
css = re.search(r'<style>(.*?)</style>', t, re.S)[1]
js = t[t.index('<script>') + 8:t.rindex('</script>')]
for a, b in (('Maquette, avec une <select', 'Aperçu de la version 1.0, avec une <select'), ('Affichée en exemple dans cette maquette', 'Affichée en exemple dans cette démo'),
             ('Essayer une panne (maquette)', 'Essayer une panne (démo)'), ('Seulement dans la maquette. L’analyse', 'Seulement dans la démo. L’analyse')):
    assert js.count(a) == 1, a
    js = js.replace(a, b)
js = re.sub(r'^\s*//.*\n', '', js, flags=re.M)
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
assert not re.search(r'[Mm]aquette', js + css), 'mention de la maquette restée'
if sortie.exists():
    shutil.rmtree(sortie)
(sortie / 'i').mkdir(parents=True)
faits = {}
def ext(m, prefixe):
    genre, brut = m[1], base64.b64decode(m[2])
    cle = hashlib.sha256(brut).hexdigest()[:12]
    if cle not in faits:
        if genre == 'image/svg+xml':
            nom, donnees = cle + '.svg', brut
        elif genre == 'image/webp':
            nom, donnees = cle + '.webp', brut
        else:
            im = Image.open(io.BytesIO(brut)); s = io.BytesIO()
            im.save(s, 'WEBP', quality=80, method=5)
            nom, donnees = (cle + '.webp', s.getvalue()) if s.tell() < len(brut) else (cle + ('.jpg' if genre.endswith('jpeg') else '.png'), brut)
        (sortie / 'i' / nom).write_bytes(donnees)
        faits[cle] = nom
    return prefixe + 'i/' + faits[cle]
motif = re.compile(r'data:(image/[a-z+]+);base64,([A-Za-z0-9+/=]+)')
css, js = motif.sub(lambda m: ext(m, ''), css), motif.sub(lambda m: ext(m, ''), js)
(sortie / 'demo.css').write_text(css); (sortie / 'demo.js').write_text(js)
(sortie / 'index.html').write_text('''<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>ClutchX : aperçu de la version 1.0 (démo)</title><link rel="icon" href="../../favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="demo.css"></head><body><noscript>La démo a besoin de JavaScript.</noscript><script src="demo.js"></script></body></html>
''')
ko = sum(f.stat().st_size for f in sortie.rglob('*') if f.is_file()) // 1024
print(len(faits), 'images,', ko, 'Ko')
