import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, FlatList } from 'react-native';
import { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuthStore } from '../../store/authStore';
import api from '../../utils/api';

export default function GiftDashboardScreen() {
  const { user } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dashboard, setDashboard] = useState<any>(null);

  useEffect(() => {
    if (user) fetchDashboard();
  }, [user]);

  const fetchDashboard = async () => {
    if (!user) return;
    try {
      const response = await api.get(`/api/gifts/dashboard?firebase_uid=${user.firebaseUid}`);
      setDashboard(response.data);
    } catch (error) {
      console.error('Failed to fetch gift dashboard:', error);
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

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Gift Earnings</Text>
        <TouchableOpacity onPress={onRefresh}>
          <Ionicons name="refresh" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FF6B6B" />}
      >
        <LinearGradient colors={['#E91E63', '#C2185B']} style={styles.earningsCard}>
          <Text style={styles.earningsLabel}>Total Gift Earnings</Text>
          <Text style={styles.earningsAmount}>₹{dashboard?.total_earnings.toFixed(2) || '0.00'}</Text>
          <Text style={styles.earningsSubtext}>{dashboard?.total_gifts || 0} gifts received</Text>
        </LinearGradient>

        {dashboard?.top_senders && dashboard.top_senders.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Top Supporters</Text>
            {dashboard.top_senders.slice(0, 5).map((sender: any, index: number) => (
              <View key={sender.user_id} style={styles.senderCard}>
                <View style={styles.rank}>
                  <Text style={styles.rankText}>#{index + 1}</Text>
                </View>
                <View style={styles.senderInfo}>
                  <Text style={styles.senderName}>{sender.user_name}</Text>
                  <Text style={styles.senderStats}>{sender.gift_count} gifts</Text>
                </View>
                <Text style={styles.senderAmount}>₹{sender.total_amount.toFixed(2)}</Text>
              </View>
            ))}
          </View>
        )}

        {dashboard?.gift_breakdown && dashboard.gift_breakdown.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Gift Breakdown</Text>
            {dashboard.gift_breakdown.map((gift: any) => (
              <View key={gift.name} style={styles.giftBreakdownCard}>
                <Text style={styles.giftBreakdownIcon}>{gift.icon}</Text>
                <View style={styles.giftBreakdownInfo}>
                  <Text style={styles.giftBreakdownName}>{gift.name}</Text>
                  <Text style={styles.giftBreakdownStats}>{gift.count} received</Text>
                </View>
                <Text style={styles.giftBreakdownAmount}>₹{gift.total.toFixed(2)}</Text>
              </View>
            ))}
          </View>
        )}

        {dashboard?.total_gifts === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🎁</Text>
            <Text style={styles.emptyText}>No gifts received yet</Text>
            <Text style={styles.emptySubtext}>Create amazing content to receive gifts from fans</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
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
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFF' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 16 },
  earningsCard: {
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    marginBottom: 24,
  },
  earningsLabel: { fontSize: 14, color: '#FFF', opacity: 0.9, marginBottom: 8 },
  earningsAmount: { fontSize: 48, fontWeight: 'bold', color: '#FFF', marginBottom: 8 },
  earningsSubtext: { fontSize: 14, color: '#FFF', opacity: 0.8 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF', marginBottom: 12 },
  senderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  rank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FF6B6B',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankText: { fontSize: 14, fontWeight: 'bold', color: '#FFF' },
  senderInfo: { flex: 1 },
  senderName: { fontSize: 16, fontWeight: 'bold', color: '#FFF', marginBottom: 4 },
  senderStats: { fontSize: 13, color: '#999' },
  senderAmount: { fontSize: 16, fontWeight: 'bold', color: '#4CAF50' },
  giftBreakdownCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  giftBreakdownIcon: { fontSize: 32, marginRight: 12 },
  giftBreakdownInfo: { flex: 1 },
  giftBreakdownName: { fontSize: 16, fontWeight: 'bold', color: '#FFF', marginBottom: 4 },
  giftBreakdownStats: { fontSize: 13, color: '#999' },
  giftBreakdownAmount: { fontSize: 16, fontWeight: 'bold', color: '#4CAF50' },
  emptyState: { alignItems: 'center', paddingVertical: 48 },
  emptyIcon: { fontSize: 80, marginBottom: 16 },
  emptyText: { fontSize: 20, fontWeight: 'bold', color: '#FFF', marginBottom: 8 },
  emptySubtext: { fontSize: 14, color: '#666', textAlign: 'center', paddingHorizontal: 32 },
});
