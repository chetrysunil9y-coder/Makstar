# Makstar - Product Requirements Document

## Overview
Makstar is a full-featured short video (reels) mobile platform with built-in monetization, gift system, and admin control.

## Tech Stack
- **Frontend**: Expo React Native (TypeScript)
- **Backend**: FastAPI (Python)
- **Database**: MongoDB
- **Auth**: Firebase Client SDK
- **Payments**: Razorpay
- **Ads**: Google AdMob (simulated in dev, real in native builds)

## Completed Phases

### Phase 1: Core App & Admin ✅
- User registration/login with Firebase Auth
- Owner admin login
- Video feed (reels), likes, views
- User profiles with follow/unfollow
- Admin dashboard with analytics, user management
- App settings (feature toggles)
- Invite code system

### Phase 2: Monetization System ✅
- Monetization eligibility criteria
- Request/approve/reject monetization
- Ad impression & click tracking per video
- Revenue calculation (CPM ₹100, CPC ₹5)
- 70% creator / 30% platform split
- Admin monetization dashboard

### Phase 3: Wallet & Payments ✅
- Wallet balance management
- Razorpay deposit integration
- Withdrawal request system
- Fraud detection (velocity, amount, pattern checks)
- Admin withdrawal management
- Transaction history

### Phase 4: Virtual Gift System ✅
- 7 default gifts (₹10 - ₹1000)
- Gift sending between users
- 50/50 revenue split (sender/receiver)
- Creator gift dashboard
- Admin gift analytics

### Phase 5: Ads Integration ✅
- Banner ads on Explore & Profile screens
- Interstitial ads (full-screen modal) triggered every 8 video views
- Reel Ad Cards inserted every 4 videos in feed
- Ad event tracking (impressions, clicks, closes)
- Admin Ad Analytics dashboard with toggle, period filtering, revenue breakdown
- Google AdMob configuration in app.json for native builds
- Test ads used during development

### Production Deployment Prep ✅
- MongoDB indexes on all frequently queried collections
- EAS Build configuration (eas.json) for dev/preview/production
- Error Boundary for crash protection
- Enhanced health check with system diagnostics
- Production deployment guide (DEPLOYMENT.md)
- Android ad permissions & iOS tracking description

## Key Credentials
- Owner: owner@makstar.com / Owner@123
- Invite Code: MAKSTAR2025

## Ad Configuration
- Banner: ca-app-pub-6218532489300827/5839841614
- Interstitial: ca-app-pub-6218532489300827/4878113733
