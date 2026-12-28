// One page in one file: it opens from a folder, a tablet or any host, and needs no network at all.
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const oneFile = (): Plugin => ({
  name: 'one-file',
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html'];
    if (page?.type !== 'asset') return;
    let html = String(page.source);
    for (const [name, part] of Object.entries(bundle)) {
      if (name === 'index.html') continue;
      const tag = name.replaceAll('.', '\\.');
      if (part.type === 'chunk') {
        const code = part.code.replaceAll('</script', '<\\/script');
        html = html.replace(new RegExp(`<script[^>]*src="\\./${tag}"[^>]*></script>`), '');
        html = html.replace('</body>', () => `<script type="module">${code}</script></body>`);
      } else if (name.endsWith('.css')) {
        const css = String(part.source);
        html = html.replace(
          new RegExp(`<link[^>]*href="\\./${tag}"[^>]*>`),
          () => `<style>${css}</style>`,
        );
      } else {
        throw new Error(`${name} is left beside the page`);
      }
      Reflect.deleteProperty(bundle, name);
    }
    page.source = html;
  },
});

export default defineConfig({
  base: './',
  assetsInclude: ['**/*.bin'],
  plugins: [react(), tailwindcss(), oneFile()],
  server: { port: 5190 },
  build: {
    assetsInlineLimit: 5_000_000,
    chunkSizeWarningLimit: 4000,
    // A component that loads its part later would leave a second file beside the page.
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
