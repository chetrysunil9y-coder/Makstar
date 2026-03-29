import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import api from '../../utils/api';

interface AdAnalytics {
  period_days: number;
  summary: {
    total_impressions: number;
    total_clicks: number;
    total_closes: number;
    total_errors: number;
    ctr: number;
    total_events: number;
    total_all_time_events: number;
  };
  revenue: {
    total: number;
    from_impressions: number;
    from_clicks: number;
    platform_share: number;
    creator_share: number;
  };
  by_ad_type: Record<string, { impressions: number; clicks: number; errors: number }>;
  by_screen: Record<string, { impressions: number; clicks: number }>;
  daily_data: Array<{ date: string; impressions: number; clicks: number; revenue: number }>;
}

export default function AdAnalyticsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<AdAnalytics | null>(null);
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [periodDays, setPeriodDays] = useState(30);

  useEffect(() => {
    fetchAnalytics();
    fetchAdConfig();
  }, [periodDays]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/api/admin/ads/analytics?days=${periodDays}`);
      setAnalytics(response.data);
    } catch (error) {
      console.error('Failed to fetch ad analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAdConfig = async () => {
    try {
      const response = await api.get('/api/ads/config');
      setAdsEnabled(response.data.ads_enabled);
    } catch (error) {
      console.error('Failed to fetch ad config:', error);
    }
  };

  const toggleAds = async (value: boolean) => {
    try {
      await api.post(`/api/admin/ads/toggle?enabled=${value}`);
      setAdsEnabled(value);
    } catch (error) {
      console.error('Failed to toggle ads:', error);
    }
  };

  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF6B6B" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ad Analytics</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Ads Toggle */}
        <View style={styles.toggleCard}>
          <View style={styles.toggleInfo}>
            <Ionicons name="megaphone" size={24} color="#FF6B6B" />
            <View style={styles.toggleTextContainer}>
              <Text style={styles.toggleTitle}>Ads System</Text>
              <Text style={styles.toggleSubtitle}>
                {adsEnabled ? 'Active - Serving ads' : 'Disabled - No ads shown'}
              </Text>
            </View>
          </View>
          <Switch
            value={adsEnabled}
            onValueChange={toggleAds}
            trackColor={{ false: '#333', true: '#FF6B6B50' }}
            thumbColor={adsEnabled ? '#FF6B6B' : '#666'}
          />
        </View>

        {/* Period Selector */}
        <View style={styles.periodSelector}>
          {[7, 14, 30, 90].map(days => (
            <TouchableOpacity
              key={days}
              style={[styles.periodButton, periodDays === days && styles.periodButtonActive]}
              onPress={() => setPeriodDays(days)}
            >
              <Text style={[styles.periodText, periodDays === days && styles.periodTextActive]}>
                {days}D
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Revenue Summary */}
        <View style={styles.revenueCard}>
          <Text style={styles.sectionTitle}>Revenue Summary</Text>
          <Text style={styles.totalRevenue}>
            {'\u20B9'}{analytics?.revenue.total.toFixed(2) || '0.00'}
          </Text>
          <Text style={styles.revenueSubtext}>Total estimated revenue ({periodDays} days)</Text>
          
          <View style={styles.revenueSplit}>
            <View style={styles.revenueItem}>
              <View style={[styles.revenueDot, { backgroundColor: '#4CAF50' }]} />
              <Text style={styles.revenueLabel}>Platform (30%)</Text>
              <Text style={styles.revenueAmount}>
                {'\u20B9'}{analytics?.revenue.platform_share.toFixed(2) || '0'}
              </Text>
            </View>
            <View style={styles.revenueItem}>
              <View style={[styles.revenueDot, { backgroundColor: '#2196F3' }]} />
              <Text style={styles.revenueLabel}>Creators (70%)</Text>
              <Text style={styles.revenueAmount}>
                {'\u20B9'}{analytics?.revenue.creator_share.toFixed(2) || '0'}
              </Text>
            </View>
          </View>

          <View style={styles.revenueBreakdown}>
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>From Impressions</Text>
              <Text style={styles.breakdownValue}>
                {'\u20B9'}{analytics?.revenue.from_impressions.toFixed(2) || '0'}
              </Text>
            </View>
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>From Clicks</Text>
              <Text style={styles.breakdownValue}>
                {'\u20B9'}{analytics?.revenue.from_clicks.toFixed(2) || '0'}
              </Text>
            </View>
          </View>
        </View>

        {/* Performance Metrics */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Performance Metrics</Text>
          <View style={styles.metricsGrid}>
            <View style={styles.metricCard}>
              <Ionicons name="eye-outline" size={28} color="#4CAF50" />
              <Text style={styles.metricValue}>
                {formatNumber(analytics?.summary.total_impressions || 0)}
              </Text>
              <Text style={styles.metricLabel}>Impressions</Text>
            </View>

            <View style={styles.metricCard}>
              <Ionicons name="hand-left-outline" size={28} color="#2196F3" />
              <Text style={styles.metricValue}>
                {formatNumber(analytics?.summary.total_clicks || 0)}
              </Text>
              <Text style={styles.metricLabel}>Clicks</Text>
            </View>

            <View style={styles.metricCard}>
              <Ionicons name="trending-up-outline" size={28} color="#FF9800" />
              <Text style={styles.metricValue}>
                {analytics?.summary.ctr || 0}%
              </Text>
              <Text style={styles.metricLabel}>CTR</Text>
            </View>

            <View style={styles.metricCard}>
              <Ionicons name="close-circle-outline" size={28} color="#FF6B6B" />
              <Text style={styles.metricValue}>
                {formatNumber(analytics?.summary.total_closes || 0)}
              </Text>
              <Text style={styles.metricLabel}>Closes</Text>
            </View>
          </View>
        </View>

        {/* By Ad Type */}
        {analytics?.by_ad_type && Object.keys(analytics.by_ad_type).length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>By Ad Type</Text>
            {Object.entries(analytics.by_ad_type).map(([type, stats]) => (
              <View key={type} style={styles.typeRow}>
                <View style={styles.typeInfo}>
                  <Ionicons 
                    name={type === 'banner' ? 'image-outline' : type === 'interstitial' ? 'albums-outline' : 'film-outline'} 
                    size={20} 
                    color="#FFF" 
                  />
                  <Text style={styles.typeName}>
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </Text>
                </View>
                <View style={styles.typeStats}>
                  <Text style={styles.typeStatText}>{formatNumber(stats.impressions)} imp</Text>
                  <Text style={styles.typeStatDivider}>|</Text>
                  <Text style={styles.typeStatText}>{formatNumber(stats.clicks)} clicks</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* By Screen */}
        {analytics?.by_screen && Object.keys(analytics.by_screen).length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>By Screen</Text>
            {Object.entries(analytics.by_screen).map(([screen, stats]) => (
              <View key={screen} style={styles.typeRow}>
                <View style={styles.typeInfo}>
                  <Ionicons 
                    name={screen === 'home' ? 'home-outline' : screen === 'explore' ? 'compass-outline' : 'person-outline'} 
                    size={20} 
                    color="#FFF" 
                  />
                  <Text style={styles.typeName}>
                    {screen.charAt(0).toUpperCase() + screen.slice(1)}
                  </Text>
                </View>
                <View style={styles.typeStats}>
                  <Text style={styles.typeStatText}>{formatNumber(stats.impressions)} imp</Text>
                  <Text style={styles.typeStatDivider}>|</Text>
                  <Text style={styles.typeStatText}>{formatNumber(stats.clicks)} clicks</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Ad Config Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ad Configuration</Text>
          <View style={styles.configCard}>
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>CPM Rate</Text>
              <Text style={styles.configValue}>{'\u20B9'}100 / 1000 impressions</Text>
            </View>
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>CPC Rate</Text>
              <Text style={styles.configValue}>{'\u20B9'}5 / click</Text>
            </View>
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Interstitial Frequency</Text>
              <Text style={styles.configValue}>Every 4 videos</Text>
            </View>
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Banner Screens</Text>
              <Text style={styles.configValue}>Home, Explore, Profile</Text>
            </View>
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Revenue Split</Text>
              <Text style={styles.configValue}>70% Creator / 30% Platform</Text>
            </View>
            <View style={[styles.configRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.configLabel}>Ad Provider</Text>
              <Text style={styles.configValue}>Google AdMob</Text>
            </View>
          </View>
        </View>

        {/* Ad Unit IDs */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ad Unit IDs</Text>
          <View style={styles.configCard}>
            <View style={styles.configRow}>
              <Text style={styles.configLabel}>Banner</Text>
              <Text style={[styles.configValue, { fontSize: 10 }]} numberOfLines={1}>
                ca-app-pub-6218..../5839841614
              </Text>
            </View>
            <View style={[styles.configRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.configLabel}>Interstitial</Text>
              <Text style={[styles.configValue, { fontSize: 10 }]} numberOfLines={1}>
                ca-app-pub-6218..../4878113733
              </Text>
            </View>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
  },
  content: {
    flex: 1,
  },
  toggleCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  toggleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  toggleTextContainer: {
    flex: 1,
  },
  toggleTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
  toggleSubtitle: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  periodSelector: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 16,
    gap: 8,
  },
  periodButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#1a1a1a',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  periodButtonActive: {
    backgroundColor: '#FF6B6B20',
    borderColor: '#FF6B6B',
  },
  periodText: {
    color: '#999',
    fontSize: 14,
    fontWeight: '600',
  },
  periodTextActive: {
    color: '#FF6B6B',
  },
  revenueCard: {
    backgroundColor: '#1a1a1a',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  totalRevenue: {
    fontSize: 36,
    fontWeight: '800',
    color: '#4CAF50',
    marginTop: 8,
  },
  revenueSubtext: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    marginBottom: 16,
  },
  revenueSplit: {
    gap: 10,
    marginBottom: 16,
  },
  revenueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  revenueDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  revenueLabel: {
    flex: 1,
    color: '#CCC',
    fontSize: 14,
  },
  revenueAmount: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  revenueBreakdown: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  breakdownItem: {
    flex: 1,
    backgroundColor: '#0d0d0d',
    padding: 12,
    borderRadius: 8,
  },
  breakdownLabel: {
    color: '#999',
    fontSize: 11,
    marginBottom: 4,
  },
  breakdownValue: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  section: {
    marginHorizontal: 16,
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 12,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFF',
    marginTop: 8,
  },
  metricLabel: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  typeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#222',
  },
  typeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  typeName: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  typeStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  typeStatText: {
    color: '#999',
    fontSize: 12,
  },
  typeStatDivider: {
    color: '#444',
    fontSize: 12,
  },
  configCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    overflow: 'hidden',
  },
  configRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  configLabel: {
    color: '#999',
    fontSize: 13,
  },
  configValue: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
