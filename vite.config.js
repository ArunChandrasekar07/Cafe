import { defineConfig, loadEnv } from 'vite';

// robots.txt and sitemap.xml are generated at build time from VITE_SITE_URL (see .env)
export default defineConfig(({ mode }) => {
  const site = (loadEnv(mode, process.cwd(), '').VITE_SITE_URL || 'https://kaapiatelier.com').replace(/\/$/, '');
  return {
    base: './',
    build: { chunkSizeWarningLimit: 900 },
    plugins: [{
      name: 'seo-files',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n` });
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n  <url>\n    <loc>${site}/</loc>\n    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n    <image:image><image:loc>${site}/og-image.jpg</image:loc></image:image>\n  </url>\n</urlset>\n` });
      }
    }]
  };
});