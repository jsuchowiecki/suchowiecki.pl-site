import type { APIRoute } from 'astro';
import { isPublicRelease } from '../lib/site';

// Crawling stays allowed before the release: a crawler has to fetch a page to see its noindex tag.
export const GET: APIRoute = ({ site }) =>
  new Response(
    ['User-agent: *', 'Allow: /']
      .concat(isPublicRelease ? ['', `Sitemap: ${new URL('sitemap-index.xml', site).href}`] : [])
      .join('\n') + '\n',
  );
