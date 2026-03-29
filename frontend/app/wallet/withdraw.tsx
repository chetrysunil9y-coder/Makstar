import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../../store/authStore';
import api from '../../utils/api';

export default function WithdrawScreen() {
  const { user } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [balance, setBalance] = useState(0);
  const [formData, setFormData] = useState({
    amount: '',
    bank_account: '',
    ifsc_code: '',
    account_holder_name: '',
  });

  useEffect(() => {
    if (user) {
      fetchBalance();
    }
  }, [user]);

  const fetchBalance = async () => {
    if (!user) return;
    try {
      const response = await api.get(`/api/wallet/balance?firebase_uid=${user.firebaseUid}`);
      setBalance(response.data.balance);
    } catch (error) {
      console.error('Failed to fetch balance:', error);
    }
  };

  const handleWithdraw = async () => {
    if (!formData.amount || !formData.bank_account || !formData.ifsc_code || !formData.account_holder_name) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }

    const amount = parseFloat(formData.amount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    if (amount > balance) {
      Alert.alert('Error', 'Insufficient balance');
      return;
    }

    try {
      setLoading(true);
      const response = await api.post(`/api/wallet/withdraw?firebase_uid=${user?.firebaseUid}`, {
        amount,
        bank_account: formData.bank_account,
        ifsc_code: formData.ifsc_code.toUpperCase(),
        account_holder_name: formData.account_holder_name,
      });

      Alert.alert(
        'Withdrawal Request Submitted',
        `Your withdrawal request for ₹${amount} has been submitted. ${response.data.is_flagged ? 'It has been flagged for review due to security checks.' : 'It will be reviewed shortly.'}`,
        [
          {
            text: 'OK',
            onPress: () => router.back()
          }
        ]
      );
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Withdrawal request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Withdraw Funds</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Available Balance</Text>
          <Text style={styles.balanceAmount}>₹{balance.toFixed(2)}</Text>
        </View>

        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Amount *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter amount"
              placeholderTextColor="#666"
              value={formData.amount}
              onChangeText={(text) => setFormData({ ...formData, amount: text })}
              keyboardType="decimal-pad"
              editable={!loading}
            />
            <Text style={styles.hint}>Minimum withdrawal: ₹500</Text>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Account Holder Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="As per bank account"
              placeholderTextColor="#666"
              value={formData.account_holder_name}
              onChangeText={(text) => setFormData({ ...formData, account_holder_name: text })}
              editable={!loading}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Bank Account Number *</Text>
            <TextInput
              style={styles.input}
              placeholder="1234567890"
              placeholderTextColor="#666"
              value={formData.bank_account}
              onChangeText={(text) => setFormData({ ...formData, bank_account: text })}
              keyboardType="number-pad"
              editable={!loading}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>IFSC Code *</Text>
            <TextInput
              style={styles.input}
              placeholder="SBIN0001234"
              placeholderTextColor="#666"
              value={formData.ifsc_code}
              onChangeText={(text) => setFormData({ ...formData, ifsc_code: text.toUpperCase() })}
              autoCapitalize="characters"
              editable={!loading}
            />
          </View>

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleWithdraw}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="arrow-up-circle-outline" size={24} color="#FFF" />
                <Text style={styles.buttonText}>Request Withdrawal</Text>
              </>
            )}
          </TouchableOpacity>

          <View style={styles.infoBox}>
            <Ionicons name="information-circle-outline" size={20} color="#FF9800" />
            <Text style={styles.infoText}>
              Withdrawal requests are reviewed by admin. Processing time: 1-3 business days.
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
  content: { flexGrow: 1, padding: 16 },
  balanceCard: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
  },
  balanceLabel: { fontSize: 14, color: '#999', marginBottom: 8 },
  balanceAmount: { fontSize: 32, fontWeight: 'bold', color: '#4CAF50' },
  form: { width: '100%' },
  inputContainer: { marginBottom: 20 },
  label: { fontSize: 14, color: '#FFF', marginBottom: 8, fontWeight: '600' },
  input: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#FFF',
  },
  hint: { fontSize: 12, color: '#666', marginTop: 4 },
  button: {
    flexDirection: 'row',
    backgroundColor: '#FF9800',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { fontSize: 16, fontWeight: 'bold', color: '#FFF' },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#2a2a1a',
    borderWidth: 1,
    borderColor: '#FF9800',
    borderRadius: 12,
    padding: 16,
    marginTop: 24,
    gap: 12,
  },
  infoText: { flex: 1, fontSize: 13, color: '#FFF', lineHeight: 18 },
});