// Shapes a word with CanvasKit (HarfBuzz) and prints glyph ids + positions as JSON.
const path = require('path');
const fs = require('fs');
const root = process.argv[2];
const fontFile = process.argv[3];
const word = process.argv[4];
const size = Number(process.argv[5]);
const CanvasKitInit = require(path.join(root, 'node_modules/canvaskit-wasm/bin/canvaskit.js'));
CanvasKitInit({ locateFile: f => path.join(root, 'node_modules/canvaskit-wasm/bin', f) }).then(CK => {
  const data = fs.readFileSync(fontFile);
  const mgr = CK.FontMgr.FromData([data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)]);
  const family = mgr.getFamilyName(0);
  const style = new CK.ParagraphStyle({ textStyle: { color: CK.BLACK, fontFamilies: [family], fontSize: size } });
  const builder = CK.ParagraphBuilder.Make(style, mgr);
  builder.addText(word);
  const p = builder.build();
  p.layout(10000);
  const lines = p.getShapedLines();
  const out = [];
  for (const line of lines) for (const run of line.runs) {
    for (let i = 0; i < run.glyphs.length; i++) out.push({ g: run.glyphs[i], x: run.positions[2 * i], y: run.positions[2 * i + 1] });
  }
  process.stdout.write(`${JSON.stringify({ family, width: p.getMaxIntrinsicWidth(), glyphs: out })}\n`);
});
