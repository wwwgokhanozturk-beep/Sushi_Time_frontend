// Home page banner grid (backend: utils/homeBannerLayout). The API sends the
// grid ({ cols, cellRatio } per device); this is only for an older answer.
export const FALLBACK_GRID = {
  desktop: { cols: 4, cellRatio: 1 },
  mobile: { cols: 2, cellRatio: 1 },
};

// Gap between banners, px — the admin editor draws with the same numbers.
export const GAP = { desktop: 16, mobile: 10 };
export const MAX_WIDTH = 1280;

const SITE_ORIGINS = ['https://sushitimetr.com', 'https://www.sushitimetr.com'];

// Where a tap leads: { to } inside the site, { href } outside, null for none.
export function linkTarget(link) {
  const value = link?.value || '';
  switch (link?.kind) {
    case 'menu':
      return { to: '/menu' };
    case 'category':
      return value ? { to: `/menu?cat=${encodeURIComponent(value)}` } : { to: '/menu' };
    case 'item':
      return value ? { to: `/menu/${encodeURIComponent(value)}` } : null;
    case 'url': {
      if (!/^https?:\/\//i.test(value)) return null;
      try {
        const url = new URL(value);
        if (SITE_ORIGINS.includes(url.origin) || url.origin === window.location.origin) {
          return { to: `${url.pathname}${url.search}${url.hash}` };
        }
      } catch {
        return null;
      }
      return { href: value };
    }
    default:
      return null;
  }
}

// Shows the chosen part of a photo or video in any frame: "cover", then the
// focus point (as object-position) and the zoom around it — the admin
// preview uses the same rule.
export function coverStyle(fit) {
  const x = fit?.x ?? 50;
  const y = fit?.y ?? 50;
  const zoom = fit?.zoom ?? 1;
  return {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: `${x}% ${y}%`,
    transform: zoom !== 1 ? `scale(${zoom})` : undefined,
    transformOrigin: `${x}% ${y}%`,
    display: 'block',
  };
}
