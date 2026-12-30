import { defineConfig } from 'vite';

export default defineConfig({
  worker: { format: 'es' },
  css: {
    postcss: {
      plugins: [{
        postcssPlugin: 'holm-system-fonts',
        AtRule: {
          'font-face': rule => {
            // Keep Monaco's UI icons, but omit GraphiQL's embedded text fonts.
            const family = rule.nodes.find(node => node.prop === 'font-family')?.value;
            if (family?.replaceAll(/['"]/g, '').trim() !== 'codicon') rule.remove();
          },
        },
      }],
    },
  },
});
