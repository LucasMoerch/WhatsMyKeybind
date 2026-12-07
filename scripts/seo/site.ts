// Where the site lives. Everything that needs an absolute URL (canonical links,
// Open Graph, the sitemap) reads it from here, so moving to a custom domain is a
// one-line change, or SITE_ORIGIN=https://example.com pnpm build for a one-off.
export const SITE_ORIGIN = (process.env.SITE_ORIGIN ?? 'https://whatsmykeybind.lucasmoerch04-a0e.workers.dev').replace(/\/+$/, '');

export const SITE_NAME = "What's my keybind";

export const absolute = (path: string): string => `${SITE_ORIGIN}${path}`;
