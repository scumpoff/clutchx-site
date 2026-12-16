#!/usr/bin/env python3
"""Génère les images de partage (Open Graph) du site, en français et en anglais.

Usage (depuis le dossier site/) : python3 outils/og.py
Nécessite Pillow et les polices Arial de macOS. Les images produites sont commitées :
le site n'en a besoin qu'une fois.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

IMG = Path(__file__).resolve().parent.parent / "static" / "assets" / "img"
BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
REG = "/System/Library/Fonts/Supplemental/Arial.ttf"

TEXTES = {
    "fr": ("Ton PC,", "sans le lag.", "Optimiseur Windows pour le jeu", "Tout est réversible · 50 € une fois"),
    "en": ("Your PC,", "minus the lag.", "Windows optimizer for gaming", "Everything is reversible · €50 once"),
}


def image(lang: str) -> None:
    w, h = 1200, 630
    fond = Image.new("RGB", (w, h), (5, 5, 5))
    lueur = Image.new("RGB", (w, h), (0, 0, 0))
    ImageDraw.Draw(lueur).ellipse((500, -300, 1400, 250), fill=(140, 8, 30))
    fond = Image.blend(fond, lueur.filter(ImageFilter.GaussianBlur(140)), 0.6)
    d = ImageDraw.Draw(fond)
    for x in range(0, w, 40):
        d.line((x, 0, x, h), fill=(14, 14, 14))
    for y in range(0, h, 40):
        d.line((0, y, w, y), fill=(14, 14, 14))

    capture = Image.open(IMG / "app-accueil.jpg").resize((720, 450))
    masque = Image.new("L", capture.size, 255)
    md = ImageDraw.Draw(masque)
    md.polygon([(692, 0), (720, 0), (720, 28)], fill=0)
    md.polygon([(0, 422), (0, 450), (28, 450)], fill=0)
    fond.paste(capture, (560, 130), masque)

    logo = Image.open(IMG / "logo-512.png").resize((84, 84))
    fond.paste(logo, (70, 70), logo)

    t1, t2, t3, t4 = TEXTES[lang]
    gros = ImageFont.truetype(BOLD, 64)
    d.text((172, 92), "Unlag", font=ImageFont.truetype(BOLD, 40), fill=(246, 246, 241))
    d.text((70, 215), t1, font=gros, fill=(246, 246, 241))
    d.text((70, 290), t2, font=gros, fill=(246, 246, 241))
    d.rectangle((72, 382, 128, 388), fill=(255, 20, 56))
    petit = ImageFont.truetype(REG, 27)
    d.text((70, 415), t3, font=petit, fill=(169, 169, 162))
    d.text((70, 455), t4, font=petit, fill=(169, 169, 162))
    fond.save(IMG / f"og-{lang}.jpg", quality=86)


if __name__ == "__main__":
    for langue in TEXTES:
        image(langue)
    print("Images de partage écrites dans", IMG)
