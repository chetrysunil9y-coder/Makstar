#!/usr/bin/env python3
"""
Makstar Backend API Testing - Phase 5 Ads System
Testing the new ads system endpoints for comprehensive functionality verification.
"""

import requests
import json
import sys
from datetime import datetime

# Configuration
BASE_URL = "http://localhost:8001"
API_BASE = f"{BASE_URL}/api"

# Test credentials from test_credentials.md
OWNER_EMAIL = "owner@makstar.com"
OWNER_PASSWORD = "Owner@123"

class Colors:
    GREEN = '\033[92m'
    RED = '\033[91m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    ENDC = '\033[0m'
    BOLD = '\033[1m'

def print_test_header(test_name):
    print(f"\n{Colors.BLUE}{Colors.BOLD}{'='*60}{Colors.ENDC}")
    print(f"{Colors.BLUE}{Colors.BOLD}Testing: {test_name}{Colors.ENDC}")
    print(f"{Colors.BLUE}{Colors.BOLD}{'='*60}{Colors.ENDC}")

def print_success(message):
    print(f"{Colors.GREEN}✅ {message}{Colors.ENDC}")

def print_error(message):
    print(f"{Colors.RED}❌ {message}{Colors.ENDC}")

def print_warning(message):
    print(f"{Colors.YELLOW}⚠️  {message}{Colors.ENDC}")

def print_info(message):
    print(f"{Colors.BLUE}ℹ️  {message}{Colors.ENDC}")

def get_owner_jwt_token():
    """Get JWT token for owner authentication"""
    print_info("Getting owner JWT token...")
    
    login_data = {
        "email": OWNER_EMAIL,
        "password": OWNER_PASSWORD
    }
    
    try:
        response = requests.post(f"{API_BASE}/auth/owner-login", json=login_data)
        if response.status_code == 200:
            token = response.json().get("token")
            print_success(f"Owner JWT token obtained successfully")
            return token
        else:
            print_error(f"Failed to get owner token: {response.status_code} - {response.text}")
            return None
    except Exception as e:
        print_error(f"Error getting owner token: {str(e)}")
        return None

def test_ad_event_tracking():
    """Test POST /api/ads/track-event endpoint"""
    print_test_header("Ad Event Tracking API")
    
    # Test different ad events as specified in the review request
    test_events = [
        {
            "ad_type": "banner",
            "event_type": "impression",
            "screen": "home",
            "video_id": None,
            "firebase_uid": "test_user_123"
        },
        {
            "ad_type": "interstitial", 
            "event_type": "click",
            "screen": "explore",
            "video_id": None,
            "firebase_uid": "test_user_456"
        },
        {
            "ad_type": "reel_card",
            "event_type": "close", 
            "screen": "home",
            "video_id": None,
            "firebase_uid": "test_user_789"
        }
    ]
    
    success_count = 0
    
    for i, event_data in enumerate(test_events, 1):
        print_info(f"Testing event {i}: {event_data['ad_type']} {event_data['event_type']} on {event_data['screen']}")
        
        try:
            response = requests.post(f"{API_BASE}/ads/track-event", json=event_data)
            
            if response.status_code == 200:
                result = response.json()
                if result.get("message") == "Ad event tracked" and result.get("event_type") == event_data["event_type"]:
                    print_success(f"Event {i} tracked successfully: {result}")
                    success_count += 1
                else:
                    print_error(f"Event {i} unexpected response: {result}")
            else:
                print_error(f"Event {i} failed: {response.status_code} - {response.text}")
                
        except Exception as e:
            print_error(f"Event {i} error: {str(e)}")
    
    if success_count == len(test_events):
        print_success(f"All {len(test_events)} ad events tracked successfully!")
        return True
    else:
        print_error(f"Only {success_count}/{len(test_events)} events tracked successfully")
        return False

def test_ad_config():
    """Test GET /api/ads/config endpoint"""
    print_test_header("Ad Configuration API")
    
    try:
        response = requests.get(f"{API_BASE}/ads/config")
        
        if response.status_code == 200:
            config = response.json()
            print_success("Ad config retrieved successfully")
            print_info(f"Config data: {json.dumps(config, indent=2)}")
            
            # Verify required fields
            required_fields = [
                "ads_enabled", "banner_ad_unit_id", "interstitial_ad_unit_id", 
                "interstitial_frequency", "cpm_rate", "cpc_rate"
            ]
            
            missing_fields = []
            for field in required_fields:
                if field not in config:
                    missing_fields.append(field)
            
            if missing_fields:
                print_error(f"Missing required fields: {missing_fields}")
                return False
            else:
                print_success("All required config fields present")
                
                # Verify specific values
                if config.get("banner_ad_unit_id") == "ca-app-pub-6218532489300827/5839841614":
                    print_success("Banner ad unit ID correct")
                else:
                    print_warning(f"Banner ad unit ID: {config.get('banner_ad_unit_id')}")
                
                if config.get("interstitial_ad_unit_id") == "ca-app-pub-6218532489300827/4878113733":
                    print_success("Interstitial ad unit ID correct")
                else:
                    print_warning(f"Interstitial ad unit ID: {config.get('interstitial_ad_unit_id')}")
                
                if config.get("cpm_rate") == 100:
                    print_success("CPM rate correct (₹100 per 1000 impressions)")
                else:
                    print_warning(f"CPM rate: {config.get('cpm_rate')}")
                
                if config.get("cpc_rate") == 5:
                    print_success("CPC rate correct (₹5 per click)")
                else:
                    print_warning(f"CPC rate: {config.get('cpc_rate')}")
                
                return True
        else:
            print_error(f"Failed to get ad config: {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print_error(f"Error getting ad config: {str(e)}")
        return False

def test_admin_ad_analytics(jwt_token):
    """Test GET /api/admin/ads/analytics endpoint"""
    print_test_header("Admin Ad Analytics API")
    
    if not jwt_token:
        print_error("No JWT token available for admin authentication")
        return False
    
    headers = {"Authorization": f"Bearer {jwt_token}"}
    
    try:
        # Test with 30 days parameter as specified
        response = requests.get(f"{API_BASE}/admin/ads/analytics?days=30", headers=headers)
        
        if response.status_code == 200:
            analytics = response.json()
            print_success("Ad analytics retrieved successfully")
            print_info(f"Analytics data: {json.dumps(analytics, indent=2)}")
            
            # Verify required sections
            required_sections = ["summary", "revenue", "by_ad_type", "by_screen", "daily_data"]
            missing_sections = []
            
            for section in required_sections:
                if section not in analytics:
                    missing_sections.append(section)
            
            if missing_sections:
                print_error(f"Missing required sections: {missing_sections}")
                return False
            else:
                print_success("All required analytics sections present")
                
                # Verify summary fields
                summary = analytics.get("summary", {})
                summary_fields = ["total_impressions", "total_clicks", "ctr", "total_events"]
                for field in summary_fields:
                    if field in summary:
                        print_success(f"Summary {field}: {summary[field]}")
                    else:
                        print_warning(f"Missing summary field: {field}")
                
                # Verify revenue fields
                revenue = analytics.get("revenue", {})
                revenue_fields = ["total", "from_impressions", "from_clicks", "platform_share", "creator_share"]
                for field in revenue_fields:
                    if field in revenue:
                        print_success(f"Revenue {field}: ₹{revenue[field]}")
                    else:
                        print_warning(f"Missing revenue field: {field}")
                
                return True
        else:
            print_error(f"Failed to get ad analytics: {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print_error(f"Error getting ad analytics: {str(e)}")
        return False

def test_admin_ads_toggle(jwt_token):
    """Test POST /api/admin/ads/toggle endpoint"""
    print_test_header("Admin Ads Toggle API")
    
    if not jwt_token:
        print_error("No JWT token available for admin authentication")
        return False
    
    headers = {"Authorization": f"Bearer {jwt_token}"}
    
    try:
        # Test disabling ads
        print_info("Testing ads disable...")
        response = requests.post(f"{API_BASE}/admin/ads/toggle?enabled=false", headers=headers)
        
        if response.status_code == 200:
            result = response.json()
            print_success(f"Ads disabled: {result}")
            
            # Verify config shows disabled
            print_info("Verifying ads disabled in config...")
            config_response = requests.get(f"{API_BASE}/ads/config")
            if config_response.status_code == 200:
                config = config_response.json()
                if config.get("ads_enabled") == False:
                    print_success("Config correctly shows ads disabled")
                else:
                    print_error(f"Config shows ads_enabled: {config.get('ads_enabled')}")
            
            # Test enabling ads back
            print_info("Testing ads enable...")
            response = requests.post(f"{API_BASE}/admin/ads/toggle?enabled=true", headers=headers)
            
            if response.status_code == 200:
                result = response.json()
                print_success(f"Ads enabled: {result}")
                
                # Verify config shows enabled
                print_info("Verifying ads enabled in config...")
                config_response = requests.get(f"{API_BASE}/ads/config")
                if config_response.status_code == 200:
                    config = config_response.json()
                    if config.get("ads_enabled") == True:
                        print_success("Config correctly shows ads enabled")
                        return True
                    else:
                        print_error(f"Config shows ads_enabled: {config.get('ads_enabled')}")
                        return False
            else:
                print_error(f"Failed to enable ads: {response.status_code} - {response.text}")
                return False
        else:
            print_error(f"Failed to disable ads: {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print_error(f"Error testing ads toggle: {str(e)}")
        return False

def test_admin_top_performing_ads(jwt_token):
    """Test GET /api/admin/ads/top-performing endpoint"""
    print_test_header("Admin Top Performing Ads API")
    
    if not jwt_token:
        print_error("No JWT token available for admin authentication")
        return False
    
    headers = {"Authorization": f"Bearer {jwt_token}"}
    
    try:
        response = requests.get(f"{API_BASE}/admin/ads/top-performing", headers=headers)
        
        if response.status_code == 200:
            result = response.json()
            print_success("Top performing ads retrieved successfully")
            print_info(f"Top performing ads: {json.dumps(result, indent=2)}")
            
            # Verify structure
            if "top_videos" in result:
                top_videos = result["top_videos"]
                print_success(f"Found {len(top_videos)} top performing videos")
                
                # If there are videos, verify their structure
                if top_videos:
                    video = top_videos[0]
                    expected_fields = ["_id", "ad_impressions", "ad_clicks", "ctr"]
                    for field in expected_fields:
                        if field in video:
                            print_success(f"Video has {field}: {video[field]}")
                        else:
                            print_warning(f"Video missing field: {field}")
                else:
                    print_info("No videos with ad data found (expected for new system)")
                
                return True
            else:
                print_error("Response missing 'top_videos' field")
                return False
        else:
            print_error(f"Failed to get top performing ads: {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print_error(f"Error getting top performing ads: {str(e)}")
        return False

def main():
    """Main testing function"""
    print(f"{Colors.BOLD}{Colors.BLUE}")
    print("=" * 80)
    print("MAKSTAR BACKEND API TESTING - PHASE 5 ADS SYSTEM")
    print("=" * 80)
    print(f"{Colors.ENDC}")
    
    print_info(f"Testing backend at: {BASE_URL}")
    print_info(f"Timestamp: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    
    # Test results tracking
    test_results = {}
    
    # 1. Test ad event tracking (no auth required)
    test_results["ad_event_tracking"] = test_ad_event_tracking()
    
    # 2. Test ad config (no auth required)
    test_results["ad_config"] = test_ad_config()
    
    # 3. Get owner JWT token for admin endpoints
    jwt_token = get_owner_jwt_token()
    
    if jwt_token:
        # 4. Test admin ad analytics (requires auth)
        test_results["admin_ad_analytics"] = test_admin_ad_analytics(jwt_token)
        
        # 5. Test admin ads toggle (requires auth)
        test_results["admin_ads_toggle"] = test_admin_ads_toggle(jwt_token)
        
        # 6. Test admin top performing ads (requires auth)
        test_results["admin_top_performing_ads"] = test_admin_top_performing_ads(jwt_token)
    else:
        print_error("Cannot test admin endpoints without JWT token")
        test_results["admin_ad_analytics"] = False
        test_results["admin_ads_toggle"] = False
        test_results["admin_top_performing_ads"] = False
    
    # Summary
    print(f"\n{Colors.BOLD}{Colors.BLUE}")
    print("=" * 80)
    print("TESTING SUMMARY")
    print("=" * 80)
    print(f"{Colors.ENDC}")
    
    passed_tests = 0
    total_tests = len(test_results)
    
    for test_name, result in test_results.items():
        if result:
            print_success(f"{test_name}: PASSED")
            passed_tests += 1
        else:
            print_error(f"{test_name}: FAILED")
    
    print(f"\n{Colors.BOLD}")
    if passed_tests == total_tests:
        print(f"{Colors.GREEN}🎉 ALL TESTS PASSED! ({passed_tests}/{total_tests}){Colors.ENDC}")
        return True
    else:
        print(f"{Colors.RED}❌ SOME TESTS FAILED ({passed_tests}/{total_tests}){Colors.ENDC}")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)