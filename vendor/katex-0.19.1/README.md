# KaTeX 0.19.1

Pinned, unmodified distribution files for offline math typesetting. The Node.js
build imports `katex.mjs`; published pages receive only `katex.min.css`, fonts,
this notice and the MIT license. No KaTeX JavaScript runs in the browser.

- Upstream: https://github.com/KaTeX/KaTeX
- Release: https://github.com/KaTeX/KaTeX/releases/tag/v0.19.1
- Archive: https://github.com/KaTeX/KaTeX/releases/download/v0.19.1/katex.tar.gz
- Archive SHA-256: `751e29ffb0c5bc184f08692a0aa905ff86a59ced07f635a27e72a7b7bc53036c`
- License: https://github.com/KaTeX/KaTeX/blob/v0.19.1/LICENSE
- Retrieved: 2026-12-03

The archive checksum was verified against GitHub's release-asset metadata.
All 60 font files are preserved alongside the CSS at their original relative
paths. The license comes from the same release tag. Upgrade the module, CSS
and fonts together, update the import/version in `tools/math.mjs`, and run
the report tests plus a browser/PDF check after upgrading.
