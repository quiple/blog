# LINE Seed JP for Astr

The Regular (400) and Bold (700) webfonts are derived from the blog's existing
LINE Seed JP 1.016 files. The unmodified inputs are kept in `originals/`. The
adjusted fonts and their SIL OFL 1.1 license are served from `static/fonts/`.

The adjustment is baked into the WOFF2 files:

- Scale outlines, advances and OpenType positioning to 94.5%.
- Raise outlines by 13/1000em (about 0.21px at 16px and 0.42px at 32px).
- Preserve the scaled typographic line metrics and the alphabetic baseline.
- Keep all 9,225 glyphs, character mappings, substitutions and positioning features.
- Use the internal family name `LINE Seed JP Astr` to identify the derivatives.
  The CSS family remains `LINE Seed JP`.

Astr's median Hangul ink height is 0.853em at weight 400 and 0.863em at
weight 600. LINE Seed JP's median kanji ink height is about 0.91em in both
weights. A shared 94.5% scale puts the kanji near 0.86em while preserving the
relative size of the kana. The mean ink centers of representative hiragana,
katakana and kanji sit around 0.352em at this scale. Raising the outlines by
0.013em brings their average close to the Astr Hangul ink center (0.365em).

The 92.5% in [Gen Interface JP](https://github.com/yamatoiizuka/gen-interface-jp/blob/main/src/font/build.py)
is calibrated for Inter and Noto Sans JP.

To regenerate, run from the repository root:

```sh
python3 -m venv /tmp/blog-fonts
/tmp/blog-fonts/bin/python -m pip install -r scripts/fonts/line-seed/requirements.txt
/tmp/blog-fonts/bin/python scripts/fonts/line-seed/build.py
/tmp/blog-fonts/bin/python scripts/fonts/line-seed/build.py --check
```

Regenerate only when the source or adjustment changes. The application loads the
generated files from root-relative `/fonts/` URLs, including on nested routes.
