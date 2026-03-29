import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuthStore } from '../../store/authStore';
import api from '../../utils/api';

interface EligibilityData {
  eligible: boolean;
  criteria: {
    videos: { required: number; current: number; met: boolean };
    likes: { required: number; current: number; met: boolean };
    views: { required: number; current: number; met: boolean };
  };
  monetization_status: string;
  is_monetized: boolean;
}

export default function MonetizationEligibilityScreen() {
  const { user } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(false);
  const [eligibility, setEligibility] = useState<EligibilityData | null>(null);

  useEffect(() => {
    if (user) {
      fetchEligibility();
    }
  }, [user]);

  const fetchEligibility = async () => {
    if (!user) return;

    try {
      const response = await api.get(`/api/monetization/eligibility?firebase_uid=${user.firebaseUid}`);
      setEligibility(response.data);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to fetch eligibility');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestMonetization = async () => {
    if (!user) return;

    setRequesting(true);
    try {
      await api.post(`/api/monetization/request?firebase_uid=${user.firebaseUid}`);
      Alert.alert(
        'Success!',
        'Your monetization request has been submitted. We\'ll review it shortly.',
        [{ text: 'OK', onPress: () => fetchEligibility() }]
      );
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to submit request');
    } finally {
      setRequesting(false);
    }
  };

  if (!user) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Please login to continue</Text>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B6B" />
        </View>
      </View>
    );
  }

  if (eligibility?.is_monetized) {
    router.replace('/monetization/dashboard');
    return null;
  }

  const criteria = eligibility?.criteria;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Monetization</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <LinearGradient
          colors={['#FF6B6B', '#FF8E53']}
          style={styles.heroCard}
        >
          <Text style={styles.heroIcon}>💰</Text>
          <Text style={styles.heroTitle}>Start Earning</Text>
          <Text style={styles.heroSubtitle}>Turn your creativity into revenue</Text>
        </LinearGradient>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Eligibility Requirements</Text>
          
          <View style={[styles.criteriaCard, criteria?.videos.met && styles.criteriaCardMet]}>
            <View style={styles.criteriaIcon}>
              <Ionicons 
                name={criteria?.videos.met ? "checkmark-circle" : "videocam-outline"} 
                size={32} 
                color={criteria?.videos.met ? "#4CAF50" : "#FF6B6B"} 
              />
            </View>
            <View style={styles.criteriaInfo}>
              <Text style={styles.criteriaLabel}>Videos Uploaded</Text>
              <Text style={styles.criteriaValue}>
                {criteria?.videos.current} / {criteria?.videos.required}
              </Text>
            </View>
            {criteria?.videos.met && (
              <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
            )}
          </View>

          <View style={[styles.criteriaCard, criteria?.likes.met && styles.criteriaCardMet]}>
            <View style={styles.criteriaIcon}>
              <Ionicons 
                name={criteria?.likes.met ? "checkmark-circle" : "heart-outline"} 
                size={32} 
                color={criteria?.likes.met ? "#4CAF50" : "#FF6B6B"} 
              />
            </View>
            <View style={styles.criteriaInfo}>
              <Text style={styles.criteriaLabel}>Total Likes</Text>
              <Text style={styles.criteriaValue}>
                {criteria?.likes.current.toLocaleString()} / {criteria?.likes.required.toLocaleString()}
              </Text>
            </View>
            {criteria?.likes.met && (
              <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
            )}
          </View>

          <View style={[styles.criteriaCard, criteria?.views.met && styles.criteriaCardMet]}>
            <View style={styles.criteriaIcon}>
              <Ionicons 
                name={criteria?.views.met ? "checkmark-circle" : "eye-outline"} 
                size={32} 
                color={criteria?.views.met ? "#4CAF50" : "#FF6B6B"} 
              />
            </View>
            <View style={styles.criteriaInfo}>
              <Text style={styles.criteriaLabel}>Total Views</Text>
              <Text style={styles.criteriaValue}>
                {criteria?.views.current.toLocaleString()} / {criteria?.views.required.toLocaleString()}
              </Text>
            </View>
            {criteria?.views.met && (
              <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
            )}
          </View>
        </View>

        {eligibility?.monetization_status === 'pending' ? (
          <View style={styles.pendingCard}>
            <Ionicons name="time-outline" size={48} color="#FF9800" />
            <Text style={styles.pendingTitle}>Request Pending</Text>
            <Text style={styles.pendingText}>
              Your monetization request is being reviewed. We'll notify you once it's approved!
            </Text>
          </View>
        ) : eligibility?.eligible ? (
          <TouchableOpacity
            style={[styles.requestButton, requesting && styles.requestButtonDisabled]}
            onPress={handleRequestMonetization}
            disabled={requesting}
          >
            {requesting ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="rocket-outline" size={24} color="#FFF" />
                <Text style={styles.requestButtonText}>Request Monetization</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.notEligibleCard}>
            <Ionicons name="information-circle-outline" size={48} color="#FF6B6B" />
            <Text style={styles.notEligibleTitle}>Keep Creating!</Text>
            <Text style={styles.notEligibleText}>
              You're on the right track. Keep uploading great content to meet all the requirements.
            </Text>
          </View>
        )}

        <View style={styles.benefitsSection}>
          <Text style={styles.sectionTitle}>Monetization Benefits</Text>
          
          <View style={styles.benefitItem}>
            <Ionicons name="cash-outline" size={24} color="#4CAF50" />
            <Text style={styles.benefitText}>Earn from ad impressions and clicks</Text>
          </View>
          
          <View style={styles.benefitItem}>
            <Ionicons name="trending-up-outline" size={24} color="#4CAF50" />
            <Text style={styles.benefitText}>70% revenue share for creators</Text>
          </View>
          
          <View style={styles.benefitItem}>
            <Ionicons name="analytics-outline" size={24} color="#4CAF50" />
            <Text style={styles.benefitText}>Detailed earnings analytics</Text>
          </View>
          
          <View style={styles.benefitItem}>
            <Ionicons name="wallet-outline" size={24} color="#4CAF50" />
            <Text style={styles.benefitText}>Easy withdrawal to bank account</Text>
          </View>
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
  },
  content: {
    padding: 16,
  },
  heroCard: {
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    marginBottom: 24,
  },
  heroIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 16,
    color: '#FFF',
    opacity: 0.9,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 16,
  },
  criteriaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderWidth: 2,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  criteriaCardMet: {
    borderColor: '#4CAF50',
    backgroundColor: '#1a2a1a',
  },
  criteriaIcon: {
    marginRight: 16,
  },
  criteriaInfo: {
    flex: 1,
  },
  criteriaLabel: {
    fontSize: 14,
    color: '#999',
    marginBottom: 4,
  },
  criteriaValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFF',
  },
  pendingCard: {
    backgroundColor: '#2a2a1a',
    borderWidth: 1,
    borderColor: '#FF9800',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
  },
  pendingTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
    marginTop: 16,
    marginBottom: 8,
  },
  pendingText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  notEligibleCard: {
    backgroundColor: '#2a1a1a',
    borderWidth: 1,
    borderColor: '#FF6B6B',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
  },
  notEligibleTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
    marginTop: 16,
    marginBottom: 8,
  },
  notEligibleText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  requestButton: {
    flexDirection: 'row',
    backgroundColor: '#4CAF50',
    paddingVertical: 18,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    gap: 8,
  },
  requestButtonDisabled: {
    opacity: 0.6,
  },
  requestButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFF',
  },
  benefitsSection: {
    marginTop: 8,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  benefitText: {
    fontSize: 16,
    color: '#FFF',
    marginLeft: 16,
    flex: 1,
  },
});