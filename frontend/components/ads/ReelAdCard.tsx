import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../../utils/api';
import { useAuthStore } from '../../store/authStore';
import AD_CONFIG from './AdConfig';

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window');

interface ReelAdCardProps {
  onPress?: () => void;
}

const REEL_ADS = [
  {
    brand: 'Makstar Premium',
    tagline: 'Create Without Limits',
    description: 'Remove ads, unlock premium effects, and get priority support.',
    cta: 'Go Premium',
    bgColor: '#0f0c29',
    accentColor: '#e94560',
    icon: 'star' as const,
  },
  {
    brand: 'Music Studio',
    tagline: 'Your Sound, Your Way',
    description: 'Create beats and add trending sounds to your reels instantly.',
    cta: 'Try Free',
    bgColor: '#1a1a2e',
    accentColor: '#16213e',
    icon: 'headset' as const,
  },
  {
    brand: 'Video Effects Pro',
    tagline: 'Stunning Visual Effects',
    description: 'AR filters, transitions, and cinematic effects at your fingertips.',
    cta: 'Explore',
    bgColor: '#0c0032',
    accentColor: '#190061',
    icon: 'color-wand' as const,
  },
];

export default function ReelAdCard({ onPress }: ReelAdCardProps) {
  const { user } = useAuthStore();
  const adData = REEL_ADS[Math.floor(Math.random() * REEL_ADS.length)];
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Track impression
    trackEvent('impression');

    // Fade in
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    // CTA pulse animation
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  const trackEvent = async (eventType: string) => {
    try {
      await api.post('/api/ads/track-event', {
        ad_type: 'reel_card',
        ad_unit_id: AD_CONFIG.production.interstitial,
        event_type: eventType,
        screen: 'home',
        firebase_uid: user?.firebaseUid || null,
      });
    } catch (error) {
      // Silent
    }
  };

  const handlePress = () => {
    trackEvent('click');
    if (onPress) onPress();
  };

  return (
    <Animated.View style={[styles.container, { backgroundColor: adData.bgColor, opacity: fadeAnim }]}>
      {/* Sponsored Label */}
      <View style={styles.sponsoredBadge}>
        <Ionicons name="megaphone-outline" size={12} color="#FFF" />
        <Text style={styles.sponsoredText}>Sponsored</Text>
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        <View style={styles.iconWrapper}>
          <View style={[styles.iconBg, { backgroundColor: adData.accentColor }]}>
            <Ionicons name={adData.icon} size={44} color="#FFF" />
          </View>
        </View>

        <Text style={styles.brand}>{adData.brand}</Text>
        <Text style={styles.tagline}>{adData.tagline}</Text>
        <Text style={styles.description}>{adData.description}</Text>

        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
          <TouchableOpacity
            style={[styles.ctaButton, { backgroundColor: adData.accentColor || '#FF6B6B' }]}
            onPress={handlePress}
            activeOpacity={0.8}
          >
            <Text style={styles.ctaText}>{adData.cta}</Text>
            <Ionicons name="arrow-forward" size={18} color="#FFF" />
          </TouchableOpacity>
        </Animated.View>
      </View>

      {/* Side Actions (same as regular reel) */}
      <View style={styles.sideActions}>
        <View style={styles.adIndicator}>
          <Ionicons name="information-circle" size={24} color="rgba(255,255,255,0.5)" />
          <Text style={styles.adText}>Ad</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: SCREEN_HEIGHT,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  sponsoredBadge: {
    position: 'absolute',
    top: 60,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  sponsoredText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  iconWrapper: {
    marginBottom: 24,
  },
  iconBg: {
    width: 88,
    height: 88,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brand: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFF',
    marginBottom: 8,
    textAlign: 'center',
  },
  tagline: {
    fontSize: 18,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 12,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 32,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 30,
    gap: 8,
  },
  ctaText: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '700',
  },
  sideActions: {
    position: 'absolute',
    right: 16,
    bottom: 100,
    alignItems: 'center',
  },
  adIndicator: {
    alignItems: 'center',
  },
  adText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    marginTop: 2,
  },
});
