import { Platform } from 'react-native';

// AdMob Configuration
export const AD_CONFIG = {
  // App ID (used in app.json plugin for native builds)
  androidAppId: 'ca-app-pub-6218532489300827~6218532489',
  iosAppId: 'ca-app-pub-6218532489300827~6218532489',

  // Ad Unit IDs - Production
  production: {
    banner: 'ca-app-pub-6218532489300827/5839841614',
    interstitial: 'ca-app-pub-6218532489300827/4878113733',
  },

  // Test Ad Unit IDs (Google's official test IDs)
  test: {
    banner: Platform.select({
      android: 'ca-app-pub-3940256099942544/6300978111',
      ios: 'ca-app-pub-3940256099942544/2934735716',
      default: 'ca-app-pub-3940256099942544/6300978111',
    }) as string,
    interstitial: Platform.select({
      android: 'ca-app-pub-3940256099942544/1033173712',
      ios: 'ca-app-pub-3940256099942544/4411468910',
      default: 'ca-app-pub-3940256099942544/1033173712',
    }) as string,
  },

  // Use test ads in development
  useTestAds: __DEV__ || Platform.OS === 'web',

  // Interstitial frequency: show every N videos scrolled
  interstitialFrequency: 4,

  // Banner refresh interval (ms)
  bannerRefreshInterval: 30000,

  // Screens where banner ads appear
  bannerScreens: ['home', 'explore', 'profile'],
};

export const getAdUnitId = (type: 'banner' | 'interstitial'): string => {
  if (AD_CONFIG.useTestAds) {
    return AD_CONFIG.test[type];
  }
  return AD_CONFIG.production[type];
};

export default AD_CONFIG;
