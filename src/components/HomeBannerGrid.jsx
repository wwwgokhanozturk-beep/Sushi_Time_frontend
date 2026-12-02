import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import useIsMobile from '../hooks/useIsMobile';
import { FALLBACK_GRID, GAP, MAX_WIDTH, coverStyle, linkTarget } from '../utils/homeBanners';

// The small copy is enough until a banner needs about this many real pixels.
const THUMB_ENOUGH_PX = 1000;

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// A video plays only while it is on screen, so a page of clips doesn't pull
// them all down at once or keep decoding the ones scrolled away.
function BannerVideo({ banner, fit }) {
  const ref = useRef(null);
  const [calm] = useState(reducedMotion);

  useEffect(() => {
    const video = ref.current;
    if (!video || calm) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      video.play().catch(() => {});
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => { /* autoplay refused — poster stays */ });
        else video.pause();
      },
      { threshold: 0.2 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, [calm, banner.mediaUrl]);

  return (
    <video
      ref={ref}
      src={banner.mediaUrl}
      poster={banner.thumbUrl || undefined}
      muted
      loop
      playsInline
      preload="none"
      aria-label={banner.name || undefined}
      style={coverStyle(fit)}
    />
  );
}

function BannerTile({ banner, cell, fit, tilePx, eager }) {
  const target = linkTarget(banner.link);
  const style = {
    gridColumn: `${cell.x + 1} / span ${cell.w}`,
    gridRow: `${cell.y + 1} / span ${cell.h}`,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 'var(--radius-lg)',
    background: 'var(--divider)',
    boxShadow: 'var(--shadow-sm)',
    display: 'block',
    color: 'inherit',
    WebkitTapHighlightColor: 'transparent',
  };
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const src = banner.thumbUrl && tilePx * dpr <= THUMB_ENOUGH_PX ? banner.thumbUrl : banner.mediaUrl;

  const media =
    banner.mediaType === 'video' ? (
      <BannerVideo banner={banner} fit={fit} />
    ) : (
      <img
        src={src}
        alt={banner.name || ''}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        style={coverStyle(fit)}
      />
    );

  if (target?.to) {
    return (
      <Link to={target.to} style={style} className="home-banner" aria-label={banner.name || undefined}>
        {media}
      </Link>
    );
  }
  if (target?.href) {
    return (
      <a href={target.href} target="_blank" rel="noopener noreferrer" style={style} className="home-banner" aria-label={banner.name || undefined}>
        {media}
      </a>
    );
  }
  return <div style={style}>{media}</div>;
}

// The banners the restaurant arranged in the admin, each in its own place and
// size — one layout for phones, another for computers.
export default function HomeBannerGrid({ banners, grid }) {
  const isMobile = useIsMobile();
  const device = isMobile ? 'mobile' : 'desktop';
  const { cols, cellRatio } = (grid || FALLBACK_GRID)[device] || FALLBACK_GRID[device];
  const gap = GAP[device];
  const ref = useRef(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const col = width > 0 ? (width - gap * (cols - 1)) / cols : 0;
  const placed = banners
    .filter((b) => b.layout?.[device])
    .sort((a, b) => a.layout[device].y - b.layout[device].y || a.layout[device].x - b.layout[device].x);

  return (
    <div
      ref={ref}
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridAutoRows: col ? `${col * cellRatio}px` : undefined,
        gap,
        width: '100%',
        maxWidth: MAX_WIDTH,
        margin: '0 auto',
      }}
    >
      {col > 0 &&
        placed.map((b, i) => {
          const cell = b.layout[device];
          return (
            <BannerTile
              key={b._id}
              banner={b}
              cell={cell}
              fit={b.fit?.[device]}
              tilePx={cell.w * col + (cell.w - 1) * gap}
              eager={i < 2}
            />
          );
        })}
    </div>
  );
}
