import { Stack } from 'expo-router';

export default function GiftsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="store" />
      <Stack.Screen name="dashboard" />
      <Stack.Screen name="history" />
    </Stack>
  );
}