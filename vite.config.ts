import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

// The 2D build (docs/dig-2d-view.md) shares the unified edition's page: its
// index.html is the root index.html with the stylesheet path, the title and
// the entry script swapped, so the HUD never drifts between the two.
function dig2d(): Plugin {
  return {
    name: 'dig-2d',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (!ctx.filename.replace(/\\/g, '/').endsWith('/2d/index.html')) return html;
        return readFileSync(resolve(__dirname, 'index.html'), 'utf8')
          .replace('href="./next/style.css"', 'href="../next/style.css"')
          .replace('<title>DIG · 심층 채굴</title>', '<title>DIG 2D · 심층 채굴</title>')
          .replace('src="./next/game.js"', 'src="./main.js"');
      },
    },
  };
}

export default defineConfig({
  plugins: [dig2d()],
  build: {
    rollupOptions: {
      input: {
        // The unified edition is the root since 2026-12-14; /next/ forwards
        // to it and the classic moved to /classic/.
        main: 'index.html',
        classic: 'classic/index.html',
        dig4d: 'dig-4d.html',
        unified: 'next/index.html',
        flat: '2d/index.html',
      },
    },
  },
});
