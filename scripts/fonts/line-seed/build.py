"""Build LINE Seed JP for Astr without adding work to the application build."""

import argparse
from hashlib import sha256
from io import BytesIO
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem


DIRECTORY = Path(__file__).resolve().parent
ROOT = DIRECTORY.parents[2]
SCALE = 0.945
RISE = 13  # Upwards, in the output's 1000 units per em (0.013em).
SOURCES = {
    "Regular": "7537aa29c40063c9cc2e49024e41ccb068a10da1ba01a2f864fe186c5987a163",
    "Bold": "145a3be15ccf3d0dc4af3f189fef2c82438059681ee655c06cd1c553ae50d4b9",
}


def build(weight: str, digest: str) -> bytes:
    data = (DIRECTORY / "originals" / f"LINESeedJP-{weight}.woff2").read_bytes()
    if sha256(data).hexdigest() != digest:
        raise ValueError(f"Unexpected {weight} source; review metrics before updating it")
    font = TTFont(BytesIO(data), recalcTimestamp=False)
    if font["head"].unitsPerEm != 1000:
        raise ValueError("Expected 1000 units per em")

    # Scale outlines, advances, bearings, kerning and OpenType positioning together.
    # Restore UPEM so that the scaled outlines render smaller at the same CSS size.
    scale_upem(font, round(1000 * SCALE))
    font["head"].unitsPerEm = 1000
    glyf = font["glyf"]
    for name in font.getGlyphOrder():
        glyph = glyf[name]
        if glyph.isComposite():
            raise ValueError("Source now has composite glyphs; review the translation")
        if glyph.numberOfContours > 0:
            glyph.coordinates.translate((0, RISE))
            glyph.recalcBounds(glyf)

    # Describe the shifted ideographic edges, keeping the alphabetic baseline at 0.
    axis = font["BASE"].table.HorizAxis
    tags = axis.BaseTagList.BaselineTag
    for record in axis.BaseScriptList.BaseScriptRecord:
        for tag, coordinate in zip(tags, record.BaseScript.BaseValues.BaseCoord):
            if coordinate.Format != 1:
                raise ValueError("Unexpected baseline format")
            if tag != "romn":
                coordinate.Coordinate += RISE

    # Keep scaled hhea/typo line metrics: raising ink must not move the line box.
    # Cover all ink in the Windows clipping metrics, including rare tall glyphs.
    os2 = font["OS/2"]
    os2.sxHeight += RISE
    os2.sCapHeight += RISE
    outlined = [glyph for glyph in glyf.glyphs.values() if glyph.numberOfContours > 0]
    os2.usWinAscent = max(os2.usWinAscent, max(glyph.yMax for glyph in outlined))
    os2.usWinDescent = max(os2.usWinDescent, -min(glyph.yMin for glyph in outlined))

    names = {
        1: "LINE Seed JP Astr",
        3: f"1.016;BLOG;LINESeedJPAstr-{weight}",
        4: f"LINE Seed JP Astr {weight}",
        5: f"Version 1.016; Astr adjustment {SCALE:g} +{RISE}/1000em",
        6: f"LINESeedJPAstr-{weight}",
        16: "LINE Seed JP Astr",
    }
    for record in font["name"].names:
        if record.nameID in names:
            font["name"].setName(names[record.nameID], record.nameID, record.platformID, record.platEncID, record.langID)
    output = BytesIO()
    font.save(output)
    return output.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify committed fonts are reproducible")
    args = parser.parse_args()
    for weight, digest in SOURCES.items():
        path = ROOT / "static" / "fonts" / f"LINESeedJPAstr-{weight}.woff2"
        data = build(weight, digest)
        if args.check:
            if path.read_bytes() != data:
                raise ValueError(f"Regenerate {path}")
            print(f"Verified {path.name}")
        else:
            path.write_bytes(data)
            print(f"Built {path.name} ({len(data):,} bytes)")


if __name__ == "__main__":
    main()
