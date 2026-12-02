import { create } from 'zustand';
import httpClient from '../api/httpClient';

// Banners of the home page (admin: «Ana Sayfa Bannerları»). `loaded` turns
// true after the first answer — or a failure, which keeps the home page on
// the menu, as it was before banners existed.
export const useHomeBannerStore = create((set, get) => ({
  banners: [],
  grid: null,
  loaded: false,
  loading: false,

  load: async () => {
    if (get().loading) return;
    set({ loading: true });
    try {
      const res = await httpClient.get('/home-banners');
      const data = res.data?.data || {};
      set({ banners: Array.isArray(data.banners) ? data.banners : [], grid: data.grid || null });
    } catch {
      // keep what we had
    } finally {
      set({ loading: false, loaded: true });
    }
  },
}));
