import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Switch } from 'react-native';
import { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import api from '../../utils/api';

interface AppSetting {
  _id: string;
  feature_name: string;
  is_enabled: boolean;
}

export default function SettingsScreen() {
  const router = useRouter();
  const [settings, setSettings] = useState<AppSetting[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await api.get('/api/admin/settings');
      setSettings(response.data.settings);
    } catch (error) {
      console.error('Failed to fetch settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleSetting = async (featureName: string, currentValue: boolean) => {
    try {
      await api.put(`/api/admin/settings/${featureName}?is_enabled=${!currentValue}`);
      setSettings(prev =>
        prev.map(s =>
          s.feature_name === featureName ? { ...s, is_enabled: !currentValue } : s
        )
      );
      Alert.alert('Success', 'Setting updated successfully');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to update setting');
    }
  };

  const getSettingLabel = (featureName: string) => {
    const labels: { [key: string]: { title: string; description: string; icon: string } } = {
      'ads_enabled': {
        title: 'Ads System',
        description: 'Enable or disable ads across the platform',
        icon: 'cash-outline'
      },
      'monetization_enabled': {
        title: 'Monetization',
        description: 'Allow users to monetize their content',
        icon: 'trending-up-outline'
      },
      'gifts_enabled': {
        title: 'Gift System',
        description: 'Enable virtual gifts for creators',
        icon: 'gift-outline'
      },
      'reels_upload_enabled': {
        title: 'Video Upload',
        description: 'Allow users to upload new videos',
        icon: 'videocam-outline'
      },
    };
    return labels[featureName] || { title: featureName, description: '', icon: 'settings-outline' };
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>App Settings</Text>
        <View style={{ width: 28 }} />
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B6B" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Feature Controls</Text>
            <Text style={styles.sectionDescription}>
              Toggle features on/off to control platform functionality
            </Text>
          </View>

          {settings.map((setting) => {
            const label = getSettingLabel(setting.feature_name);
            return (
              <View key={setting._id} style={styles.settingCard}>
                <View style={styles.settingIcon}>
                  <Ionicons name={label.icon as any} size={24} color="#FF6B6B" />
                </View>
                <View style={styles.settingInfo}>
                  <Text style={styles.settingTitle}>{label.title}</Text>
                  <Text style={styles.settingDescription}>{label.description}</Text>
                </View>
                <Switch
                  value={setting.is_enabled}
                  onValueChange={() => toggleSetting(setting.feature_name, setting.is_enabled)}
                  trackColor={{ false: '#333', true: '#FF6B6B' }}
                  thumbColor={setting.is_enabled ? '#FFF' : '#999'}
                />
              </View>
            );
          })}

          <View style={styles.infoBox}>
            <Ionicons name="information-circle-outline" size={24} color="#FF6B6B" />
            <Text style={styles.infoText}>
              Changes take effect immediately for all users
            </Text>
          </View>
        </ScrollView>
      )}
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
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    color: '#999',
  },
  settingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  settingIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#2a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  settingInfo: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 14,
    color: '#999',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2a1a1a',
    borderWidth: 1,
    borderColor: '#FF6B6B',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: '#FFF',
    marginLeft: 12,
  },
});