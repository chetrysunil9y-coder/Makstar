# Makstar Production Deployment Guide

## Prerequisites
- Node.js 18+
- EAS CLI: `npm install -g eas-cli`
- Expo account: https://expo.dev
- Google Play Developer account (for Android)
- Apple Developer account (for iOS)

## 1. Environment Setup

### Backend (.env)
```env
# MongoDB - Use a production MongoDB Atlas cluster
MONGO_URL=mongodb+srv://username:password@cluster.mongodb.net/makstar

# JWT - Use a strong secret (32+ chars)
JWT_SECRET=your-very-long-secure-random-string-here

# Razorpay - Production keys from https://dashboard.razorpay.com
RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=your_live_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret

# Minimum withdrawal amount
MIN_WITHDRAWAL_AMOUNT=500
```

### Frontend (.env)
```env
# Firebase
EXPO_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
EXPO_PUBLIC_FIREBASE_APP_ID=your_app_id
EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID=your_measurement_id

# Backend URL - Point to your production server
EXPO_PUBLIC_BACKEND_URL=https://api.yourdomain.com
```

## 2. Build & Submit

### Android (APK for testing)
```bash
cd frontend
eas build --platform android --profile preview
```

### Android (AAB for Play Store)
```bash
eas build --platform android --profile production
eas submit --platform android --profile production
```

### iOS
```bash
eas build --platform ios --profile production
eas submit --platform ios --profile production
```

## 3. Google AdMob Setup
- Banner Ad Unit ID: ca-app-pub-6218532489300827/5839841614
- Interstitial Ad Unit ID: ca-app-pub-6218532489300827/4878113733
- For native builds, install: `npx expo install react-native-google-mobile-ads`
- Add to app.json plugins:
```json
[
  "react-native-google-mobile-ads",
  {
    "androidAppId": "ca-app-pub-6218532489300827~XXXXXXXX",
    "iosAppId": "ca-app-pub-6218532489300827~YYYYYYYY"
  }
]
```

## 4. Feature Checklist
- [x] Phase 1: Core App & Admin
- [x] Phase 2: Monetization System
- [x] Phase 3: Wallet & Razorpay Payments
- [x] Phase 4: Virtual Gift System
- [x] Phase 5: Ads Integration (AdMob)
- [x] Database Indexes for Performance
- [x] Error Boundary for Crash Protection
- [x] EAS Build Configuration
- [x] Production Environment Template

## 5. Key Architecture
- Backend: FastAPI + MongoDB (hosted separately)
- Frontend: Expo React Native (builds via EAS)
- Auth: Firebase Client SDK
- Payments: Razorpay
- Ads: Google AdMob (simulated in dev, real in native builds)
- Revenue: 70% Creator / 30% Platform (ads), 50/50 (gifts)
