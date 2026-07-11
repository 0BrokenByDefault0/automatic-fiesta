// Extracts the single-file build into artifact.html (title + inline style/script only,
// no outer document tags — the artifact host supplies the skeleton).
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync('dist-preview/index.html', 'utf8');
const style = html.match(/<style[^>]*>[\s\S]*?<\/style>/)?.[0] ?? '';
const script = html.match(/<script type="module"[^>]*>[\s\S]*?<\/script>/)?.[0] ?? '';
if (!script) throw new Error('inline module script not found — did the singlefile build run?');
writeFileSync(
  'dist-preview/artifact.html',
  `<title>GrooveBox — Loop Sketchpad</title>\n${style}\n<div id="root"></div>\n${script}\n`
);
console.log('dist-preview/artifact.html written');
