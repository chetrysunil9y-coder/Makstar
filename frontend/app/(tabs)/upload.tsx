import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, Image, ScrollView } from 'react-native';
import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { storage } from '../../config/firebase';
import api from '../../utils/api';
import { useAuthStore } from '../../store/authStore';
import { useRouter } from 'expo-router';

export default function UploadScreen() {
  const { user } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedVideo, setSelectedVideo] = useState<any>(null);

  const pickVideo = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please allow access to your media library');
        return;
      }

      const result = await ImagePicker.launchImagePickerAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: true,
        quality: 0.8,
        videoMaxDuration: 60, // 60 seconds max
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedVideo(result.assets[0]);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const uploadVideo = async () => {
    if (!selectedVideo || !user) return;

    try {
      setLoading(true);

      // For MVP: Show upload simulation
      Alert.alert(
        'Upload Feature',
        'Video upload to Firebase Storage will be integrated soon. For now, this is a demonstration.',
        [
          {
            text: 'OK',
            onPress: () => {
              setSelectedVideo(null);
              router.push('/(tabs)/home');
            }
          }
        ]
      );

      // Future implementation:
      // 1. Upload video to Firebase Storage
      // 2. Get download URL
      // 3. Create video entry in MongoDB via API
      // 4. Generate thumbnail
      // 5. Navigate to home

    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>🔒</Text>
          <Text style={styles.emptyText}>Login Required</Text>
          <Text style={styles.emptySubtext}>Please login to upload videos</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Upload Video</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {selectedVideo ? (
          <View style={styles.previewContainer}>
            <View style={styles.videoPreview}>
              <Text style={styles.videoIcon}>🎥</Text>
              <Text style={styles.videoName}>Video Selected</Text>
              <Text style={styles.videoSize}>
                {selectedVideo.duration ? `${Math.round(selectedVideo.duration)}s` : ''}
              </Text>
            </View>

            <View style={styles.buttonGroup}>
              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={uploadVideo}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <>
                    <Ionicons name="cloud-upload-outline" size={24} color="#FFF" />
                    <Text style={styles.buttonText}>Upload Video</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => setSelectedVideo(null)}
                disabled={loading}
              >
                <Text style={styles.secondaryButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>

            {loading && uploadProgress > 0 && (
              <View style={styles.progressContainer}>
                <View style={[styles.progressBar, { width: `${uploadProgress}%` }]} />
                <Text style={styles.progressText}>{Math.round(uploadProgress)}%</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.uploadIcon}>📹</Text>
            <Text style={styles.title}>Create Amazing Content</Text>
            <Text style={styles.subtitle}>Upload your videos and share with the world</Text>

            <View style={styles.buttonGroup}>
              <TouchableOpacity style={styles.button} onPress={pickVideo}>
                <Ionicons name="videocam-outline" size={24} color="#FFF" />
                <Text style={styles.buttonText}>Choose Video</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.secondaryButton}>
                <Ionicons name="camera-outline" size={24} color="#FFF" />
                <Text style={styles.secondaryButtonText}>Record Video</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.infoBox}>
              <Text style={styles.infoTitle}>💡 Tips:</Text>
              <Text style={styles.infoText}>• Max video length: 60 seconds</Text>
              <Text style={styles.infoText}>• Use good lighting</Text>
              <Text style={styles.infoText}>• Add engaging captions</Text>
              <Text style={styles.infoText}>• Follow community guidelines</Text>
            </View>
          </View>
        )}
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
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFF',
  },
  content: {
    flexGrow: 1,
    padding: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  uploadIcon: {
    fontSize: 80,
    marginBottom: 24,
  },
  emptyIcon: {
    fontSize: 80,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#999',
    marginBottom: 32,
    textAlign: 'center',
  },
  buttonGroup: {
    width: '100%',
    gap: 12,
    marginTop: 24,
  },
  button: {
    backgroundColor: '#FF6B6B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#333',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  secondaryButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  infoBox: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 16,
    marginTop: 32,
    width: '100%',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: '#999',
    marginBottom: 6,
  },
  previewContainer: {
    flex: 1,
  },
  videoPreview: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    padding: 48,
    alignItems: 'center',
    marginBottom: 24,
  },
  videoIcon: {
    fontSize: 80,
    marginBottom: 16,
  },
  videoName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 8,
  },
  videoSize: {
    fontSize: 14,
    color: '#999',
  },
  progressContainer: {
    marginTop: 16,
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    height: 32,
    overflow: 'hidden',
    position: 'relative',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#FF6B6B',
  },
  progressText: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    textAlign: 'center',
    lineHeight: 32,
    color: '#FFF',
    fontWeight: 'bold',
  },
});