import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, FlatList } from 'react-native';
import { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import api from '../../utils/api';

interface Creator {
  _id: string;
  name: string;
  email: string;
  total_earnings: number;
  ad_impressions: number;
  ad_clicks: number;
  video_count: number;
}

interface PlatformStats {
  total_monetized_users: number;
  total_ad_impressions: number;
  total_ad_clicks: number;
  total_revenue: number;
  creator_share: number;
  platform_share: number;
}

export default function AdminMonetizationAnalytics() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [platformStats, setPlatformStats] = useState<PlatformStats | null>(null);
  const [topEarners, setTopEarners] = useState<Creator[]>([]);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const response = await api.get('/api/admin/monetization/analytics');
      setPlatformStats(response.data.platform_stats);
      setTopEarners(response.data.top_earners);
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderCreator = ({ item }: { item: Creator }) => (
    <TouchableOpacity style={styles.creatorCard}>
      <View style={styles.creatorHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{item.name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.creatorInfo}>
          <Text style={styles.creatorName}>{item.name}</Text>
          <Text style={styles.creatorEmail}>{item.email}</Text>
        </View>
        <Text style={styles.creatorEarnings}>₹{item.total_earnings.toFixed(2)}</Text>
      </View>
      <View style={styles.creatorStats}>
        <View style={styles.creatorStat}>
          <Ionicons name="videocam" size={14} color="#999" />
          <Text style={styles.creatorStatText}>{item.video_count}</Text>
        </View>
        <View style={styles.creatorStat}>
          <Ionicons name="eye" size={14} color="#999" />
          <Text style={styles.creatorStatText}>{item.ad_impressions.toLocaleString()}</Text>
        </View>
        <View style={styles.creatorStat}>
          <Ionicons name="hand-left" size={14} color="#999" />
          <Text style={styles.creatorStatText}>{item.ad_clicks}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B6B" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Revenue Analytics</Text>
        <TouchableOpacity onPress={fetchAnalytics}>
          <Ionicons name="refresh" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Platform Revenue Card */}
        <LinearGradient
          colors={['#4CAF50', '#45a049']}
          style={styles.revenueCard}
        >
          <Text style={styles.revenueLabel}>Platform Revenue</Text>
          <Text style={styles.revenueAmount}>₹{platformStats?.platform_share.toFixed(2)}</Text>
          <Text style={styles.revenueSubtext}>Your 30% share</Text>
        </LinearGradient>

        {/* Stats Overview */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Ionicons name="people" size={28} color="#2196F3" />
            <Text style={styles.statNumber}>{platformStats?.total_monetized_users}</Text>
            <Text style={styles.statLabel}>Monetized Users</Text>
          </View>

          <View style={styles.statCard}>
            <Ionicons name="eye-outline" size={28} color="#FF9800" />
            <Text style={styles.statNumber}>{platformStats?.total_ad_impressions.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Total Impressions</Text>
          </View>
        </View>

        {/* Revenue Breakdown */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Revenue Breakdown</Text>
          
          <View style={styles.breakdownCard}>
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>Total Revenue Generated</Text>
              <Text style={styles.breakdownValue}>₹{platformStats?.total_revenue.toFixed(2)}</Text>
            </View>
            
            <View style={styles.divider} />
            
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>Creator Share (70%)</Text>
              <Text style={styles.breakdownValue}>₹{platformStats?.creator_share.toFixed(2)}</Text>
            </View>
            
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>Platform Share (30%)</Text>
              <Text style={[styles.breakdownValue, styles.highlightGreen]}>₹{platformStats?.platform_share.toFixed(2)}</Text>
            </View>
          </View>
        </View>

        {/* Top Earners */}
        {topEarners.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Top Earning Creators</Text>
            {topEarners.map((creator, index) => (
              <View key={creator._id}>
                {renderCreator({ item: creator })}
              </View>
            ))}
          </View>
        )}

        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={20} color="#FF6B6B" />
          <Text style={styles.infoText}>
            Revenue is calculated in real-time based on ad impressions and clicks.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 16,
  },
  revenueCard: {
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    marginBottom: 24,
  },
  revenueLabel: {
    fontSize: 14,
    color: '#FFF',
    opacity: 0.9,
    marginBottom: 8,
  },
  revenueAmount: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 8,
  },
  revenueSubtext: {
    fontSize: 14,
    color: '#FFF',
    opacity: 0.8,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: '#999',
    textAlign: 'center',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 12,
  },
  breakdownCard: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
  },
  breakdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  breakdownLabel: {
    fontSize: 14,
    color: '#999',
  },
  breakdownValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
  },
  highlightGreen: {
    color: '#4CAF50',
  },
  divider: {
    height: 1,
    backgroundColor: '#333',
    marginVertical: 8,
  },
  creatorCard: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  creatorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FF6B6B',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
  },
  creatorInfo: {
    flex: 1,
  },
  creatorName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 2,
  },
  creatorEmail: {
    fontSize: 13,
    color: '#999',
  },
  creatorEarnings: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  creatorStats: {
    flexDirection: 'row',
    gap: 16,
  },
  creatorStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  creatorStatText: {
    fontSize: 13,
    color: '#999',
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#999',
    lineHeight: 18,
  },
});
