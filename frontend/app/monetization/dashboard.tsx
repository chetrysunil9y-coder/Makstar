import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuthStore } from '../../store/authStore';
import api from '../../utils/api';

interface DashboardData {
  is_monetized: boolean;
  total_earnings: number;
  pending_withdrawal: number;
  lifetime_revenue: number;
  ad_stats: {
    total_impressions: number;
    total_clicks: number;
    cpm: number;
    cpc: number;
  };
  revenue_breakdown: {
    from_impressions: number;
    from_clicks: number;
    platform_cut: number;
  };
  top_performing_videos: any[];
  monetized_since: string;
}

export default function MonetizationDashboard() {
  const { user } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);

  useEffect(() => {
    if (user) {
      fetchDashboard();
    }
  }, [user]);

  const fetchDashboard = async () => {
    if (!user) return;

    try {
      const response = await api.get(`/api/monetization/dashboard?firebase_uid=${user.firebaseUid}`);
      setDashboard(response.data);
    } catch (error) {
      console.error('Failed to fetch dashboard:', error);
      router.replace('/monetization');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboard();
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B6B" />
        </View>
      </View>
    );
  }

  if (!dashboard) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Earnings</Text>
        <TouchableOpacity onPress={onRefresh}>
          <Ionicons name="refresh" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#FF6B6B"
          />
        }
      >
        {/* Total Earnings Card */}
        <LinearGradient
          colors={['#4CAF50', '#45a049']}
          style={styles.earningsCard}
        >
          <Text style={styles.earningsLabel}>Total Earnings</Text>
          <Text style={styles.earningsAmount}>₹{dashboard.total_earnings.toFixed(2)}</Text>
          <Text style={styles.earningsSubtext}>Available for withdrawal</Text>
        </LinearGradient>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Ionicons name="eye-outline" size={32} color="#2196F3" />
            <Text style={styles.statNumber}>{dashboard.ad_stats.total_impressions.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Ad Impressions</Text>
          </View>

          <View style={styles.statCard}>
            <Ionicons name="hand-left-outline" size={32} color="#FF9800" />
            <Text style={styles.statNumber}>{dashboard.ad_stats.total_clicks.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Ad Clicks</Text>
          </View>
        </View>

        {/* Revenue Breakdown */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Revenue Breakdown</Text>
          
          <View style={styles.breakdownCard}>
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>From Impressions (CPM: ₹{dashboard.ad_stats.cpm})</Text>
              <Text style={styles.breakdownValue}>₹{dashboard.revenue_breakdown.from_impressions.toFixed(2)}</Text>
            </View>
            
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>From Clicks (CPC: ₹{dashboard.ad_stats.cpc})</Text>
              <Text style={styles.breakdownValue}>₹{dashboard.revenue_breakdown.from_clicks.toFixed(2)}</Text>
            </View>
            
            <View style={styles.divider} />
            
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>Your Share (70%)</Text>
              <Text style={[styles.breakdownValue, styles.highlightGreen]}>₹{dashboard.total_earnings.toFixed(2)}</Text>
            </View>
            
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>Platform Fee (30%)</Text>
              <Text style={styles.breakdownValue}>₹{dashboard.revenue_breakdown.platform_cut.toFixed(2)}</Text>
            </View>
          </View>
        </View>

        {/* Top Performing Videos */}
        {dashboard.top_performing_videos.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Top Earning Videos</Text>
            
            {dashboard.top_performing_videos.map((video) => (
              <View key={video._id} style={styles.videoCard}>
                <View style={styles.videoIcon}>
                  <Ionicons name="videocam" size={24} color="#FF6B6B" />
                </View>
                <View style={styles.videoInfo}>
                  <Text style={styles.videoTitle} numberOfLines={1}>{video.title}</Text>
                  <View style={styles.videoStats}>
                    <Text style={styles.videoStat}>
                      <Ionicons name="eye-outline" size={12} color="#999" /> {video.views_count}
                    </Text>
                    <Text style={styles.videoStat}>
                      <Ionicons name="heart-outline" size={12} color="#999" /> {video.likes?.length || 0}
                    </Text>
                  </View>
                </View>
                <Text style={styles.videoEarnings}>₹{video.ad_revenue?.toFixed(2) || '0.00'}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Action Buttons */}
        <TouchableOpacity style={styles.withdrawButton}>
          <Ionicons name="wallet-outline" size={24} color="#FFF" />
          <Text style={styles.withdrawButtonText}>Request Withdrawal</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.secondaryButton}
          onPress={() => router.push('/monetization/earnings')}
        >
          <Text style={styles.secondaryButtonText}>View Detailed History</Text>
        </TouchableOpacity>

        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={20} color="#FF6B6B" />
          <Text style={styles.infoText}>
            Earnings are updated in real-time. Minimum withdrawal amount is ₹500.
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
  earningsCard: {
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    marginBottom: 24,
  },
  earningsLabel: {
    fontSize: 14,
    color: '#FFF',
    opacity: 0.9,
    marginBottom: 8,
  },
  earningsAmount: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 8,
  },
  earningsSubtext: {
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
    fontSize: 12,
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
  videoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  videoIcon: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#2a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  videoInfo: {
    flex: 1,
  },
  videoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFF',
    marginBottom: 4,
  },
  videoStats: {
    flexDirection: 'row',
    gap: 12,
  },
  videoStat: {
    fontSize: 12,
    color: '#999',
  },
  videoEarnings: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  withdrawButton: {
    flexDirection: 'row',
    backgroundColor: '#4CAF50',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    gap: 8,
  },
  withdrawButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#333',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 24,
  },
  secondaryButtonText: {
    fontSize: 16,
    color: '#FFF',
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