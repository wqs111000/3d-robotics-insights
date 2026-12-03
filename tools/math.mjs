import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import katex from '../vendor/katex-0.19.1/katex.mjs';

export const mathVersion = '0.19.1';
const vendorDir = fileURLToPath(new URL(`../vendor/katex-${mathVersion}/`, import.meta.url));

export function renderMath(source, displayMode = false) {
 const tex = source.trim();
 if (!tex) throw new Error('Empty math expression');
 try {
  const html = katex.renderToString(tex, {
   displayMode, output: 'htmlAndMathml', throwOnError: true,
   trust: false, strict: 'error', maxExpand: 1000, maxSize: 20,
   macros: {},
  });
  return displayMode
   ? `<div class="math-display" role="region" tabindex="0" aria-label="数学公式，可横向滚动">${html}</div>`
   : `<span class="math-inline">${html}</span>`;
 } catch (error) {
  throw new Error(`Invalid math expression ${JSON.stringify(tex.slice(0, 100))}: ${error.message}`, { cause: error });
 }
}

function escaped(text, position) {
 let n = 0;
 while (position > 0 && text[--position] === '\\') n++;
 return n % 2 === 1;
}

// Code and Markdown links are consumed before this function is called.
// Dollar delimiters cannot touch whitespace on their inner side; a closing
// dollar followed by a digit is currency, not math (e.g. "$5 and $10").
export function inlineMathAt(text, position) {
 if (text.startsWith('\\(', position) && !escaped(text, position)) {
  let end = text.indexOf('\\)', position + 2);
  while (end >= 0 && escaped(text, end)) end = text.indexOf('\\)', end + 2);
  if (end < 0) throw new Error('Unclosed inline math delimiter \\(');
  return { source: text.slice(position + 2, end), end: end + 2 };
 }
 if (text[position] !== '$' || escaped(text, position) || text[position + 1] === '$' ||
     !text[position + 1] || /\s/.test(text[position + 1])) return null;
 // Avoid opening on a price followed by prose or sentence punctuation. Authors
 // can always use \\( ... \\) for an otherwise ambiguous numeric expression.
 if (/^\d+(?:[.,]\d+)*(?:[，。；：！？;:!?]|\s+[A-Za-z]{2,}|\s*\p{Script=Han})/u.test(text.slice(position + 1))) return null;
 let end = text.indexOf('$', position + 1);
 while (end >= 0 && escaped(text, end)) end = text.indexOf('$', end + 1);
 if (end < 0 || /\s/.test(text[end - 1]) || /[\d$]/.test(text[end + 1] || '')) return null;
 const source = text.slice(position + 1, end);
 // An unmatched dollar cannot consume a later dollar inside code or a link.
 if (source.includes('`') || /\[[^\]]*\]\(/.test(source)) return null;
 return { source, end: end + 1 };
}

export function copyMathAssets(destination) {
 fs.mkdirSync(destination, { recursive: true });
 for (const filename of ['katex.min.css', 'LICENSE', 'README.md']) {
  fs.copyFileSync(path.join(vendorDir, filename), path.join(destination, filename));
 }
 fs.cpSync(path.join(vendorDir, 'fonts'), path.join(destination, 'fonts'), { recursive: true });
}

// Math is already HTML + MathML when served or printed. No client-side
// rendering script, CDN, or third-party font request is needed.
export const mathCSS = `
.math-inline .katex,.math-display .katex{font-size:1.08em;overflow-wrap:normal;text-indent:0}
.math-display{max-width:100%;min-width:0;margin:24px 0;padding:20px 16px;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:7px;background:#fff}
.math-display .katex-display{margin:0;min-width:max-content}
.math-display .katex{line-height:1.4}
.math-inline .katex{white-space:normal}
.math-inline .katex .base{white-space:nowrap}
@media(max-width:800px){.math-display{margin:20px 0;padding:17px 12px}.math-display .katex{font-size:1.03em}}
@media print{.math-display{overflow:visible;max-width:100%;margin:12pt 0;padding:4pt 0;border:0;background:none;break-inside:avoid;page-break-inside:avoid}.math-display .katex-display{min-width:0}.math-display .katex{font-size:1em}.math-display .katex-display>.katex,.math-display .katex-html{white-space:normal}.math-display .base{white-space:nowrap}}
`;
