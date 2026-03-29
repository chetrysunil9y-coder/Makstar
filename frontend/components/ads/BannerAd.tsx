import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../../utils/api';
import { useAuthStore } from '../../store/authStore';
import AD_CONFIG, { getAdUnitId } from './AdConfig';

// Conditionally import native AdMob SDK
let NativeBannerAd: any = null;
let BannerAdSize: any = null;
let TestIds: any = null;

if (Platform.OS !== 'web') {
  try {
    const admob = require('react-native-google-mobile-ads');
    NativeBannerAd = admob.BannerAd;
    BannerAdSize = admob.BannerAdSize;
    TestIds = admob.TestIds;
  } catch (e) {
    console.log('AdMob SDK not available, using simulated ads');
  }
}

interface NativeAdBannerProps {
  screen: string;
  style?: object;
}

// Simulated ad creatives for web/fallback
const AD_CREATIVES = [
  {
    title: 'Upgrade Your Skills',
    description: 'Learn new skills with premium courses',
    cta: 'Learn More',
    bgColor: '#1a237e',
    accentColor: '#536dfe',
    icon: 'school-outline' as const,
  },
  {
    title: 'Premium Music Library',
    description: 'Royalty-free music for your reels',
    cta: 'Try Free',
    bgColor: '#1b5e20',
    accentColor: '#69f0ae',
    icon: 'musical-notes-outline' as const,
  },
  {
    title: 'Creator Tools Pro',
    description: 'Edit videos like a pro',
    cta: 'Download',
    bgColor: '#b71c1c',
    accentColor: '#ff5252',
    icon: 'videocam-outline' as const,
  },
  {
    title: 'Boost Your Reach',
    description: 'Get more views on your content',
    cta: 'Start Now',
    bgColor: '#4a148c',
    accentColor: '#ea80fc',
    icon: 'trending-up-outline' as const,
  },
];

export default function BannerAd({ screen, style }: NativeAdBannerProps) {
  const { user } = useAuthStore();
  const [isVisible, setIsVisible] = useState(true);
  const [adIndex, setAdIndex] = useState(0);
  const [nativeAdError, setNativeAdError] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [impressionTracked, setImpressionTracked] = useState(false);

  const currentAd = AD_CREATIVES[adIndex % AD_CREATIVES.length];
  const isNative = Platform.OS !== 'web' && NativeBannerAd && !nativeAdError;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();

    if (!impressionTracked) {
      trackAdEvent('impression');
      setImpressionTracked(true);
    }

    // Rotate simulated ads
    if (!isNative) {
      const interval = setInterval(() => {
        Animated.sequence([
          Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
          Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
        ]).start();
        setAdIndex(prev => prev + 1);
        trackAdEvent('impression');
      }, AD_CONFIG.bannerRefreshInterval);
      return () => clearInterval(interval);
    }
  }, [isNative]);

  const trackAdEvent = async (eventType: string) => {
    try {
      await api.post('/api/ads/track-event', {
        ad_type: 'banner',
        ad_unit_id: getAdUnitId('banner'),
        event_type: eventType,
        screen,
        firebase_uid: user?.firebaseUid || null,
      });
    } catch (error) {
      // Silent fail
    }
  };

  const handleClose = () => {
    trackAdEvent('close');
    setIsVisible(false);
  };

  const handleAdClick = () => {
    trackAdEvent('click');
  };

  if (!isVisible) return null;

  // ======= NATIVE ADMOB BANNER =======
  if (isNative) {
    const adUnitId = AD_CONFIG.useTestAds
      ? TestIds?.BANNER || getAdUnitId('banner')
      : getAdUnitId('banner');

    return (
      <Animated.View style={[styles.nativeContainer, { opacity: fadeAnim }, style]}>
        <View style={styles.nativeHeader}>
          <View style={styles.adLabel}>
            <Text style={styles.adLabelText}>Ad</Text>
          </View>
          <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
            <Ionicons name="close" size={14} color="#999" />
          </TouchableOpacity>
        </View>
        <NativeBannerAd
          unitId={adUnitId}
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          requestOptions={{ requestNonPersonalizedAdsOnly: true }}
          onAdLoaded={() => trackAdEvent('impression')}
          onAdFailedToLoad={(error: any) => {
            console.log('Banner ad failed:', error);
            setNativeAdError(true);
          }}
          onAdOpened={() => trackAdEvent('click')}
        />
      </Animated.View>
    );
  }

  // ======= SIMULATED BANNER (Web/Fallback) =======
  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }, style]}>
      <TouchableOpacity
        style={[styles.adContent, { backgroundColor: currentAd.bgColor }]}
        onPress={handleAdClick}
        activeOpacity={0.9}
      >
        <View style={styles.adLabel}>
          <Text style={styles.adLabelText}>Ad</Text>
        </View>
        <View style={styles.adBody}>
          <View style={[styles.iconContainer, { backgroundColor: currentAd.accentColor + '30' }]}>
            <Ionicons name={currentAd.icon} size={24} color={currentAd.accentColor} />
          </View>
          <View style={styles.textContainer}>
            <Text style={styles.adTitle} numberOfLines={1}>{currentAd.title}</Text>
            <Text style={styles.adDescription} numberOfLines={1}>{currentAd.description}</Text>
          </View>
          <View style={[styles.ctaButton, { backgroundColor: currentAd.accentColor }]}>
            <Text style={styles.ctaText}>{currentAd.cta}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
          <Ionicons name="close" size={14} color="#999" />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  nativeContainer: {
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#111',
    borderWidth: 1,
    borderColor: '#333',
  },
  nativeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  container: {
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  adContent: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    position: 'relative',
  },
  adLabel: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  adLabelText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  adBody: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
    marginRight: 8,
  },
  adTitle: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  adDescription: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    marginTop: 2,
  },
  ctaButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  ctaText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  closeButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
