import type { APIRoute } from 'astro';

// The sitemap integration writes sitemap-index.xml. Some crawlers only try /sitemap.xml, so this is the same index.
export const GET: APIRoute = ({ site }) =>
  new Response(
    '<?xml version="1.0" encoding="UTF-8"?>' +
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      `<sitemap><loc>${new URL('sitemap-0.xml', site).href}</loc></sitemap>` +
      '</sitemapindex>\n',
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
