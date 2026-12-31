import type { APIRoute } from 'astro';

// scripts/deploy.mjs compares this commit with the one it uploaded.
export const GET: APIRoute = () => Response.json({ commit: process.env['SITE_COMMIT'] ?? 'local' });
