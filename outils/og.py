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
    "fr": ("Tout ton PC,", "réglé pour clutch.", "Tout reste réversible.", "284 réglages expliqués · 50 € une seule fois"),
    "en": ("Your whole PC,", "tuned to clutch.", "Everything stays reversible.", "284 explained settings · €50, one time"),
}


def image(lang: str) -> None:
    """Style « Premium sobre » : noir profond, une lueur grise discrète sous la capture, aucun décor.
    Le seul rouge est le X du logotype."""
    w, h = 1200, 630
    fond = Image.new("RGB", (w, h), (5, 5, 5))
    lueur = Image.new("RGB", (w, h), (0, 0, 0))
    ImageDraw.Draw(lueur).ellipse((600, 380, 1300, 760), fill=(36, 36, 36))
    fond = Image.blend(fond, lueur.filter(ImageFilter.GaussianBlur(120)), 0.5)
    d = ImageDraw.Draw(fond)

    capture = Image.open(IMG / "app-accueil.jpg").resize((720, 450))
    cadre = Image.new("RGB", (736, 466), (27, 27, 27))
    cadre.paste(capture, (8, 8))
    masque = Image.new("L", cadre.size, 255)
    md = ImageDraw.Draw(masque)
    md.polygon([(726, 0), (736, 0), (736, 10)], fill=0)
    md.polygon([(0, 456), (0, 466), (10, 466)], fill=0)
    fond.paste(cadre, (552, 122), masque)

    # Logotype « Clutch » + X rouge (design/logo-clutchx/generer.py)
    logo = Image.open(IMG / "logotype.png")
    logo = logo.resize((round(logo.width * 52 / logo.height), 52))
    fond.paste(logo, (64, 78), logo)

    t1, t2, t3, t4 = TEXTES[lang]
    gros = ImageFont.truetype(BOLD, 56)
    d.text((70, 212), t1, font=gros, fill=(246, 246, 241))
    d.text((70, 286), t2, font=gros, fill=(246, 246, 241))
    d.text((70, 372), t3, font=ImageFont.truetype(BOLD, 34), fill=(138, 138, 132))
    d.text((70, 462), t4, font=ImageFont.truetype(REG, 24), fill=(169, 169, 162))
    fond.save(IMG / f"og-{lang}.jpg", quality=86, optimize=True)


if __name__ == "__main__":
    for langue in TEXTES:
        image(langue)
    print("Images de partage écrites dans", IMG)
