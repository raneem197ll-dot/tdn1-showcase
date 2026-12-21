import { defineConfig } from 'vite';

// Classic (non-module) bundle so dist/index.html also works when double-clicked (file://).
const classicScript = () => ({
  name: 'classic-script',
  enforce: 'post',
  transformIndexHtml(html) {
    return html
      .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, '<script defer src="$1"></script>')
      .replace(/<link rel="stylesheet" crossorigin /g, '<link rel="stylesheet" ');
  },
});

export default defineConfig({
  base: './',
  plugins: [classicScript()],
  build: {
    target: 'es2020', chunkSizeWarningLimit: 1500, assetsInlineLimit: 0, modulePreload: false,
    rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
  },
  server: { host: '127.0.0.1' },
});
