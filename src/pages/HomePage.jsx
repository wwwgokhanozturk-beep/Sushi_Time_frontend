import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMenuStore } from '../store/menuStore';
import { useHomeBannerStore } from '../store/homeBannerStore';
import HomeBannerGrid from '../components/HomeBannerGrid';
import PromoReels from '../components/PromoReels';
import RestaurantLocationCard from '../components/RestaurantLocationCard';
import SushiCard from '../components/SushiCard';
import StickyCategoryBar, { COMPACT_BAR_PX } from '../components/StickyCategoryBar';
import DeliveryMinBanner from '../components/DeliveryMinBanner';
import useIsMobile from '../hooks/useIsMobile';
import useHistoryState from '../hooks/useHistoryState';
import { categoryLabel } from '../utils/categories';

// Sets → Rolls / Sushi → Snacks → Drinks
const categoryPriority = (cat) => {
  const c = (cat || '').toLowerCase();
  if (c === 'sets') return 0;
  if (['rolls', 'maki', 'uramaki', 'hosomaki'].includes(c)) return 1;
  if (['nigiri', 'sashimi', 'gunkan', 'onigiri'].includes(c)) return 2;
  if (c === 'tempura') return 3;
  if (['appetizers', 'salads'].includes(c)) return 4;
  if (c === 'soups') return 5;
  if (['wok', 'noodles'].includes(c)) return 6;
  if (['pizza', 'fast_food'].includes(c)) return 7;
  if (c === 'desserts') return 8;
  if (c === 'drinks') return 9;
  return 10;
};

const NAVBAR_PX = 64;
const CHIPBAR_PX = 64;
const SCROLL_OFFSET = NAVBAR_PX + CHIPBAR_PX + 12;
// Карточки первого экрана: их фото грузятся сразу и первыми (SushiCard priority).
const FIRST_SCREEN_CARDS = 4;

// The home page as it was before banners: the whole menu. It stays while the
// restaurant has no banner on.
function MenuHome() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { items, loading, loadMenu, categoryOrder, categoryImages, categoryNames } = useMenuStore();
  const isMobile = useIsMobile();
  // «Назад» со страницы блюда возвращает и поиск: прокрутка помнится по нему.
  const [search, setSearch] = useHistoryState('search', '');
  const [activeCat, setActiveCat] = useState(null);
  const gridStyle = { ...styles.grid, ...(isMobile ? styles.gridMobile : {}) };

  const sectionRefs = useRef({});
  const isClickScrollingRef = useRef(false);
  const clickScrollTimeoutRef = useRef(null);

  useEffect(() => { loadMenu(); }, []);

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filteredItems = q
      ? items.filter((i) => i.name.toLowerCase().includes(q))
      : items;

    const map = new Map();
    for (const it of filteredItems) {
      const key = (it.category || 'other').toLowerCase();
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(it);
    }
    // Внутри категории — порядок, заданный в админке (sortOrder)
    for (const arr of map.values()) {
      arr.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    }

    // Primary sort: admin-defined category order. Categories not in that
    // list fall back to the built-in priority and sit after ordered ones.
    const orderIndex = (cat) => {
      const i = categoryOrder.indexOf(cat);
      return i === -1 ? Infinity : i;
    };

    return [...map.entries()].sort(([a], [b]) => {
      const oa = orderIndex(a);
      const ob = orderIndex(b);
      if (oa !== ob) return oa - ob;
      return categoryPriority(a) - categoryPriority(b);
    });
  }, [items, search, categoryOrder]);

  // Первые карточки списка (в первом разделе их может быть и одна).
  const firstScreenIds = useMemo(
    () => new Set(grouped.flatMap(([, list]) => list).slice(0, FIRST_SCREEN_CARDS).map((it) => it._id)),
    [grouped],
  );

  useEffect(() => {
    if (!activeCat && grouped.length) setActiveCat(grouped[0][0]);
  }, [grouped, activeCat]);

  // Scroll-spy
  useEffect(() => {
    const onScroll = () => {
      if (isClickScrollingRef.current) return;
      // На телефоне шапка уехала, а полоса категорий стала компактной.
      const threshold = (isMobile ? COMPACT_BAR_PX : NAVBAR_PX + CHIPBAR_PX) + 24;
      let current = null;
      for (const [cat] of grouped) {
        const el = sectionRefs.current[cat];
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top - threshold <= 0) current = cat;
        else break;
      }
      if (current && current !== activeCat) setActiveCat(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [grouped, activeCat, isMobile]);

  const scrollToCategory = (cat) => {
    const el = sectionRefs.current[cat];
    if (!el) return;
    setActiveCat(cat);
    isClickScrollingRef.current = true;
    const top = el.getBoundingClientRect().top + window.scrollY - (isMobile ? COMPACT_BAR_PX + 12 : SCROLL_OFFSET);
    window.scrollTo({ top, behavior: 'smooth' });
    clearTimeout(clickScrollTimeoutRef.current);
    clickScrollTimeoutRef.current = setTimeout(() => {
      isClickScrollingRef.current = false;
    }, 700);
  };

  return (
    <div className="page-enter" style={styles.page}>
      {/* Top section: same order as the mobile app — min-order note / hero / search */}
      <div style={styles.container}>
        <DeliveryMinBanner />

        {/* Акции — ролики в стиле рилсов: ряд вертикальных карточек */}
        <PromoReels />

        {/* Ресторан на карте — одно нажатие открывает приложение карт */}
        <RestaurantLocationCard />

        <div style={styles.searchWrap}>
          <span style={styles.searchIcon}>🔍</span>
          <input
            style={styles.searchInput}
            placeholder={t('search_hint')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button style={styles.clearSearch} onClick={() => setSearch('')}>✕</button>
          )}
        </div>
      </div>

      {/* Sticky category bar (becomes sticky once the hero scrolls past) */}
      {!loading && grouped.length > 0 && (
        <StickyCategoryBar
          categories={grouped.map(([cat]) => cat)}
          activeCat={activeCat}
          onPick={scrollToCategory}
          labelOf={(cat) => categoryLabel(cat, categoryNames, i18n.language, t)}
          imageOf={(cat) => categoryImages[cat]}
          isMobile={isMobile}
        />
      )}

      <div style={styles.container}>
        {loading ? (
          <div style={gridStyle}>
            {[...Array(6)].map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 280, borderRadius: 20 }} />
            ))}
          </div>
        ) : grouped.length > 0 ? (
          grouped.map(([cat, list]) => (
            <section
              key={cat}
              ref={(el) => (sectionRefs.current[cat] = el)}
              style={styles.section}
            >
              <h2 style={styles.sectionTitle}>{categoryLabel(cat, categoryNames, i18n.language, t)}</h2>
              <div style={isMobile ? styles.listContainer : styles.grid}>
                {list.map((item) => (
                  <SushiCard
                    key={item._id}
                    item={item}
                    layout={isMobile ? 'list' : 'grid'}
                    priority={firstScreenIds.has(item._id)}
                  />
                ))}
              </div>
            </section>
          ))
        ) : (
          <div style={styles.empty}>
            <div style={{ fontSize: 48 }}>🍣</div>
            <div style={styles.emptyText}>{t('no_items_found')}</div>
            <div style={styles.emptySubtext}>{t('try_different')}</div>
          </div>
        )}
      </div>
    </div>
  );
}

// The home page with banners: the minimum order note, the promo reels, the
// banners the restaurant arranged, the way into the menu and the map card.
function BannerHome({ banners, grid }) {
  const { t } = useTranslation();
  return (
    <div className="page-enter" style={styles.page}>
      <div style={styles.container}>
        <DeliveryMinBanner />
        <PromoReels />
        <HomeBannerGrid banners={banners} grid={grid} />
        <Link to="/menu" className="home-menu-cta" style={styles.menuCta}>
          <span>{t('browse_menu')}</span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h13M13 6l6 6-6 6" />
          </svg>
        </Link>
        <div style={styles.narrow}>
          <RestaurantLocationCard />
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const banners = useHomeBannerStore((s) => s.banners);
  const grid = useHomeBannerStore((s) => s.grid);
  const loaded = useHomeBannerStore((s) => s.loaded);
  const load = useHomeBannerStore((s) => s.load);

  // Asked again on every visit, so a banner switched on in the admin shows up.
  useEffect(() => { load(); }, [load]);

  // First visit: a short wait for the answer instead of the menu flashing by.
  if (!loaded && !banners.length) {
    return (
      <div style={styles.page}>
        <div style={styles.container}>
          <div className="skeleton" style={{ height: 200, borderRadius: 'var(--radius-lg)' }} />
          <div className="skeleton" style={{ height: 320, borderRadius: 'var(--radius-lg)' }} />
        </div>
      </div>
    );
  }
  return banners.length ? <BannerHome banners={banners} grid={grid} /> : <MenuHome />;
}

const styles = {
  page: { flex: 1, paddingBottom: 'var(--page-bottom-space)' },
  menuCta: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    width: '100%',
    maxWidth: 1280,
    margin: '0 auto',
    minHeight: 56,
    padding: '14px 24px',
    borderRadius: 'var(--radius-full)',
    background: 'var(--primary)',
    color: '#fff',
    fontSize: 17,
    fontWeight: 800,
    letterSpacing: 0.2,
    textDecoration: 'none',
    boxShadow: 'var(--shadow-glow)',
  },
  narrow: { width: '100%', maxWidth: 1280, margin: '0 auto' },
  container: { maxWidth: '100%', margin: '0 auto', padding: '20px clamp(16px, 3vw, 40px)', display: 'flex', flexDirection: 'column', gap: 24, width: '100%' },
  hero: {
    background: 'linear-gradient(135deg, var(--primary) 0%, #ff6b35 100%)',
    borderRadius: 'var(--radius-xl)',
    padding: '28px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroText: { display: 'flex', flexDirection: 'column', gap: 6 },
  heroTitle: { fontSize: 28, fontWeight: 900, color: '#fff', letterSpacing: -0.5 },
  heroSub: { fontSize: 14, color: 'rgba(255,255,255,0.85)', fontWeight: 500 },
  heroEmoji: { fontSize: 64 },
  searchWrap: {
    background: '#fff',
    borderRadius: 'var(--radius-full)',
    padding: '12px 18px',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    boxShadow: 'var(--shadow-sm)',
    border: '1px solid var(--divider)',
  },
  searchIcon: { fontSize: 16, color: 'var(--text-light)' },
  searchInput: { flex: 1, border: 'none', outline: 'none', fontSize: 15, color: 'var(--text-primary)', background: 'transparent' },
  clearSearch: { background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-light)', fontSize: 14, padding: 0 },
  section: { display: 'flex', flexDirection: 'column', gap: 14, scrollMarginTop: 140 },
  sectionTitle: { fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: -0.3 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 20 },
  gridMobile: { gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 },
  listContainer: { display: 'flex', flexDirection: 'column', background: '#fff', borderRadius: 'var(--radius-lg)', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '48px 0' },
  emptyText: { fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' },
  emptySubtext: { fontSize: 14, color: 'var(--text-secondary)' },
};
