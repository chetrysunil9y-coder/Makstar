import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import api from '../../utils/api';

interface Withdrawal {
  _id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  amount: number;
  bank_account: string;
  ifsc_code: string;
  account_holder_name: string;
  status: string;
  fraud_score: number;
  fraud_reasons: string[];
  is_flagged: boolean;
  requested_at: string;
}

export default function AdminWithdrawalsScreen() {
  const router = useRouter();
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'flagged'>('pending');

  useEffect(() => {
    fetchWithdrawals();
    fetchAnalytics();
  }, [filter]);

  const fetchWithdrawals = async () => {
    try {
      let endpoint = '/api/admin/withdrawals';
      if (filter === 'pending') endpoint += '?status=pending';
      if (filter === 'flagged') endpoint += '?flagged_only=true';

      const response = await api.get(endpoint);
      setWithdrawals(response.data.withdrawals);
    } catch (error) {
      console.error('Failed to fetch withdrawals:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const response = await api.get('/api/admin/wallet/analytics');
      setAnalytics(response.data);
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
    }
  };

  const handleApprove = async (withdrawalId: string, amount: number, userName: string) => {
    Alert.alert(
      'Approve Withdrawal',
      `Approve withdrawal of ₹${amount} for ${userName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            try {
              await api.post(`/api/admin/withdrawals/${withdrawalId}/approve`);
              Alert.alert('Success', 'Withdrawal approved successfully');
              fetchWithdrawals();
              fetchAnalytics();
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.detail || 'Failed to approve');
            }
          }
        }
      ]
    );
  };

  const handleReject = async (withdrawalId: string, userName: string) => {
    Alert.prompt(
      'Reject Withdrawal',
      `Provide reason for rejecting ${userName}'s withdrawal:`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          onPress: async (reason) => {
            try {
              await api.post(`/api/admin/withdrawals/${withdrawalId}/reject?reason=${reason || 'Not specified'}`);
              Alert.alert('Success', 'Withdrawal rejected');
              fetchWithdrawals();
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.detail || 'Failed to reject');
            }
          }
        }
      ],
      'plain-text'
    );
  };

  const renderWithdrawal = ({ item }: { item: Withdrawal }) => (
    <View style={[styles.withdrawalCard, item.is_flagged && styles.flaggedCard]}>
      {item.is_flagged && (
        <View style={styles.flaggedBadge}>
          <Ionicons name="warning" size={16} color="#FF6B6B" />
          <Text style={styles.flaggedText}>FLAGGED</Text>
        </View>
      )}

      <View style={styles.withdrawalHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{item.user_name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.withdrawalInfo}>
          <Text style={styles.withdrawalName}>{item.user_name}</Text>
          <Text style={styles.withdrawalEmail}>{item.user_email}</Text>
          <Text style={styles.withdrawalDate}>
            {new Date(item.requested_at).toLocaleDateString()}
          </Text>
        </View>
        <View style={styles.amountContainer}>
          <Text style={styles.amount}>₹{item.amount.toFixed(2)}</Text>
          <View style={[styles.statusBadge,
            item.status === 'approved' && styles.statusApproved,
            item.status === 'rejected' && styles.statusRejected
          ]}>
            <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
          </View>
        </View>
      </View>

      <View style={styles.bankDetails}>
        <View style={styles.bankDetailRow}>
          <Text style={styles.bankLabel}>Account:</Text>
          <Text style={styles.bankValue}>{item.bank_account}</Text>
        </View>
        <View style={styles.bankDetailRow}>
          <Text style={styles.bankLabel}>IFSC:</Text>
          <Text style={styles.bankValue}>{item.ifsc_code}</Text>
        </View>
        <View style={styles.bankDetailRow}>
          <Text style={styles.bankLabel}>Name:</Text>
          <Text style={styles.bankValue}>{item.account_holder_name}</Text>
        </View>
      </View>

      {item.is_flagged && (
        <View style={styles.fraudSection}>
          <Text style={styles.fraudTitle}>
            Fraud Score: {item.fraud_score}/100
          </Text>
          {item.fraud_reasons.map((reason, index) => (
            <Text key={index} style={styles.fraudReason}>• {reason}</Text>
          ))}
        </View>
      )}

      {item.status === 'pending' && (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionButton, styles.approveButton]}
            onPress={() => handleApprove(item._id, item.amount, item.user_name)}
          >
            <Ionicons name="checkmark-circle" size={20} color="#FFF" />
            <Text style={styles.actionButtonText}>Approve</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.rejectButton]}
            onPress={() => handleReject(item._id, item.user_name)}
          >
            <Ionicons name="close-circle" size={20} color="#FFF" />
            <Text style={styles.actionButtonText}>Reject</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Withdrawal Requests</Text>
        <View style={{ width: 28 }} />
      </View>

      {analytics && (
        <LinearGradient colors={['#2a2a2a', '#1a1a1a']} style={styles.analyticsCard}>
          <View style={styles.analyticRow}>
            <View style={styles.analyticItem}>
              <Text style={styles.analyticLabel}>Pending</Text>
              <Text style={styles.analyticValue}>₹{analytics.pending_withdrawals?.amount.toFixed(2) || '0.00'}</Text>
              <Text style={styles.analyticSubtext}>{analytics.pending_withdrawals?.count || 0} requests</Text>
            </View>
            <View style={styles.analyticItem}>
              <Text style={styles.analyticLabel}>Flagged</Text>
              <Text style={[styles.analyticValue, styles.flaggedValue]}>{analytics.flagged_withdrawals || 0}</Text>
              <Text style={styles.analyticSubtext}>needs review</Text>
            </View>
          </View>
        </LinearGradient>
      )}

      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'pending' && styles.filterTabActive]}
          onPress={() => setFilter('pending')}
        >
          <Text style={[styles.filterText, filter === 'pending' && styles.filterTextActive]}>
            Pending
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'flagged' && styles.filterTabActive]}
          onPress={() => setFilter('flagged')}
        >
          <Text style={[styles.filterText, filter === 'flagged' && styles.filterTextActive]}>
            Flagged
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'all' && styles.filterTabActive]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
            All
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B6B" />
        </View>
      ) : withdrawals.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No withdrawal requests</Text>
        </View>
      ) : (
        <FlatList
          data={withdrawals}
          renderItem={renderWithdrawal}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.list}
        />
      )}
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
  analyticsCard: {
    margin: 16,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  analyticRow: { flexDirection: 'row', justifyContent: 'space-around' },
  analyticItem: { alignItems: 'center' },
  analyticLabel: { fontSize: 12, color: '#999', marginBottom: 8 },
  analyticValue: { fontSize: 24, fontWeight: 'bold', color: '#FFF', marginBottom: 4 },
  analyticSubtext: { fontSize: 12, color: '#666' },
  flaggedValue: { color: '#FF6B6B' },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1a1a1a',
    alignItems: 'center',
  },
  filterTabActive: { backgroundColor: '#FF6B6B' },
  filterText: { fontSize: 14, color: '#999' },
  filterTextActive: { color: '#FFF', fontWeight: 'bold' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 16, color: '#666' },
  list: { padding: 16 },
  withdrawalCard: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  flaggedCard: { borderColor: '#FF6B6B', backgroundColor: '#2a1a1a' },
  flaggedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3a1a1a',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 12,
    gap: 6,
  },
  flaggedText: { fontSize: 11, fontWeight: 'bold', color: '#FF6B6B' },
  withdrawalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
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
  avatarText: { fontSize: 20, fontWeight: 'bold', color: '#FFF' },
  withdrawalInfo: { flex: 1 },
  withdrawalName: { fontSize: 16, fontWeight: 'bold', color: '#FFF', marginBottom: 2 },
  withdrawalEmail: { fontSize: 13, color: '#999', marginBottom: 2 },
  withdrawalDate: { fontSize: 12, color: '#666' },
  amountContainer: { alignItems: 'flex-end' },
  amount: { fontSize: 20, fontWeight: 'bold', color: '#4CAF50', marginBottom: 8 },
  statusBadge: {
    backgroundColor: '#FF9800',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusApproved: { backgroundColor: '#4CAF50' },
  statusRejected: { backgroundColor: '#F44336' },
  statusText: { fontSize: 10, fontWeight: 'bold', color: '#FFF' },
  bankDetails: {
    backgroundColor: '#0a0a0a',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  bankDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  bankLabel: { fontSize: 13, color: '#999' },
  bankValue: { fontSize: 13, color: '#FFF', fontWeight: '600' },
  fraudSection: {
    backgroundColor: '#2a1a1a',
    borderWidth: 1,
    borderColor: '#FF6B6B',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  fraudTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FF6B6B',
    marginBottom: 8,
  },
  fraudReason: { fontSize: 12, color: '#999', marginBottom: 4 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  approveButton: { backgroundColor: '#4CAF50' },
  rejectButton: { backgroundColor: '#F44336' },
  actionButtonText: { fontSize: 14, fontWeight: 'bold', color: '#FFF' },
});
