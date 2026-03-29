import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Animated, Dimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../../utils/api';
import { useAuthStore } from '../../store/authStore';
import AD_CONFIG, { getAdUnitId } from './AdConfig';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Conditionally import native AdMob SDK
let NativeInterstitialAd: any = null;
let AdEventType: any = null;
let TestIds: any = null;

if (Platform.OS !== 'web') {
  try {
    const admob = require('react-native-google-mobile-ads');
    NativeInterstitialAd = admob.InterstitialAd;
    AdEventType = admob.AdEventType;
    TestIds = admob.TestIds;
  } catch (e) {
    console.log('AdMob Interstitial SDK not available, using simulated ads');
  }
}

interface InterstitialAdProps {
  visible: boolean;
  onClose: () => void;
  screen: string;
  videoId?: string;
}

const INTERSTITIAL_ADS = [
  {
    title: 'Makstar Premium',
    subtitle: 'Unlock exclusive features',
    description: 'Ad-free experience, priority support, and advanced analytics for creators.',
    cta: 'Get Premium',
    gradient: ['#667eea', '#764ba2'],
    icon: 'diamond-outline' as const,
  },
  {
    title: 'Creator Academy',
    subtitle: 'Level up your content',
    description: 'Join 10,000+ creators who improved their engagement by 300% with our free courses.',
    cta: 'Start Learning',
    gradient: ['#f093fb', '#f5576c'],
    icon: 'rocket-outline' as const,
  },
  {
    title: 'Trending Sounds',
    subtitle: 'Stay ahead of trends',
    description: 'Access 100,000+ trending sounds and music tracks for your reels.',
    cta: 'Explore Sounds',
    gradient: ['#4facfe', '#00f2fe'],
    icon: 'musical-notes-outline' as const,
  },
];

export default function InterstitialAd({ visible, onClose, screen, videoId }: InterstitialAdProps) {
  const { user } = useAuthStore();
  const [adIndex] = useState(Math.floor(Math.random() * INTERSTITIAL_ADS.length));
  const [countdown, setCountdown] = useState(5);
  const [canClose, setCanClose] = useState(false);
  const [nativeAdLoaded, setNativeAdLoaded] = useState(false);
  const [useSimulated, setUseSimulated] = useState(Platform.OS === 'web' || !NativeInterstitialAd);
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const nativeAdRef = useRef<any>(null);

  const currentAd = INTERSTITIAL_ADS[adIndex];
  const isNative = Platform.OS !== 'web' && NativeInterstitialAd && !useSimulated;

  // Pre-load native interstitial
  useEffect(() => {
    if (isNative && !nativeAdRef.current) {
      const adUnitId = AD_CONFIG.useTestAds
        ? TestIds?.INTERSTITIAL || getAdUnitId('interstitial')
        : getAdUnitId('interstitial');

      const interstitial = NativeInterstitialAd.createForAdRequest(adUnitId, {
        requestNonPersonalizedAdsOnly: true,
      });

      const unsubLoaded = interstitial.addAdEventListener(AdEventType.LOADED, () => {
        setNativeAdLoaded(true);
      });

      const unsubClosed = interstitial.addAdEventListener(AdEventType.CLOSED, () => {
        trackAdEvent('close');
        onClose();
        // Reload for next time
        interstitial.load();
        setNativeAdLoaded(false);
      });

      const unsubOpened = interstitial.addAdEventListener(AdEventType.OPENED, () => {
        trackAdEvent('impression');
      });

      const unsubClicked = interstitial.addAdEventListener(AdEventType.CLICKED, () => {
        trackAdEvent('click');
      });

      const unsubError = interstitial.addAdEventListener(AdEventType.ERROR, (error: any) => {
        console.log('Interstitial ad error:', error);
        setUseSimulated(true);
      });

      interstitial.load();
      nativeAdRef.current = interstitial;

      return () => {
        unsubLoaded();
        unsubClosed();
        unsubOpened();
        unsubClicked();
        unsubError();
      };
    }
  }, [isNative]);

  // Show native ad when visible and loaded
  useEffect(() => {
    if (visible && isNative && nativeAdLoaded && nativeAdRef.current) {
      nativeAdRef.current.show();
      return;
    }

    if (visible && !isNative) {
      // Show simulated ad
      trackAdEvent('impression');

      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, friction: 6, useNativeDriver: true }),
        Animated.timing(opacityAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      ]).start();

      setCountdown(5);
      setCanClose(false);
      const interval = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            setCanClose(true);
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [visible, nativeAdLoaded]);

  const trackAdEvent = async (eventType: string) => {
    try {
      await api.post('/api/ads/track-event', {
        ad_type: 'interstitial',
        ad_unit_id: getAdUnitId('interstitial'),
        event_type: eventType,
        screen,
        video_id: videoId || null,
        firebase_uid: user?.firebaseUid || null,
      });
    } catch (error) {
      // Silent fail
    }
  };

  const handleClose = () => {
    if (!canClose) return;
    trackAdEvent('close');
    Animated.parallel([
      Animated.timing(scaleAnim, { toValue: 0.8, duration: 200, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => onClose());
  };

  const handleCtaPress = () => {
    trackAdEvent('click');
    onClose();
  };

  // Native ad is handled by the SDK modal, no need to render anything
  if (isNative) return null;

  // Simulated ad fallback
  if (!visible) return null;

  return (
    <Modal transparent visible={visible} animationType="none" statusBarTranslucent>
      <View style={styles.overlay}>
        <Animated.View style={[styles.container, { transform: [{ scale: scaleAnim }], opacity: opacityAnim }]}>
          {/* Close Button / Countdown */}
          <View style={styles.topBar}>
            <View style={styles.adBadge}>
              <Text style={styles.adBadgeText}>Ad</Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, !canClose && styles.closeBtnDisabled]}
              onPress={handleClose}
              disabled={!canClose}
            >
              {canClose ? (
                <Ionicons name="close" size={20} color="#FFF" />
              ) : (
                <Text style={styles.countdownText}>{countdown}</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Ad Content */}
          <View style={[styles.adCard, { backgroundColor: currentAd.gradient[0] }]}>
            <View style={styles.iconCircle}>
              <Ionicons name={currentAd.icon} size={48} color="#FFF" />
            </View>
            <Text style={styles.adTitle}>{currentAd.title}</Text>
            <Text style={styles.adSubtitle}>{currentAd.subtitle}</Text>
            <Text style={styles.adDescription}>{currentAd.description}</Text>

            <TouchableOpacity style={styles.ctaButton} onPress={handleCtaPress}>
              <Text style={styles.ctaButtonText}>{currentAd.cta}</Text>
              <Ionicons name="arrow-forward" size={18} color={currentAd.gradient[0]} />
            </TouchableOpacity>
          </View>

          {/* Skip Text */}
          {canClose && (
            <TouchableOpacity onPress={handleClose} style={styles.skipContainer}>
              <Text style={styles.skipText}>Skip Ad</Text>
            </TouchableOpacity>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: SCREEN_WIDTH * 0.9,
    maxWidth: 400,
    borderRadius: 20,
    overflow: 'hidden',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  adBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  adBadgeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnDisabled: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  countdownText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  adCard: {
    padding: 32,
    alignItems: 'center',
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  adTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFF',
    marginBottom: 6,
    textAlign: 'center',
  },
  adSubtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 16,
    textAlign: 'center',
  },
  adDescription: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.65)',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 28,
    paddingHorizontal: 8,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 30,
    gap: 8,
  },
  ctaButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
  },
  skipContainer: {
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  skipText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    fontWeight: '500',
  },
});
