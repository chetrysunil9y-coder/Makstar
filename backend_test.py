#!/usr/bin/env python3
"""
Makstar Wallet & Payment System API Testing
Tests wallet balance, transactions, withdrawals, and admin features
"""

import requests
import json
import sys
from datetime import datetime

# Configuration
BASE_URL = "http://localhost:8001"
HEADERS = {"Content-Type": "application/json"}

# Test credentials
OWNER_EMAIL = "owner@makstar.com"
OWNER_PASSWORD = "Owner@123"
TEST_FIREBASE_UID = "test_firebase_uid_123"

def print_test_result(test_name, success, details=""):
    """Print formatted test results"""
    status = "✅ PASS" if success else "❌ FAIL"
    print(f"{status} {test_name}")
    if details:
        print(f"    {details}")
    print()

def test_health_check():
    """Test basic health check"""
    try:
        response = requests.get(f"{BASE_URL}/api/health", timeout=10)
        success = response.status_code == 200
        details = f"Status: {response.status_code}, Response: {response.json()}"
        print_test_result("Health Check", success, details)
        return success
    except Exception as e:
        print_test_result("Health Check", False, f"Error: {str(e)}")
        return False

def get_owner_token():
    """Get JWT token for owner authentication"""
    try:
        login_data = {
            "email": OWNER_EMAIL,
            "password": OWNER_PASSWORD
        }
        response = requests.post(
            f"{BASE_URL}/api/auth/owner-login",
            json=login_data,
            headers=HEADERS,
            timeout=10
        )
        
        if response.status_code == 200:
            token = response.json().get("token")
            print_test_result("Owner Login", True, f"Token obtained: {token[:20]}...")
            return token
        else:
            print_test_result("Owner Login", False, f"Status: {response.status_code}, Response: {response.text}")
            return None
    except Exception as e:
        print_test_result("Owner Login", False, f"Error: {str(e)}")
        return None

def test_wallet_balance():
    """Test wallet balance retrieval"""
    try:
        response = requests.get(
            f"{BASE_URL}/api/wallet/balance",
            params={"firebase_uid": TEST_FIREBASE_UID},
            timeout=10
        )
        
        success = response.status_code == 200
        if success:
            data = response.json()
            balance = data.get("balance", 0)
            currency = data.get("currency", "INR")
            details = f"Balance: {balance} {currency}"
        else:
            details = f"Status: {response.status_code}, Response: {response.text}"
        
        print_test_result("Get Wallet Balance", success, details)
        return success, response.json() if success else None
    except Exception as e:
        print_test_result("Get Wallet Balance", False, f"Error: {str(e)}")
        return False, None

def test_transaction_history():
    """Test transaction history retrieval"""
    try:
        response = requests.get(
            f"{BASE_URL}/api/wallet/transactions",
            params={"firebase_uid": TEST_FIREBASE_UID},
            timeout=10
        )
        
        success = response.status_code == 200
        if success:
            data = response.json()
            transactions = data.get("transactions", [])
            details = f"Found {len(transactions)} transactions"
        else:
            details = f"Status: {response.status_code}, Response: {response.text}"
        
        print_test_result("Get Transaction History", success, details)
        return success, response.json() if success else None
    except Exception as e:
        print_test_result("Get Transaction History", False, f"Error: {str(e)}")
        return False, None

def test_withdrawal_request():
    """Test withdrawal request (should fail due to insufficient balance)"""
    try:
        withdrawal_data = {
            "amount": 1000,
            "bank_account": "1234567890",
            "ifsc_code": "SBIN0001234",
            "account_holder_name": "Test User"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/wallet/withdraw",
            json=withdrawal_data,
            params={"firebase_uid": TEST_FIREBASE_UID},
            headers=HEADERS,
            timeout=10
        )
        
        # This should fail due to insufficient balance or return with fraud score
        if response.status_code == 400:
            error_detail = response.json().get("detail", "")
            if "insufficient" in error_detail.lower() or "not found" in error_detail.lower():
                success = True
                details = f"Expected failure: {error_detail}"
            else:
                success = False
                details = f"Unexpected error: {error_detail}"
        elif response.status_code == 200:
            # If it succeeds, check fraud score
            data = response.json()
            fraud_score = data.get("fraud_score", 0)
            is_flagged = data.get("is_flagged", False)
            success = True
            details = f"Request created with fraud score: {fraud_score}, flagged: {is_flagged}"
        else:
            success = False
            details = f"Status: {response.status_code}, Response: {response.text}"
        
        print_test_result("Request Withdrawal", success, details)
        return success, response.json() if response.status_code in [200, 400] else None
    except Exception as e:
        print_test_result("Request Withdrawal", False, f"Error: {str(e)}")
        return False, None

def test_admin_withdrawals(token):
    """Test admin withdrawal list retrieval"""
    if not token:
        print_test_result("Get All Withdrawals (Admin)", False, "No admin token available")
        return False, None
    
    try:
        headers = {**HEADERS, "Authorization": f"Bearer {token}"}
        response = requests.get(
            f"{BASE_URL}/api/admin/withdrawals",
            headers=headers,
            timeout=10
        )
        
        success = response.status_code == 200
        if success:
            data = response.json()
            withdrawals = data.get("withdrawals", [])
            details = f"Found {len(withdrawals)} withdrawal requests"
        else:
            details = f"Status: {response.status_code}, Response: {response.text}"
        
        print_test_result("Get All Withdrawals (Admin)", success, details)
        return success, response.json() if success else None
    except Exception as e:
        print_test_result("Get All Withdrawals (Admin)", False, f"Error: {str(e)}")
        return False, None

def test_wallet_analytics(token):
    """Test admin wallet analytics"""
    if not token:
        print_test_result("Get Wallet Analytics (Admin)", False, "No admin token available")
        return False, None
    
    try:
        headers = {**HEADERS, "Authorization": f"Bearer {token}"}
        response = requests.get(
            f"{BASE_URL}/api/admin/wallet/analytics",
            headers=headers,
            timeout=10
        )
        
        success = response.status_code == 200
        if success:
            data = response.json()
            total_deposits = data.get("total_deposits", 0)
            total_withdrawals = data.get("total_withdrawals", 0)
            pending_count = data.get("pending_withdrawals", {}).get("count", 0)
            details = f"Deposits: ₹{total_deposits}, Withdrawals: ₹{total_withdrawals}, Pending: {pending_count}"
        else:
            details = f"Status: {response.status_code}, Response: {response.text}"
        
        print_test_result("Get Wallet Analytics (Admin)", success, details)
        return success, response.json() if success else None
    except Exception as e:
        print_test_result("Get Wallet Analytics (Admin)", False, f"Error: {str(e)}")
        return False, None

def main():
    """Run all wallet and payment system tests"""
    print("=" * 60)
    print("MAKSTAR WALLET & PAYMENT SYSTEM API TESTING")
    print("=" * 60)
    print(f"Testing against: {BASE_URL}")
    print(f"Test Firebase UID: {TEST_FIREBASE_UID}")
    print(f"Started at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print()
    
    # Track test results
    results = {}
    
    # 1. Health Check
    results["health"] = test_health_check()
    
    # 2. Owner Authentication
    token = get_owner_token()
    results["owner_auth"] = token is not None
    
    # 3. Wallet Balance
    results["wallet_balance"], balance_data = test_wallet_balance()
    
    # 4. Transaction History
    results["transaction_history"], history_data = test_transaction_history()
    
    # 5. Withdrawal Request
    results["withdrawal_request"], withdrawal_data = test_withdrawal_request()
    
    # 6. Admin Withdrawals
    results["admin_withdrawals"], admin_withdrawals_data = test_admin_withdrawals(token)
    
    # 7. Wallet Analytics
    results["wallet_analytics"], analytics_data = test_wallet_analytics(token)
    
    # Summary
    print("=" * 60)
    print("TEST SUMMARY")
    print("=" * 60)
    
    passed = sum(1 for result in results.values() if result)
    total = len(results)
    
    for test_name, result in results.items():
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{status} {test_name.replace('_', ' ').title()}")
    
    print()
    print(f"Overall: {passed}/{total} tests passed ({(passed/total)*100:.1f}%)")
    
    if passed == total:
        print("🎉 All wallet and payment system APIs are working correctly!")
    else:
        print("⚠️  Some tests failed. Check the details above.")
    
    print()
    print("=" * 60)
    
    return passed == total

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)