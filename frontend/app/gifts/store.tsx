import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, Modal } from 'react-native';
import { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuthStore } from '../../store/authStore';
import api from '../../utils/api';

interface Gift {
  _id: string;
  name: string;
  description: string;
  price: number;
  icon_emoji: string;
  category: string;
  is_active: boolean;
}

export default function GiftStoreScreen() {
  const { user } = useAuthStore();
  const router = useRouter();
  const params = useLocalSearchParams();
  const { toUserId, toUserName } = params;
  
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedGift, setSelectedGift] = useState<Gift | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetchGifts();
    if (user) fetchBalance();
  }, []);

  const fetchGifts = async () => {
    try {
      const response = await api.get('/api/gifts');
      setGifts(response.data.gifts);
    } catch (error) {
      console.error('Failed to fetch gifts:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchBalance = async () => {
    if (!user) return;
    try {
      const response = await api.get(`/api/wallet/balance?firebase_uid=${user.firebaseUid}`);
      setBalance(response.data.balance);
    } catch (error) {
      console.error('Failed to fetch balance:', error);
    }
  };

  const handleSendGift = async () => {
    if (!selectedGift || !user || !toUserId) return;

    if (balance < selectedGift.price) {
      Alert.alert('Insufficient Balance', 'Please add money to your wallet first');
      return;
    }

    setSending(true);
    try {
      const response = await api.post(`/api/gifts/send?firebase_uid=${user.firebaseUid}`, {
        gift_id: selectedGift._id,
        to_user_id: toUserId,
      });

      Alert.alert(
        'Gift Sent! 🎉',
        `You sent ${selectedGift.icon_emoji} ${selectedGift.name} to ${toUserName}!\n\nCreator received: ₹${response.data.creator_received}`,
        [{ text: 'OK', onPress: () => {
          setSelectedGift(null);
          fetchBalance();
          router.back();
        }}]
      );
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to send gift');
    } finally {
      setSending(false);
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'basic': return ['#4CAF50', '#45a049'];
      case 'romantic': return ['#E91E63', '#C2185B'];
      case 'premium': return ['#FF9800', '#F57C00'];
      default: return ['#2196F3', '#1976D2'];
    }
  };

  const renderGift = ({ item }: { item: Gift }) => (
    <TouchableOpacity
      style={styles.giftCard}
      onPress={() => setSelectedGift(item)}
    >
      <LinearGradient
        colors={getCategoryColor(item.category)}
        style={styles.giftGradient}
      >
        <Text style={styles.giftIcon}>{item.icon_emoji}</Text>
        <Text style={styles.giftName}>{item.name}</Text>
        <Text style={styles.giftPrice}>₹{item.price}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Gift Store</Text>
        <View style={{ width: 28 }} />
      </View>

      {toUserName && (
        <View style={styles.recipientBanner}>
          <Text style={styles.recipientText}>Sending gift to</Text>
          <Text style={styles.recipientName}>{toUserName}</Text>
        </View>
      )}

      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Your Wallet Balance</Text>
        <Text style={styles.balanceAmount}>₹{balance.toFixed(2)}</Text>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B6B" />
        </View>
      ) : (
        <FlatList
          data={gifts}
          renderItem={renderGift}
          keyExtractor={(item) => item._id}
          numColumns={2}
          contentContainerStyle={styles.giftGrid}
        />
      )}

      <Modal
        visible={selectedGift !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedGift(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedGift && (
              <>
                <Text style={styles.modalIcon}>{selectedGift.icon_emoji}</Text>
                <Text style={styles.modalTitle}>{selectedGift.name}</Text>
                <Text style={styles.modalDescription}>{selectedGift.description}</Text>
                <Text style={styles.modalPrice}>₹{selectedGift.price}</Text>

                <View style={styles.splitInfo}>
                  <Text style={styles.splitText}>Creator gets: ₹{(selectedGift.price * 0.5).toFixed(2)}</Text>
                  <Text style={styles.splitText}>Platform: ₹{(selectedGift.price * 0.5).toFixed(2)}</Text>
                </View>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.sendButton]}
                    onPress={handleSendGift}
                    disabled={sending}
                  >
                    {sending ? (
                      <ActivityIndicator color="#FFF" />
                    ) : (
                      <>
                        <Ionicons name="gift-outline" size={24} color="#FFF" />
                        <Text style={styles.modalButtonText}>Send Gift</Text>
                      </>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => setSelectedGift(null)}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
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
  recipientBanner: {
    backgroundColor: '#1a1a1a',
    padding: 12,
    alignItems: 'center',
  },
  recipientText: { fontSize: 12, color: '#999', marginBottom: 4 },
  recipientName: { fontSize: 18, fontWeight: 'bold', color: '#FF6B6B' },
  balanceCard: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
    margin: 16,
    alignItems: 'center',
  },
  balanceLabel: { fontSize: 12, color: '#999', marginBottom: 4 },
  balanceAmount: { fontSize: 24, fontWeight: 'bold', color: '#4CAF50' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  giftGrid: { padding: 16 },
  giftCard: {
    flex: 1,
    margin: 6,
    aspectRatio: 1,
  },
  giftGradient: {
    flex: 1,
    borderRadius: 12,
    padding: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  giftIcon: { fontSize: 48, marginBottom: 8 },
  giftName: { fontSize: 14, fontWeight: 'bold', color: '#FFF', marginBottom: 4, textAlign: 'center' },
  giftPrice: { fontSize: 16, fontWeight: 'bold', color: '#FFF' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  modalIcon: { fontSize: 80, marginBottom: 16 },
  modalTitle: { fontSize: 24, fontWeight: 'bold', color: '#FFF', marginBottom: 8 },
  modalDescription: { fontSize: 14, color: '#999', marginBottom: 16, textAlign: 'center' },
  modalPrice: { fontSize: 32, fontWeight: 'bold', color: '#4CAF50', marginBottom: 24 },
  splitInfo: {
    flexDirection: 'row',
    gap: 24,
    marginBottom: 24,
  },
  splitText: { fontSize: 12, color: '#666' },
  modalActions: { width: '100%', gap: 12 },
  modalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  sendButton: { backgroundColor: '#4CAF50' },
  modalButtonText: { fontSize: 16, fontWeight: 'bold', color: '#FFF' },
  cancelButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#333',
  },
  cancelButtonText: { fontSize: 16, color: '#FFF' },
});