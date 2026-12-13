# Wordmark outlines

`src/core/design/emblemArt.ts` holds चौपाल as one SVG path, so the emblem needs no font at run time.
To make it again (from the `mobile/` folder):

```sh
node scripts/wordmark/shape.js "$(pwd)" android/app/src/main/assets/fonts/Poppins-ExtraBold.ttf "चौपाल" 66 > /tmp/shaped.json
python scripts/wordmark/outline.py android/app/src/main/assets/fonts/Poppins-ExtraBold.ttf /tmp/shaped.json 66 150 146
```

`shape.js` shapes the word with HarfBuzz (CanvasKit, already in `node_modules`); `outline.py` reads the
glyph outlines from the font (no third-party libraries) and prints the path, centred on x = 150 with
the baseline at y = 146 of the emblem's 300 × 186 view box.
