import { Stack } from 'expo-router';
import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../config/firebase';
import { useAuthStore } from '../store/authStore';
import api, { setAuthToken } from '../utils/api';
import ErrorBoundary from '../components/ErrorBoundary';

export default function RootLayout() {
  const { setUser, setToken, setLoading } = useAuthStore();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setLoading(true);
      
      if (firebaseUser) {
        try {
          // Get Firebase ID token
          const token = await firebaseUser.getIdToken();
          setAuthToken(token);
          setToken(token);

          // Fetch user from backend
          const response = await api.get(`/api/auth/me?firebase_uid=${firebaseUser.uid}`);
          setUser(response.data);
        } catch (error: any) {
          console.log('User not registered in backend:', error.response?.data);
          setUser(null);
        }
      } else {
        setUser(null);
        setToken(null);
        setAuthToken(null);
      }
      
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <ErrorBoundary>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="auth/register" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="admin" />
      </Stack>
    </ErrorBoundary>
  );
}