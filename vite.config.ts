import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

// The 2D build (docs/dig-2d-view.md) shares the trial build's page: its
// index.html is next/index.html with the stylesheet path, the title and the
// entry script swapped, so the HUD never drifts between the two.
function dig2d(): Plugin {
  return {
    name: 'dig-2d',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (!ctx.filename.replace(/\\/g, '/').endsWith('/2d/index.html')) return html;
        return readFileSync(resolve(__dirname, 'next/index.html'), 'utf8')
          .replace('href="./style.css"', 'href="../next/style.css"')
          .replace('<title>DIG · 심층 채굴</title>', '<title>DIG 2D · 심층 채굴</title>')
          .replace('src="./game.js"', 'src="./main.js"');
      },
    },
  };
}

export default defineConfig({
  plugins: [dig2d()],
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        dig4d: 'dig-4d.html',
        unified: 'next/index.html',
        flat: '2d/index.html',
      },
    },
  },
});
