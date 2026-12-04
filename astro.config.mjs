import { defineConfig } from 'astro/config';
import designer from './src/designer/integration.mjs';

export default defineConfig({
  site: process.env.SITE_URL || 'https://danilodjor.github.io',
  output: 'static',
  trailingSlash: 'always',
  redirects: { '/about': '/', '/edit': 'https://app.pagescms.org/' },
  integrations: [designer()],
  devToolbar: { enabled: false },
});
