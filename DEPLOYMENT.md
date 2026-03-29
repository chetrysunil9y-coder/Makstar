# Makstar Production Deployment Guide

## Prerequisites
- Node.js 18+
- EAS CLI: `npm install -g eas-cli`
- Expo account: https://expo.dev (`eas login`)
- Google Play Developer account (for Android)
- Apple Developer account (for iOS)

---

## 1. Build Commands

### Test APK (Preview - Internal Distribution)
```bash
cd frontend
eas build --platform android --profile preview
```
This generates a `.apk` you can install directly on any Android device for testing.

### Production AAB (Play Store)
```bash
cd frontend
eas build --platform android --profile production
```
This generates an `.aab` (Android App Bundle) for Play Store submission.

### Submit to Play Store
```bash
eas submit --platform android --profile production
```
Requires `google-services.json` service account key in the frontend directory.

### iOS Build & Submit
```bash
eas build --platform ios --profile production
eas submit --platform ios --profile production
```

---

## 2. Environment Configuration

### Backend (.env) - Production
```env
# MongoDB - Use a production MongoDB Atlas cluster
MONGO_URL=mongodb+srv://username:password@cluster.mongodb.net/makstar

# JWT - Use a strong secret (32+ chars)
JWT_SECRET=your-very-long-secure-random-string-here-minimum-32-chars

# Razorpay - LIVE keys from https://dashboard.razorpay.com
RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=your_live_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret

MIN_WITHDRAWAL_AMOUNT=500
```

### Frontend (.env) - Production
```env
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

---

## 3. Google AdMob Setup

### Current Configuration
- **Android App ID**: `ca-app-pub-6218532489300827~6218532489`
- **Banner Ad Unit**: `ca-app-pub-6218532489300827/5839841614`
- **Interstitial Ad Unit**: `ca-app-pub-6218532489300827/4878113733`

### How It Works
- **Web preview**: Shows simulated ads (files: `*.web.tsx`)
- **Native builds**: Shows real Google AdMob ads (files: `*.tsx` with `react-native-google-mobile-ads`)
- Test ads are used in `__DEV__` mode automatically

### Update App ID (if needed)
1. Go to AdMob Console > Apps > App Settings
2. Copy the full App ID (format: `ca-app-pub-XXXX~YYYY`)
3. Update in `app.json` under `plugins > react-native-google-mobile-ads`

---

## 4. Architecture Summary

```
┌──────────────────┐      ┌───────────────────┐
│  Expo Frontend   │ ───> │  FastAPI Backend   │
│  (React Native)  │      │  (Python)          │
│                  │      │                    │
│  Firebase Auth   │      │  MongoDB           │
│  Firebase Storage│      │  Razorpay          │
│  Google AdMob    │      │  Ad Tracking       │
└──────────────────┘      └───────────────────┘
```

### Revenue Model
- **Ads**: ₹100 CPM + ₹5 CPC → 70% Creator / 30% Platform
- **Gifts**: 50/50 split (sender pays, creator receives half)

---

## 5. Feature Checklist
- [x] Phase 1: Core App & Admin (Auth, Videos, Profiles, Admin)
- [x] Phase 2: Monetization System (Eligibility, Revenue Tracking)
- [x] Phase 3: Wallet & Razorpay Payments (Deposit, Withdraw, Fraud)
- [x] Phase 4: Virtual Gift System (7 gifts, 50/50 split)
- [x] Phase 5: Ads Integration (AdMob Banner + Interstitial)
- [x] Production Config (Indexes, Error Boundary, EAS Build)

---

## 6. Post-Build Checklist
- [ ] Replace Razorpay test keys with live keys
- [ ] Use MongoDB Atlas for production database
- [ ] Generate strong JWT secret (32+ chars)
- [ ] Test real AdMob ads on device
- [ ] Verify Google AdMob App ID matches your console
- [ ] Submit to Play Store / App Store
- [ ] Set up webhook URLs for Razorpay
- [ ] Enable Firebase security rules for production
