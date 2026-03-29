import { View, Text, StyleSheet, FlatList, Dimensions, ActivityIndicator, RefreshControl, TouchableOpacity } from 'react-native';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Video, ResizeMode } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import api from '../../utils/api';
import { useAuthStore } from '../../store/authStore';
import InterstitialAd from '../../components/ads/InterstitialAd';
import ReelAdCard from '../../components/ads/ReelAdCard';
import AD_CONFIG from '../../components/ads/AdConfig';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface VideoItem {
  _id: string;
  firebase_url: string;
  thumbnail: string;
  title: string;
  description: string;
  likes: string[];
  views_count: number;
  user: {
    name: string;
    profile_image?: string;
  };
  isAd?: boolean;
}

type FeedItem = VideoItem | { _id: string; isAd: true };

export default function HomeScreen() {
  const { user } = useAuthStore();
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const [interstitialVideoId, setInterstitialVideoId] = useState<string | undefined>();
  const videoRefs = useRef<{ [key: string]: Video }>({});
  const viewCountRef = useRef(0);

  const insertAdsIntoFeed = (videoList: VideoItem[]): FeedItem[] => {
    const result: FeedItem[] = [];
    const freq = AD_CONFIG.interstitialFrequency;
    
    videoList.forEach((video, index) => {
      result.push(video);
      // Insert ad card every N videos
      if ((index + 1) % freq === 0 && index < videoList.length - 1) {
        result.push({ _id: `ad_${index}`, isAd: true });
      }
    });
    return result;
  };

  const fetchVideos = async () => {
    try {
      const response = await api.get('/api/videos/feed?limit=20');
      const videoList = response.data.videos;
      setVideos(videoList);
      setFeedItems(insertAdsIntoFeed(videoList));
    } catch (error) {
      console.error('Failed to fetch videos:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchVideos();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchVideos();
  };

  const handleLike = async (videoId: string) => {
    if (!user) return;

    try {
      const video = videos.find(v => v._id === videoId);
      const isLiked = video?.likes.includes(user._id);

      if (isLiked) {
        await api.delete(`/api/videos/${videoId}/like?firebase_uid=${user.firebaseUid}`);
      } else {
        await api.post(`/api/videos/${videoId}/like?firebase_uid=${user.firebaseUid}`);
      }

      // Update local state
      setVideos(prevVideos =>
        prevVideos.map(v => {
          if (v._id === videoId) {
            const newLikes = isLiked
              ? v.likes.filter(id => id !== user._id)
              : [...v.likes, user._id];
            return { ...v, likes: newLikes };
          }
          return v;
        })
      );
    } catch (error) {
      console.error('Failed to like video:', error);
    }
  };

  const recordView = async (videoId: string) => {
    try {
      await api.post(`/api/videos/${videoId}/view`);
    } catch (error) {
      console.error('Failed to record view:', error);
    }
  };

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems.length > 0) {
      const index = viewableItems[0].index;
      setCurrentIndex(index);
      
      const item = feedItems[index];
      // Record view for real videos (not ads)
      if (item && !('isAd' in item && item.isAd)) {
        const videoItem = item as VideoItem;
        recordView(videoItem._id);
        
        // Track video views for interstitial trigger
        viewCountRef.current += 1;
        if (viewCountRef.current > 0 && viewCountRef.current % (AD_CONFIG.interstitialFrequency * 2) === 0) {
          setInterstitialVideoId(videoItem._id);
          setShowInterstitial(true);
        }
      }
    }
  }).current;

  const renderFeedItem = ({ item, index }: { item: FeedItem; index: number }) => {
    // Render Ad Card
    if ('isAd' in item && item.isAd) {
      return <ReelAdCard />;
    }

    const videoItem = item as VideoItem;
    const isLiked = user ? videoItem.likes.includes(user._id) : false;

    return (
      <View style={styles.videoContainer}>
        {/* Mock Video Player - For MVP, showing thumbnail */}
        <View style={styles.videoPlaceholder}>
          <Text style={styles.videoPlaceholderText}>{'\uD83C\uDFA5'}</Text>
          <Text style={styles.videoTitle}>{videoItem.title}</Text>
          <Text style={styles.videoDescription}>{videoItem.description}</Text>
        </View>

        {/* Video Info Overlay */}
        <View style={styles.overlay}>
          <View style={styles.userInfo}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {videoItem.user?.name?.charAt(0).toUpperCase() || 'U'}
              </Text>
            </View>
            <Text style={styles.username}>{videoItem.user?.name || 'Unknown'}</Text>
          </View>

          {/* Action Buttons */}
          <View style={styles.actions}>
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={() => handleLike(videoItem._id)}
            >
              <Ionicons 
                name={isLiked ? "heart" : "heart-outline"} 
                size={32} 
                color={isLiked ? "#FF6B6B" : "#FFF"} 
              />
              <Text style={styles.actionText}>{videoItem.likes.length}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton}>
              <Ionicons name="chatbubble-outline" size={32} color="#FFF" />
              <Text style={styles.actionText}>0</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton}>
              <Ionicons name="share-outline" size={32} color="#FFF" />
              <Text style={styles.actionText}>Share</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF6B6B" />
      </View>
    );
  }

  if (videos.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyIcon}>🎥</Text>
        <Text style={styles.emptyText}>No videos yet</Text>
        <Text style={styles.emptySubtext}>Be the first to upload!</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={feedItems}
        renderItem={renderFeedItem}
        keyExtractor={(item) => item._id}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={SCREEN_HEIGHT}
        snapToAlignment="start"
        decelerationRate="fast"
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{
          itemVisiblePercentThreshold: 50,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#FF6B6B"
          />
        }
      />

      {/* Interstitial Ad Modal */}
      <InterstitialAd
        visible={showInterstitial}
        onClose={() => setShowInterstitial(false)}
        screen="home"
        videoId={interstitialVideoId}
      />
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
  emptyContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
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
  },
  videoContainer: {
    height: SCREEN_HEIGHT,
    width: '100%',
    backgroundColor: '#000',
  },
  videoPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
  },
  videoPlaceholderText: {
    fontSize: 80,
    marginBottom: 16,
  },
  videoTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 8,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  videoDescription: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  overlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    padding: 16,
    paddingBottom: 80,
  },
  userInfo: {
    flex: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FF6B6B',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
  },
  username: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 4,
  },
  actions: {
    alignItems: 'center',
    gap: 16,
  },
  actionButton: {
    alignItems: 'center',
  },
  actionText: {
    color: '#FFF',
    fontSize: 12,
    marginTop: 4,
  },
});