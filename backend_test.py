#!/usr/bin/env python3
"""
Makstar Backend API Test Suite
Tests all backend endpoints as specified in the review request
"""

import requests
import json
import sys
from datetime import datetime

# Backend URL - using localhost since external URL returns 404
BACKEND_URL = "http://localhost:8001"
API_BASE = f"{BACKEND_URL}/api"

# Test credentials
OWNER_EMAIL = "owner@makstar.com"
OWNER_PASSWORD = "Owner@123"
INVITE_CODE = "MAKSTAR2025"

# Test user data
TEST_USER = {
    "email": "testuser@example.com",
    "name": "Test User",
    "age": 25,
    "address": "Mumbai, India",
    "firebase_uid": "test_firebase_uid_123",
    "invite_code": INVITE_CODE
}

class Colors:
    GREEN = '\033[92m'
    RED = '\033[91m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    END = '\033[0m'

def print_test_header(test_name):
    print(f"\n{Colors.BLUE}{'='*60}{Colors.END}")
    print(f"{Colors.BLUE}Testing: {test_name}{Colors.END}")
    print(f"{Colors.BLUE}{'='*60}{Colors.END}")

def print_success(message):
    print(f"{Colors.GREEN}✅ {message}{Colors.END}")

def print_error(message):
    print(f"{Colors.RED}❌ {message}{Colors.END}")

def print_warning(message):
    print(f"{Colors.YELLOW}⚠️  {message}{Colors.END}")

def make_request(method, endpoint, data=None, headers=None, params=None):
    """Make HTTP request with error handling"""
    url = f"{API_BASE}{endpoint}"
    try:
        if method.upper() == 'GET':
            response = requests.get(url, headers=headers, params=params, timeout=10)
        elif method.upper() == 'POST':
            response = requests.post(url, json=data, headers=headers, params=params, timeout=10)
        elif method.upper() == 'PUT':
            response = requests.put(url, json=data, headers=headers, params=params, timeout=10)
        elif method.upper() == 'DELETE':
            response = requests.delete(url, headers=headers, params=params, timeout=10)
        
        print(f"Request: {method.upper()} {url}")
        if data:
            print(f"Body: {json.dumps(data, indent=2)}")
        if headers:
            print(f"Headers: {json.dumps(headers, indent=2)}")
        print(f"Status: {response.status_code}")
        
        try:
            response_data = response.json()
            print(f"Response: {json.dumps(response_data, indent=2)}")
        except:
            print(f"Response: {response.text}")
        
        return response
    except requests.exceptions.RequestException as e:
        print_error(f"Request failed: {str(e)}")
        return None

def test_health_check():
    """Test 1: Health Check"""
    print_test_header("Health Check")
    
    response = make_request('GET', '/health')
    if response and response.status_code == 200:
        data = response.json()
        if data.get('status') == 'healthy' and data.get('service') == 'Makstar API':
            print_success("Health check passed")
            return True
        else:
            print_error(f"Unexpected response format: {data}")
            return False
    else:
        print_error("Health check failed")
        return False

def test_owner_login():
    """Test 2: Owner Login"""
    print_test_header("Owner Login")
    
    login_data = {
        "email": OWNER_EMAIL,
        "password": OWNER_PASSWORD
    }
    
    response = make_request('POST', '/auth/owner-login', data=login_data)
    if response and response.status_code == 200:
        data = response.json()
        if 'token' in data and 'user' in data:
            print_success("Owner login successful")
            return data['token']
        else:
            print_error(f"Missing token or user in response: {data}")
            return None
    else:
        print_error("Owner login failed")
        return None

def test_user_registration():
    """Test 3: User Registration"""
    print_test_header("User Registration")
    
    response = make_request('POST', '/auth/register', data=TEST_USER)
    if response and response.status_code == 200:
        data = response.json()
        if 'message' in data and 'user' in data:
            print_success("User registration successful")
            return True
        else:
            print_error(f"Unexpected response format: {data}")
            return False
    elif response and response.status_code == 400:
        data = response.json()
        if 'User already exists' in data.get('detail', ''):
            print_warning("User already exists - this is expected if running tests multiple times")
            return True
        else:
            print_error(f"Registration failed: {data}")
            return False
    else:
        print_error("User registration failed")
        return False

def test_get_user_profile():
    """Test 4: Get User Profile"""
    print_test_header("Get User Profile")
    
    params = {"firebase_uid": TEST_USER["firebase_uid"]}
    response = make_request('GET', '/auth/me', params=params)
    
    if response and response.status_code == 200:
        data = response.json()
        if data.get('email') == TEST_USER['email']:
            print_success("User profile retrieved successfully")
            return True
        else:
            print_error(f"Profile data mismatch: {data}")
            return False
    else:
        print_error("Failed to get user profile")
        return False

def test_admin_analytics(token):
    """Test 5: Admin Analytics"""
    print_test_header("Admin Analytics")
    
    if not token:
        print_error("No token available for admin analytics test")
        return False
    
    headers = {"Authorization": f"Bearer {token}"}
    response = make_request('GET', '/admin/analytics', headers=headers)
    
    if response and response.status_code == 200:
        data = response.json()
        required_fields = ['total_users', 'total_videos', 'total_views', 'total_likes']
        if all(field in data for field in required_fields):
            print_success("Admin analytics retrieved successfully")
            return True
        else:
            print_error(f"Missing required fields in analytics: {data}")
            return False
    else:
        print_error("Failed to get admin analytics")
        return False

def test_admin_settings(token):
    """Test 6: Admin Settings"""
    print_test_header("Admin Settings")
    
    if not token:
        print_error("No token available for admin settings test")
        return False
    
    headers = {"Authorization": f"Bearer {token}"}
    response = make_request('GET', '/admin/settings', headers=headers)
    
    if response and response.status_code == 200:
        data = response.json()
        if 'settings' in data and isinstance(data['settings'], list):
            print_success("Admin settings retrieved successfully")
            return True
        else:
            print_error(f"Unexpected settings format: {data}")
            return False
    else:
        print_error("Failed to get admin settings")
        return False

def test_video_feed():
    """Test 7: Video Feed"""
    print_test_header("Video Feed")
    
    params = {"limit": 10}
    response = make_request('GET', '/videos/feed', params=params)
    
    if response and response.status_code == 200:
        data = response.json()
        if 'videos' in data and isinstance(data['videos'], list):
            print_success(f"Video feed retrieved successfully - {len(data['videos'])} videos found")
            return True
        else:
            print_error(f"Unexpected video feed format: {data}")
            return False
    else:
        print_error("Failed to get video feed")
        return False

def run_all_tests():
    """Run all test cases"""
    print(f"{Colors.BLUE}Starting Makstar Backend API Tests{Colors.END}")
    print(f"{Colors.BLUE}Backend URL: {BACKEND_URL}{Colors.END}")
    print(f"{Colors.BLUE}Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}{Colors.END}")
    
    results = {}
    
    # Test 1: Health Check
    results['health_check'] = test_health_check()
    
    # Test 2: Owner Login
    token = test_owner_login()
    results['owner_login'] = token is not None
    
    # Test 3: User Registration
    results['user_registration'] = test_user_registration()
    
    # Test 4: Get User Profile
    results['user_profile'] = test_get_user_profile()
    
    # Test 5: Admin Analytics (requires token)
    results['admin_analytics'] = test_admin_analytics(token)
    
    # Test 6: Admin Settings (requires token)
    results['admin_settings'] = test_admin_settings(token)
    
    # Test 7: Video Feed
    results['video_feed'] = test_video_feed()
    
    # Summary
    print(f"\n{Colors.BLUE}{'='*60}{Colors.END}")
    print(f"{Colors.BLUE}TEST SUMMARY{Colors.END}")
    print(f"{Colors.BLUE}{'='*60}{Colors.END}")
    
    passed = sum(results.values())
    total = len(results)
    
    for test_name, result in results.items():
        status = "PASS" if result else "FAIL"
        color = Colors.GREEN if result else Colors.RED
        print(f"{color}{test_name}: {status}{Colors.END}")
    
    print(f"\n{Colors.BLUE}Overall: {passed}/{total} tests passed{Colors.END}")
    
    if passed == total:
        print(f"{Colors.GREEN}🎉 All tests passed!{Colors.END}")
        return True
    else:
        print(f"{Colors.RED}❌ {total - passed} tests failed{Colors.END}")
        return False

if __name__ == "__main__":
    success = run_all_tests()
    sys.exit(0 if success else 1)