from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime
from pymongo import MongoClient
from bson import ObjectId
import os
from dotenv import load_dotenv
import bcrypt
import jwt
import secrets

load_dotenv()

app = FastAPI(title="Makstar API")

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB Connection
MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
client = MongoClient(MONGO_URL)
db = client.makstar

# Collections
users_collection = db.users
videos_collection = db.videos
comments_collection = db.comments
invite_codes_collection = db.invite_codes
gifts_collection = db.gifts
gift_transactions_collection = db.gift_transactions
wallet_transactions_collection = db.wallet_transactions
app_settings_collection = db.app_settings
analytics_collection = db.analytics
monetization_requests_collection = db.monetization_requests
earnings_history_collection = db.earnings_history
withdrawal_requests_collection = db.withdrawal_requests
ad_events_collection = db.ad_events

# JWT Secret
JWT_SECRET = os.getenv("JWT_SECRET", "makstar-secret-key-2025")

# Razorpay Configuration
RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "")
MIN_WITHDRAWAL_AMOUNT = int(os.getenv("MIN_WITHDRAWAL_AMOUNT", "500"))

# Initialize Razorpay client
import razorpay
razorpay_client = None
if RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET:
    razorpay_client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET))

# Helper Functions
def serialize_doc(doc):
    if doc and "_id" in doc:
        doc["_id"] = str(doc["_id"])
    return doc

def get_current_user(authorization: Optional[str] = Header(None)):
    """Mock authentication - accepts Firebase token but doesn't verify"""
    if not authorization:
        raise HTTPException(status_code=401, detail="Authorization header required")
    
    token = authorization.replace("Bearer ", "")
    
    # For MVP: Just decode without verification (Firebase Admin will be added later)
    # In production, this would verify Firebase token
    try:
        # Try to decode JWT token (for owner/team login)
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        return payload
    except:
        # For Firebase tokens, we'll just accept them for now
        # Return a mock user based on token
        return {"uid": token, "email": "firebase_user@makstar.com"}

# Pydantic Models
class UserRegister(BaseModel):
    email: EmailStr
    name: str
    age: int
    address: str
    firebase_uid: str
    invite_code: str
    profile_image: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class VideoUpload(BaseModel):
    firebase_url: str
    thumbnail: str
    title: str
    description: Optional[str] = None

class CommentCreate(BaseModel):
    text: str

class FollowUser(BaseModel):
    user_id: str

# Initialize Owner Account and App Settings
@app.on_event("startup")
async def startup_event():
    # ==================== DATABASE INDEXES (Production Performance) ====================
    # Users collection indexes
    users_collection.create_index("email", unique=True, sparse=True)
    users_collection.create_index("firebase_uid", unique=True, sparse=True)
    users_collection.create_index("role")
    users_collection.create_index("is_monetized")
    users_collection.create_index("is_banned")
    users_collection.create_index("created_at")
    
    # Videos collection indexes
    videos_collection.create_index("user_id")
    videos_collection.create_index("created_at")
    videos_collection.create_index([("views_count", -1)])
    videos_collection.create_index([("ad_revenue", -1)])
    videos_collection.create_index([("ad_impressions", -1)])
    
    # Wallet transactions indexes
    wallet_transactions_collection.create_index("user_id")
    wallet_transactions_collection.create_index("type")
    wallet_transactions_collection.create_index("status")
    wallet_transactions_collection.create_index("created_at")
    
    # Gift transactions indexes
    gift_transactions_collection.create_index("from_user_id")
    gift_transactions_collection.create_index("to_user_id")
    gift_transactions_collection.create_index("created_at")
    
    # Monetization requests indexes
    monetization_requests_collection.create_index("user_id")
    monetization_requests_collection.create_index("status")
    
    # Withdrawal requests indexes
    withdrawal_requests_collection.create_index("user_id")
    withdrawal_requests_collection.create_index("status")
    withdrawal_requests_collection.create_index("is_flagged")
    
    # Ad events indexes
    ad_events_collection.create_index("event_type")
    ad_events_collection.create_index("ad_type")
    ad_events_collection.create_index("screen")
    ad_events_collection.create_index("created_at")
    ad_events_collection.create_index([("created_at", -1), ("event_type", 1)])
    
    print("✅ Database indexes created")

    # Create owner account if doesn't exist
    owner = users_collection.find_one({"role": "owner"})
    if not owner:
        hashed_password = bcrypt.hashpw("Owner@123".encode(), bcrypt.gensalt())
        owner_data = {
            "email": "owner@makstar.com",
            "password": hashed_password,
            "name": "Makstar Owner",
            "age": 30,
            "address": "Makstar HQ",
            "profile_image": None,
            "role": "owner",
            "followers": [],
            "following": [],
            "video_count": 0,
            "total_likes": 0,
            "total_views": 0,
            "is_monetized": False,
            "wallet_balance": 0,
            "is_banned": False,
            "invite_code_used": None,
            "firebase_uid": None,
            "created_at": datetime.utcnow()
        }
        users_collection.insert_one(owner_data)
        print("✅ Owner account created: owner@makstar.com / Owner@123")
    
    # Create initial invite code
    invite_code = invite_codes_collection.find_one({"is_used": False})
    if not invite_code:
        invite_data = {
            "code": "MAKSTAR2025",
            "created_by": "owner",
            "used_by": None,
            "is_used": False,
            "created_at": datetime.utcnow()
        }
        invite_codes_collection.insert_one(invite_data)
        print("✅ Initial invite code created: MAKSTAR2025")
    
    # Initialize app settings
    settings = ["ads_enabled", "monetization_enabled", "gifts_enabled", "reels_upload_enabled"]
    for setting in settings:
        if not app_settings_collection.find_one({"feature_name": setting}):
            app_settings_collection.insert_one({
                "feature_name": setting,
                "is_enabled": True
            })
    print("✅ App settings initialized")

# Health Check
@app.get("/api/health")
async def health_check():
    """Enhanced health check with system diagnostics"""
    try:
        # Test MongoDB connection
        db_status = "connected"
        try:
            client.admin.command('ping')
        except Exception:
            db_status = "disconnected"
        
        return {
            "status": "healthy",
            "service": "Makstar API",
            "version": "1.0.0",
            "database": db_status,
            "collections": {
                "users": users_collection.count_documents({}),
                "videos": videos_collection.count_documents({}),
                "gifts": gifts_collection.count_documents({}),
                "ad_events": ad_events_collection.count_documents({}),
            },
            "features": {
                "razorpay": bool(RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET and RAZORPAY_KEY_ID != "rzp_test_placeholder"),
                "admob_configured": True,
            }
        }
    except Exception as e:
        return {"status": "degraded", "service": "Makstar API", "error": str(e)}

# ==================== AUTHENTICATION ENDPOINTS ====================

@app.post("/api/auth/register")
async def register_user(user_data: UserRegister):
    # Check if invite code is valid
    invite = invite_codes_collection.find_one({"code": user_data.invite_code, "is_used": False})
    if not invite:
        raise HTTPException(status_code=400, detail="Invalid or used invite code")
    
    # Check if user already exists
    existing_user = users_collection.find_one({"$or": [
        {"email": user_data.email},
        {"firebase_uid": user_data.firebase_uid}
    ]})
    if existing_user:
        raise HTTPException(status_code=400, detail="User already exists")
    
    # Create new user
    new_user = {
        "email": user_data.email,
        "name": user_data.name,
        "age": user_data.age,
        "address": user_data.address,
        "profile_image": user_data.profile_image,
        "firebase_uid": user_data.firebase_uid,
        "role": "user",
        "followers": [],
        "following": [],
        "video_count": 0,
        "total_likes": 0,
        "total_views": 0,
        "is_monetized": False,
        "wallet_balance": 0,
        "is_banned": False,
        "invite_code_used": user_data.invite_code,
        "created_at": datetime.utcnow()
    }
    
    result = users_collection.insert_one(new_user)
    
    # Mark invite code as used
    invite_codes_collection.update_one(
        {"code": user_data.invite_code},
        {"$set": {"is_used": True, "used_by": str(result.inserted_id)}}
    )
    
    new_user["_id"] = str(result.inserted_id)
    return {"message": "User registered successfully", "user": serialize_doc(new_user)}

@app.post("/api/auth/owner-login")
async def owner_login(credentials: UserLogin):
    user = users_collection.find_one({"email": credentials.email, "role": {"$in": ["owner", "admin", "moderator", "analyst"]}})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not bcrypt.checkpw(credentials.password.encode(), user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Create JWT token
    token = jwt.encode({
        "user_id": str(user["_id"]),
        "email": user["email"],
        "role": user["role"]
    }, JWT_SECRET, algorithm="HS256")
    
    return {
        "token": token,
        "user": serialize_doc({k: v for k, v in user.items() if k != "password"})
    }

@app.get("/api/auth/me")
async def get_current_user_info(firebase_uid: str):
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return serialize_doc({k: v for k, v in user.items() if k != "password"})

# ==================== USER ENDPOINTS ====================

@app.get("/api/users/{user_id}")
async def get_user_profile(user_id: str):
    try:
        user = users_collection.find_one({"_id": ObjectId(user_id)})
    except:
        user = users_collection.find_one({"firebase_uid": user_id})
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return serialize_doc({k: v for k, v in user.items() if k != "password"})

@app.put("/api/users/profile")
async def update_profile(
    name: Optional[str] = None,
    age: Optional[int] = None,
    address: Optional[str] = None,
    profile_image: Optional[str] = None,
    firebase_uid: str = None
):
    if not firebase_uid:
        raise HTTPException(status_code=400, detail="Firebase UID required")
    
    update_data = {}
    if name: update_data["name"] = name
    if age: update_data["age"] = age
    if address: update_data["address"] = address
    if profile_image: update_data["profile_image"] = profile_image
    
    result = users_collection.update_one(
        {"firebase_uid": firebase_uid},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": "Profile updated successfully"}

@app.post("/api/users/follow/{target_user_id}")
async def follow_user(target_user_id: str, firebase_uid: str):
    # Get current user
    current_user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not current_user:
        raise HTTPException(status_code=404, detail="Current user not found")
    
    # Get target user
    try:
        target_user = users_collection.find_one({"_id": ObjectId(target_user_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid user ID")
    
    if not target_user:
        raise HTTPException(status_code=404, detail="Target user not found")
    
    current_user_id = str(current_user["_id"])
    
    # Check if already following
    if target_user_id in current_user.get("following", []):
        raise HTTPException(status_code=400, detail="Already following this user")
    
    # Add to following list
    users_collection.update_one(
        {"_id": current_user["_id"]},
        {"$addToSet": {"following": target_user_id}}
    )
    
    # Add to followers list
    users_collection.update_one(
        {"_id": ObjectId(target_user_id)},
        {"$addToSet": {"followers": current_user_id}}
    )
    
    return {"message": "Successfully followed user"}

@app.delete("/api/users/unfollow/{target_user_id}")
async def unfollow_user(target_user_id: str, firebase_uid: str):
    # Get current user
    current_user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not current_user:
        raise HTTPException(status_code=404, detail="Current user not found")
    
    current_user_id = str(current_user["_id"])
    
    # Remove from following list
    users_collection.update_one(
        {"_id": current_user["_id"]},
        {"$pull": {"following": target_user_id}}
    )
    
    # Remove from followers list
    try:
        users_collection.update_one(
            {"_id": ObjectId(target_user_id)},
            {"$pull": {"followers": current_user_id}}
        )
    except:
        pass
    
    return {"message": "Successfully unfollowed user"}

# ==================== VIDEO ENDPOINTS ====================

@app.post("/api/videos/upload")
async def upload_video(video_data: VideoUpload, firebase_uid: str):
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user.get("is_banned"):
        raise HTTPException(status_code=403, detail="User is banned")
    
    # Check if reels upload is enabled
    setting = app_settings_collection.find_one({"feature_name": "reels_upload_enabled"})
    if setting and not setting.get("is_enabled"):
        raise HTTPException(status_code=403, detail="Video upload is currently disabled")
    
    new_video = {
        "user_id": str(user["_id"]),
        "firebase_url": video_data.firebase_url,
        "thumbnail": video_data.thumbnail,
        "title": video_data.title,
        "description": video_data.description,
        "likes": [],
        "views_count": 0,
        "has_ads": False,
        "ad_revenue": 0,
        "created_at": datetime.utcnow()
    }
    
    result = videos_collection.insert_one(new_video)
    
    # Update user video count
    users_collection.update_one(
        {"_id": user["_id"]},
        {"$inc": {"video_count": 1}}
    )
    
    new_video["_id"] = str(result.inserted_id)
    return {"message": "Video uploaded successfully", "video": serialize_doc(new_video)}

@app.get("/api/videos/feed")
async def get_video_feed(skip: int = 0, limit: int = 10):
    videos = list(videos_collection.find().sort("created_at", -1).skip(skip).limit(limit))
    
    # Populate user data for each video
    for video in videos:
        user = users_collection.find_one({"_id": ObjectId(video["user_id"])})
        video["user"] = {
            "name": user.get("name"),
            "profile_image": user.get("profile_image")
        } if user else None
        serialize_doc(video)
    
    return {"videos": videos, "total": videos_collection.count_documents({})}

@app.get("/api/videos/{video_id}")
async def get_video(video_id: str):
    try:
        video = videos_collection.find_one({"_id": ObjectId(video_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid video ID")
    
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")
    
    # Get user data
    user = users_collection.find_one({"_id": ObjectId(video["user_id"])})
    video["user"] = serialize_doc({k: v for k, v in user.items() if k != "password"}) if user else None
    
    return serialize_doc(video)

@app.post("/api/videos/{video_id}/like")
async def like_video(video_id: str, firebase_uid: str):
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user_id = str(user["_id"])
    
    try:
        video = videos_collection.find_one({"_id": ObjectId(video_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid video ID")
    
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")
    
    # Check if already liked
    if user_id in video.get("likes", []):
        raise HTTPException(status_code=400, detail="Already liked")
    
    # Add like
    videos_collection.update_one(
        {"_id": ObjectId(video_id)},
        {"$addToSet": {"likes": user_id}}
    )
    
    # Update video owner's total likes
    users_collection.update_one(
        {"_id": ObjectId(video["user_id"])},
        {"$inc": {"total_likes": 1}}
    )
    
    return {"message": "Video liked successfully"}

@app.delete("/api/videos/{video_id}/like")
async def unlike_video(video_id: str, firebase_uid: str):
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user_id = str(user["_id"])
    
    try:
        # Remove like
        videos_collection.update_one(
            {"_id": ObjectId(video_id)},
            {"$pull": {"likes": user_id}}
        )
        
        # Get video to update owner's stats
        video = videos_collection.find_one({"_id": ObjectId(video_id)})
        if video:
            users_collection.update_one(
                {"_id": ObjectId(video["user_id"])},
                {"$inc": {"total_likes": -1}}
            )
    except:
        pass
    
    return {"message": "Video unliked successfully"}

@app.post("/api/videos/{video_id}/view")
async def record_view(video_id: str):
    try:
        result = videos_collection.update_one(
            {"_id": ObjectId(video_id)},
            {"$inc": {"views_count": 1}}
        )
        
        if result.matched_count > 0:
            video = videos_collection.find_one({"_id": ObjectId(video_id)})
            users_collection.update_one(
                {"_id": ObjectId(video["user_id"])},
                {"$inc": {"total_views": 1}}
            )
    except:
        pass
    
    return {"message": "View recorded"}

@app.get("/api/users/{user_id}/videos")
async def get_user_videos(user_id: str):
    try:
        videos = list(videos_collection.find({"user_id": user_id}).sort("created_at", -1))
    except:
        videos = []
    
    for video in videos:
        serialize_doc(video)
    
    return {"videos": videos}

# ==================== COMMENT ENDPOINTS ====================

@app.post("/api/videos/{video_id}/comments")
async def create_comment(video_id: str, comment_data: CommentCreate, firebase_uid: str):
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    new_comment = {
        "video_id": video_id,
        "user_id": str(user["_id"]),
        "text": comment_data.text,
        "created_at": datetime.utcnow()
    }
    
    result = comments_collection.insert_one(new_comment)
    new_comment["_id"] = str(result.inserted_id)
    new_comment["user"] = {
        "name": user.get("name"),
        "profile_image": user.get("profile_image")
    }
    
    return serialize_doc(new_comment)

@app.get("/api/videos/{video_id}/comments")
async def get_comments(video_id: str):
    comments = list(comments_collection.find({"video_id": video_id}).sort("created_at", -1))
    
    for comment in comments:
        user = users_collection.find_one({"_id": ObjectId(comment["user_id"])})
        comment["user"] = {
            "name": user.get("name"),
            "profile_image": user.get("profile_image")
        } if user else None
        serialize_doc(comment)
    
    return {"comments": comments}

# ==================== ADMIN ENDPOINTS ====================

@app.get("/api/admin/users")
async def get_all_users(current_user: dict = Depends(get_current_user)):
    # Check if user is admin/owner
    users = list(users_collection.find({"role": "user"}))
    for user in users:
        serialize_doc(user)
        if "password" in user:
            del user["password"]
    
    return {"users": users}

@app.post("/api/admin/users/{user_id}/ban")
async def ban_user(user_id: str, current_user: dict = Depends(get_current_user)):
    try:
        result = users_collection.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {"is_banned": True}}
        )
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="User not found")
    except:
        raise HTTPException(status_code=400, detail="Invalid user ID")
    
    return {"message": "User banned successfully"}

@app.post("/api/admin/users/{user_id}/unban")
async def unban_user(user_id: str, current_user: dict = Depends(get_current_user)):
    try:
        result = users_collection.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {"is_banned": False}}
        )
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="User not found")
    except:
        raise HTTPException(status_code=400, detail="Invalid user ID")
    
    return {"message": "User unbanned successfully"}

@app.get("/api/admin/analytics")
async def get_analytics(current_user: dict = Depends(get_current_user)):
    total_users = users_collection.count_documents({"role": "user"})
    total_videos = videos_collection.count_documents({})
    total_views = sum([v.get("views_count", 0) for v in videos_collection.find()])
    total_likes = sum([len(v.get("likes", [])) for v in videos_collection.find()])
    
    return {
        "total_users": total_users,
        "total_videos": total_videos,
        "total_views": total_views,
        "total_likes": total_likes
    }

@app.get("/api/admin/settings")
async def get_app_settings(current_user: dict = Depends(get_current_user)):
    settings = list(app_settings_collection.find())
    for setting in settings:
        serialize_doc(setting)
    return {"settings": settings}

@app.put("/api/admin/settings/{feature_name}")
async def toggle_setting(feature_name: str, is_enabled: bool, current_user: dict = Depends(get_current_user)):
    result = app_settings_collection.update_one(
        {"feature_name": feature_name},
        {"$set": {"is_enabled": is_enabled}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Setting not found")
    
    return {"message": f"{feature_name} updated successfully"}

@app.post("/api/admin/invite-codes")
async def create_invite_code(current_user: dict = Depends(get_current_user)):
    # Generate random invite code
    code = f"MAKSTAR{secrets.token_hex(4).upper()}"
    
    invite_data = {
        "code": code,
        "created_by": current_user.get("user_id", "owner"),
        "used_by": None,
        "is_used": False,
        "created_at": datetime.utcnow()
    }
    
    invite_codes_collection.insert_one(invite_data)
    
    return {"code": code, "message": "Invite code created successfully"}

@app.get("/api/admin/invite-codes")
async def get_invite_codes(current_user: dict = Depends(get_current_user)):
    codes = list(invite_codes_collection.find().sort("created_at", -1))
    for code in codes:
        serialize_doc(code)
    return {"codes": codes}

# ==================== MONETIZATION ENDPOINTS ====================

@app.get("/api/monetization/eligibility")
async def check_monetization_eligibility(firebase_uid: str):
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Eligibility criteria: 20 videos, 30k likes, 100k views
    video_count = user.get("video_count", 0)
    total_likes = user.get("total_likes", 0)
    total_views = user.get("total_views", 0)
    
    eligible = video_count >= 20 and total_likes >= 30000 and total_views >= 100000
    
    return {
        "eligible": eligible,
        "criteria": {
            "videos": {"required": 20, "current": video_count, "met": video_count >= 20},
            "likes": {"required": 30000, "current": total_likes, "met": total_likes >= 30000},
            "views": {"required": 100000, "current": total_views, "met": total_views >= 100000}
        },
        "monetization_status": user.get("monetization_request_status", "not_requested"),
        "is_monetized": user.get("is_monetized", False)
    }

@app.post("/api/monetization/request")
async def request_monetization(firebase_uid: str):
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Check eligibility
    video_count = user.get("video_count", 0)
    total_likes = user.get("total_likes", 0)
    total_views = user.get("total_views", 0)
    
    if video_count < 20 or total_likes < 30000 or total_views < 100000:
        raise HTTPException(status_code=400, detail="You don't meet the eligibility criteria yet")
    
    # Check if already requested or approved
    if user.get("monetization_request_status") == "pending":
        raise HTTPException(status_code=400, detail="Request already pending")
    
    if user.get("is_monetized"):
        raise HTTPException(status_code=400, detail="Already monetized")
    
    # Create monetization request
    request_data = {
        "user_id": str(user["_id"]),
        "firebase_uid": firebase_uid,
        "user_name": user.get("name"),
        "user_email": user.get("email"),
        "video_count": video_count,
        "total_likes": total_likes,
        "total_views": total_views,
        "status": "pending",
        "requested_at": datetime.utcnow(),
        "reviewed_by": None,
        "reviewed_at": None
    }
    
    result = monetization_requests_collection.insert_one(request_data)
    
    # Update user status
    users_collection.update_one(
        {"_id": user["_id"]},
        {"$set": {"monetization_request_status": "pending"}}
    )
    
    return {"message": "Monetization request submitted successfully", "request_id": str(result.inserted_id)}

@app.get("/api/monetization/dashboard")
async def get_monetization_dashboard(firebase_uid: str):
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if not user.get("is_monetized"):
        raise HTTPException(status_code=403, detail="Monetization not enabled for this account")
    
    # Calculate total earnings
    user_videos = list(videos_collection.find({"user_id": str(user["_id"])}))
    
    total_ad_impressions = sum([v.get("ad_impressions", 0) for v in user_videos])
    total_ad_clicks = sum([v.get("ad_clicks", 0) for v in user_videos])
    
    # Revenue calculation: ₹100 per 1000 impressions + ₹5 per click
    # Creator gets 70%, platform takes 30%
    impression_revenue = (total_ad_impressions / 1000) * 100
    click_revenue = total_ad_clicks * 5
    total_revenue = impression_revenue + click_revenue
    creator_share = total_revenue * 0.7
    platform_share = total_revenue * 0.3
    
    # Get top performing videos
    top_videos = sorted(user_videos, key=lambda x: x.get("ad_revenue", 0), reverse=True)[:5]
    for video in top_videos:
        serialize_doc(video)
    
    return {
        "is_monetized": True,
        "total_earnings": round(creator_share, 2),
        "pending_withdrawal": round(user.get("wallet_balance", 0), 2),
        "lifetime_revenue": round(creator_share, 2),
        "ad_stats": {
            "total_impressions": total_ad_impressions,
            "total_clicks": total_ad_clicks,
            "cpm": 100,  # ₹100 per 1000 impressions
            "cpc": 5     # ₹5 per click
        },
        "revenue_breakdown": {
            "from_impressions": round(impression_revenue * 0.7, 2),
            "from_clicks": round(click_revenue * 0.7, 2),
            "platform_cut": round(platform_share, 2)
        },
        "top_performing_videos": top_videos,
        "monetized_since": user.get("monetization_approved_date")
    }

@app.get("/api/monetization/earnings-history")
async def get_earnings_history(firebase_uid: str, days: int = 30):
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if not user.get("is_monetized"):
        raise HTTPException(status_code=403, detail="Monetization not enabled")
    
    # Get earnings history (in production, this would be aggregated by date)
    history = list(earnings_history_collection.find(
        {"user_id": str(user["_id"])}
    ).sort("date", -1).limit(days))
    
    for record in history:
        serialize_doc(record)
    
    return {"earnings_history": history}

@app.post("/api/videos/{video_id}/ad-impression")
async def track_ad_impression(video_id: str):
    try:
        video = videos_collection.find_one({"_id": ObjectId(video_id)})
        if not video:
            raise HTTPException(status_code=404, detail="Video not found")
        
        # Increment ad impression
        videos_collection.update_one(
            {"_id": ObjectId(video_id)},
            {"$inc": {"ad_impressions": 1}}
        )
        
        # Calculate revenue: ₹100 per 1000 impressions
        new_impressions = video.get("ad_impressions", 0) + 1
        impression_revenue = (new_impressions / 1000) * 100
        click_revenue = video.get("ad_clicks", 0) * 5
        total_revenue = (impression_revenue + click_revenue) * 0.7  # 70% to creator
        
        # Update video revenue
        videos_collection.update_one(
            {"_id": ObjectId(video_id)},
            {"$set": {"ad_revenue": round(total_revenue, 2)}}
        )
        
        return {"message": "Ad impression tracked", "total_impressions": new_impressions}
    except:
        raise HTTPException(status_code=400, detail="Invalid video ID")

@app.post("/api/videos/{video_id}/ad-click")
async def track_ad_click(video_id: str):
    try:
        video = videos_collection.find_one({"_id": ObjectId(video_id)})
        if not video:
            raise HTTPException(status_code=404, detail="Video not found")
        
        # Increment ad click
        videos_collection.update_one(
            {"_id": ObjectId(video_id)},
            {"$inc": {"ad_clicks": 1}}
        )
        
        # Calculate revenue: ₹5 per click
        impression_revenue = (video.get("ad_impressions", 0) / 1000) * 100
        new_clicks = video.get("ad_clicks", 0) + 1
        click_revenue = new_clicks * 5
        total_revenue = (impression_revenue + click_revenue) * 0.7  # 70% to creator
        
        # Update video revenue
        videos_collection.update_one(
            {"_id": ObjectId(video_id)},
            {"$set": {"ad_revenue": round(total_revenue, 2)}}
        )
        
        return {"message": "Ad click tracked", "total_clicks": new_clicks}
    except:
        raise HTTPException(status_code=400, detail="Invalid video ID")

# ==================== ADMIN MONETIZATION ENDPOINTS ====================

@app.get("/api/admin/monetization/requests")
async def get_monetization_requests(
    current_user: dict = Depends(get_current_user),
    status: Optional[str] = None
):
    query = {}
    if status:
        query["status"] = status
    
    requests = list(monetization_requests_collection.find(query).sort("requested_at", -1))
    for req in requests:
        serialize_doc(req)
    
    return {"requests": requests}

@app.post("/api/admin/monetization/approve/{user_id}")
async def approve_monetization(user_id: str, current_user: dict = Depends(get_current_user)):
    try:
        user = users_collection.find_one({"_id": ObjectId(user_id)})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        # Update user
        users_collection.update_one(
            {"_id": ObjectId(user_id)},
            {
                "$set": {
                    "is_monetized": True,
                    "monetization_request_status": "approved",
                    "monetization_approved_date": datetime.utcnow()
                }
            }
        )
        
        # Update monetization request
        monetization_requests_collection.update_one(
            {"user_id": user_id, "status": "pending"},
            {
                "$set": {
                    "status": "approved",
                    "reviewed_by": current_user.get("user_id", "admin"),
                    "reviewed_at": datetime.utcnow()
                }
            }
        )
        
        # Enable ads on user's videos
        videos_collection.update_many(
            {"user_id": user_id},
            {"$set": {"has_ads": True}}
        )
        
        return {"message": "Monetization approved successfully"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/admin/monetization/reject/{user_id}")
async def reject_monetization(
    user_id: str,
    reason: str,
    current_user: dict = Depends(get_current_user)
):
    try:
        # Update user
        users_collection.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {"monetization_request_status": "rejected"}}
        )
        
        # Update monetization request
        monetization_requests_collection.update_one(
            {"user_id": user_id, "status": "pending"},
            {
                "$set": {
                    "status": "rejected",
                    "rejection_reason": reason,
                    "reviewed_by": current_user.get("user_id", "admin"),
                    "reviewed_at": datetime.utcnow()
                }
            }
        )
        
        return {"message": "Monetization request rejected"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/admin/monetization/toggle/{user_id}")
async def toggle_user_monetization(
    user_id: str,
    enabled: bool,
    current_user: dict = Depends(get_current_user)
):
    try:
        # Update user monetization status
        users_collection.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {"is_monetized": enabled}}
        )
        
        # Toggle ads on user's videos
        videos_collection.update_many(
            {"user_id": user_id},
            {"$set": {"has_ads": enabled}}
        )
        
        return {"message": f"Monetization {'enabled' if enabled else 'disabled'} for user"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/api/admin/monetization/analytics")
async def get_platform_monetization_analytics(current_user: dict = Depends(get_current_user)):
    # Get all monetized users
    monetized_users = list(users_collection.find({"is_monetized": True}))
    
    # Calculate platform-wide stats
    all_videos = list(videos_collection.find({"has_ads": True}))
    
    total_ad_impressions = sum([v.get("ad_impressions", 0) for v in all_videos])
    total_ad_clicks = sum([v.get("ad_clicks", 0) for v in all_videos])
    
    # Revenue calculation
    impression_revenue = (total_ad_impressions / 1000) * 100
    click_revenue = total_ad_clicks * 5
    total_revenue = impression_revenue + click_revenue
    creator_share = total_revenue * 0.7
    platform_share = total_revenue * 0.3
    
    # Top earning creators
    creator_earnings = []
    for user in monetized_users:
        user_videos = [v for v in all_videos if v.get("user_id") == str(user["_id"])]
        user_impressions = sum([v.get("ad_impressions", 0) for v in user_videos])
        user_clicks = sum([v.get("ad_clicks", 0) for v in user_videos])
        user_revenue = ((user_impressions / 1000) * 100 + user_clicks * 5) * 0.7
        
        creator_earnings.append({
            "_id": str(user["_id"]),
            "name": user.get("name"),
            "email": user.get("email"),
            "total_earnings": round(user_revenue, 2),
            "ad_impressions": user_impressions,
            "ad_clicks": user_clicks,
            "video_count": len(user_videos)
        })
    
    # Sort by earnings
    creator_earnings.sort(key=lambda x: x["total_earnings"], reverse=True)
    
    return {
        "platform_stats": {
            "total_monetized_users": len(monetized_users),
            "total_ad_impressions": total_ad_impressions,
            "total_ad_clicks": total_ad_clicks,
            "total_revenue": round(total_revenue, 2),
            "creator_share": round(creator_share, 2),
            "platform_share": round(platform_share, 2)
        },
        "top_earners": creator_earnings[:10],
        "all_creators": creator_earnings
    }

@app.get("/api/admin/user/{user_id}/earnings")
async def get_user_earnings_details(user_id: str, current_user: dict = Depends(get_current_user)):
    try:
        user = users_collection.find_one({"_id": ObjectId(user_id)})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        # Get user's videos with ad revenue
        videos = list(videos_collection.find({"user_id": user_id, "has_ads": True}))
        
        for video in videos:
            serialize_doc(video)
        
        total_impressions = sum([v.get("ad_impressions", 0) for v in videos])
        total_clicks = sum([v.get("ad_clicks", 0) for v in videos])
        total_revenue = sum([v.get("ad_revenue", 0) for v in videos])
        
        return {
            "user": {
                "_id": str(user["_id"]),
                "name": user.get("name"),
                "email": user.get("email"),
                "is_monetized": user.get("is_monetized", False)
            },
            "earnings_summary": {
                "total_revenue": round(total_revenue, 2),
                "total_impressions": total_impressions,
                "total_clicks": total_clicks,
                "video_count": len(videos)
            },
            "videos": videos
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# ==================== WALLET & PAYMENT ENDPOINTS ====================

class DepositRequest(BaseModel):
    amount: int  # in paise (₹1 = 100 paise)

class WithdrawalRequest(BaseModel):
    amount: float
    bank_account: str
    ifsc_code: str
    account_holder_name: str

@app.post("/api/wallet/create-order")
async def create_payment_order(deposit_request: DepositRequest, firebase_uid: str):
    """Create Razorpay order for deposit"""
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if not razorpay_client:
        raise HTTPException(status_code=503, detail="Payment gateway not configured")
    
    try:
        # Create Razorpay order
        order_data = {
            "amount": deposit_request.amount,  # Amount in paise
            "currency": "INR",
            "payment_capture": 1  # Auto capture
        }
        
        razorpay_order = razorpay_client.order.create(data=order_data)
        
        # Store transaction in database
        transaction_data = {
            "user_id": str(user["_id"]),
            "firebase_uid": firebase_uid,
            "type": "deposit",
            "amount": deposit_request.amount / 100,  # Convert to rupees
            "razorpay_order_id": razorpay_order["id"],
            "status": "pending",
            "created_at": datetime.utcnow(),
            "completed_at": None
        }
        
        wallet_transactions_collection.insert_one(transaction_data)
        
        return {
            "order_id": razorpay_order["id"],
            "amount": razorpay_order["amount"],
            "currency": razorpay_order["currency"],
            "razorpay_key": RAZORPAY_KEY_ID
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create order: {str(e)}")

@app.post("/api/wallet/verify-payment")
async def verify_payment(
    razorpay_order_id: str,
    razorpay_payment_id: str,
    razorpay_signature: str,
    firebase_uid: str
):
    """Verify Razorpay payment and update wallet"""
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if not razorpay_client:
        raise HTTPException(status_code=503, detail="Payment gateway not configured")
    
    try:
        # Verify payment signature
        params_dict = {
            'razorpay_order_id': razorpay_order_id,
            'razorpay_payment_id': razorpay_payment_id,
            'razorpay_signature': razorpay_signature
        }
        
        razorpay_client.utility.verify_payment_signature(params_dict)
        
        # Get transaction
        transaction = wallet_transactions_collection.find_one({
            "razorpay_order_id": razorpay_order_id,
            "user_id": str(user["_id"])
        })
        
        if not transaction:
            raise HTTPException(status_code=404, detail="Transaction not found")
        
        # Update transaction status
        wallet_transactions_collection.update_one(
            {"razorpay_order_id": razorpay_order_id},
            {
                "$set": {
                    "status": "completed",
                    "razorpay_payment_id": razorpay_payment_id,
                    "completed_at": datetime.utcnow()
                }
            }
        )
        
        # Update user wallet balance
        users_collection.update_one(
            {"_id": user["_id"]},
            {"$inc": {"wallet_balance": transaction["amount"]}}
        )
        
        return {
            "success": True,
            "message": "Payment verified successfully",
            "amount": transaction["amount"]
        }
    except razorpay.errors.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid payment signature")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Payment verification failed: {str(e)}")

@app.get("/api/wallet/balance")
async def get_wallet_balance(firebase_uid: str):
    """Get user's wallet balance"""
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {
        "balance": user.get("wallet_balance", 0),
        "currency": "INR"
    }

@app.get("/api/wallet/transactions")
async def get_wallet_transactions(firebase_uid: str, limit: int = 50):
    """Get user's transaction history"""
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    transactions = list(wallet_transactions_collection.find(
        {"user_id": str(user["_id"])}
    ).sort("created_at", -1).limit(limit))
    
    for txn in transactions:
        serialize_doc(txn)
    
    return {"transactions": transactions}

# ==================== WITHDRAWAL ENDPOINTS ====================

def calculate_fraud_score(user, amount):
    """Basic fraud detection algorithm"""
    fraud_score = 0
    reasons = []
    
    # Check 1: New account (less than 7 days)
    account_age = (datetime.utcnow() - user.get("created_at", datetime.utcnow())).days
    if account_age < 7:
        fraud_score += 30
        reasons.append("New account (< 7 days)")
    
    # Check 2: Large withdrawal relative to earnings
    total_earnings = user.get("wallet_balance", 0)
    if amount > total_earnings * 0.9:  # Withdrawing more than 90%
        fraud_score += 20
        reasons.append("Large withdrawal (>90% of balance)")
    
    # Check 3: Low video count
    if user.get("video_count", 0) < 5:
        fraud_score += 25
        reasons.append("Low video count")
    
    # Check 4: Very high withdrawal amount
    if amount > 10000:  # ₹10,000
        fraud_score += 15
        reasons.append("High withdrawal amount")
    
    # Check 5: Check previous withdrawal frequency
    recent_withdrawals = withdrawal_requests_collection.count_documents({
        "user_id": str(user["_id"]),
        "created_at": {"$gte": datetime.utcnow().replace(day=1)}  # This month
    })
    
    if recent_withdrawals > 3:
        fraud_score += 20
        reasons.append("Multiple withdrawals this month")
    
    return fraud_score, reasons

@app.post("/api/wallet/withdraw")
async def request_withdrawal(withdrawal_request: WithdrawalRequest, firebase_uid: str):
    """Create withdrawal request"""
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Validate minimum withdrawal amount
    if withdrawal_request.amount < MIN_WITHDRAWAL_AMOUNT:
        raise HTTPException(
            status_code=400, 
            detail=f"Minimum withdrawal amount is ₹{MIN_WITHDRAWAL_AMOUNT}"
        )
    
    # Check if user has sufficient balance
    current_balance = user.get("wallet_balance", 0)
    if withdrawal_request.amount > current_balance:
        raise HTTPException(status_code=400, detail="Insufficient wallet balance")
    
    # Check for pending withdrawals
    pending_withdrawal = withdrawal_requests_collection.find_one({
        "user_id": str(user["_id"]),
        "status": "pending"
    })
    
    if pending_withdrawal:
        raise HTTPException(status_code=400, detail="You already have a pending withdrawal request")
    
    # Calculate fraud score
    fraud_score, fraud_reasons = calculate_fraud_score(user, withdrawal_request.amount)
    
    # Create withdrawal request
    withdrawal_data = {
        "user_id": str(user["_id"]),
        "firebase_uid": firebase_uid,
        "user_name": user.get("name"),
        "user_email": user.get("email"),
        "amount": withdrawal_request.amount,
        "bank_account": withdrawal_request.bank_account,
        "ifsc_code": withdrawal_request.ifsc_code,
        "account_holder_name": withdrawal_request.account_holder_name,
        "status": "pending",
        "fraud_score": fraud_score,
        "fraud_reasons": fraud_reasons,
        "is_flagged": fraud_score >= 50,  # Flag if score >= 50
        "requested_at": datetime.utcnow(),
        "reviewed_at": None,
        "reviewed_by": None
    }
    
    result = withdrawal_requests_collection.insert_one(withdrawal_data)
    
    # Create pending transaction record
    transaction_data = {
        "user_id": str(user["_id"]),
        "firebase_uid": firebase_uid,
        "type": "withdrawal",
        "amount": -withdrawal_request.amount,  # Negative for withdrawal
        "status": "pending",
        "withdrawal_request_id": str(result.inserted_id),
        "created_at": datetime.utcnow(),
        "completed_at": None
    }
    
    wallet_transactions_collection.insert_one(transaction_data)
    
    return {
        "message": "Withdrawal request submitted successfully",
        "request_id": str(result.inserted_id),
        "status": "pending",
        "is_flagged": fraud_score >= 50,
        "fraud_score": fraud_score
    }

@app.get("/api/wallet/withdrawals")
async def get_user_withdrawals(firebase_uid: str):
    """Get user's withdrawal requests"""
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    withdrawals = list(withdrawal_requests_collection.find(
        {"user_id": str(user["_id"])}
    ).sort("requested_at", -1))
    
    for withdrawal in withdrawals:
        serialize_doc(withdrawal)
    
    return {"withdrawals": withdrawals}

# ==================== ADMIN WITHDRAWAL ENDPOINTS ====================

@app.get("/api/admin/withdrawals")
async def get_all_withdrawals(
    current_user: dict = Depends(get_current_user),
    status: Optional[str] = None,
    flagged_only: bool = False
):
    """Get all withdrawal requests"""
    query = {}
    if status:
        query["status"] = status
    if flagged_only:
        query["is_flagged"] = True
    
    withdrawals = list(withdrawal_requests_collection.find(query).sort("requested_at", -1))
    
    for withdrawal in withdrawals:
        serialize_doc(withdrawal)
    
    return {"withdrawals": withdrawals}

@app.post("/api/admin/withdrawals/{withdrawal_id}/approve")
async def approve_withdrawal(withdrawal_id: str, current_user: dict = Depends(get_current_user)):
    """Approve withdrawal request"""
    try:
        withdrawal = withdrawal_requests_collection.find_one({"_id": ObjectId(withdrawal_id)})
        if not withdrawal:
            raise HTTPException(status_code=404, detail="Withdrawal request not found")
        
        if withdrawal["status"] != "pending":
            raise HTTPException(status_code=400, detail="Withdrawal request already processed")
        
        # Update withdrawal status
        withdrawal_requests_collection.update_one(
            {"_id": ObjectId(withdrawal_id)},
            {
                "$set": {
                    "status": "approved",
                    "reviewed_at": datetime.utcnow(),
                    "reviewed_by": current_user.get("user_id", "admin")
                }
            }
        )
        
        # Update wallet transaction
        wallet_transactions_collection.update_one(
            {"withdrawal_request_id": withdrawal_id},
            {"$set": {"status": "completed", "completed_at": datetime.utcnow()}}
        )
        
        # Deduct amount from user wallet
        users_collection.update_one(
            {"_id": ObjectId(withdrawal["user_id"])},
            {"$inc": {"wallet_balance": -withdrawal["amount"]}}
        )
        
        return {"message": "Withdrawal approved successfully"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/admin/withdrawals/{withdrawal_id}/reject")
async def reject_withdrawal(
    withdrawal_id: str,
    reason: str,
    current_user: dict = Depends(get_current_user)
):
    """Reject withdrawal request"""
    try:
        withdrawal = withdrawal_requests_collection.find_one({"_id": ObjectId(withdrawal_id)})
        if not withdrawal:
            raise HTTPException(status_code=404, detail="Withdrawal request not found")
        
        if withdrawal["status"] != "pending":
            raise HTTPException(status_code=400, detail="Withdrawal request already processed")
        
        # Update withdrawal status
        withdrawal_requests_collection.update_one(
            {"_id": ObjectId(withdrawal_id)},
            {
                "$set": {
                    "status": "rejected",
                    "rejection_reason": reason,
                    "reviewed_at": datetime.utcnow(),
                    "reviewed_by": current_user.get("user_id", "admin")
                }
            }
        )
        
        # Update wallet transaction
        wallet_transactions_collection.update_one(
            {"withdrawal_request_id": withdrawal_id},
            {"$set": {"status": "rejected", "completed_at": datetime.utcnow()}}
        )
        
        return {"message": "Withdrawal rejected"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/api/admin/wallet/analytics")
async def get_wallet_analytics(current_user: dict = Depends(get_current_user)):
    """Get platform-wide wallet analytics"""
    # Total deposits
    deposits = list(wallet_transactions_collection.find({"type": "deposit", "status": "completed"}))
    total_deposits = sum([d.get("amount", 0) for d in deposits])
    
    # Total withdrawals
    approved_withdrawals = list(withdrawal_requests_collection.find({"status": "approved"}))
    total_withdrawals = sum([w.get("amount", 0) for w in approved_withdrawals])
    
    # Pending withdrawals
    pending_withdrawals = list(withdrawal_requests_collection.find({"status": "pending"}))
    pending_amount = sum([w.get("amount", 0) for w in pending_withdrawals])
    
    # Flagged withdrawals
    flagged_withdrawals = withdrawal_requests_collection.count_documents({"is_flagged": True, "status": "pending"})
    
    # Total wallet balance across all users
    all_users = list(users_collection.find({}, {"wallet_balance": 1}))
    total_wallet_balance = sum([u.get("wallet_balance", 0) for u in all_users])
    
    return {
        "total_deposits": round(total_deposits, 2),
        "total_withdrawals": round(total_withdrawals, 2),
        "pending_withdrawals": {
            "count": len(pending_withdrawals),
            "amount": round(pending_amount, 2)
        },
        "flagged_withdrawals": flagged_withdrawals,
        "total_wallet_balance": round(total_wallet_balance, 2),
        "net_flow": round(total_deposits - total_withdrawals, 2)
    }

# ==================== GIFT SYSTEM ENDPOINTS ====================

class GiftCreate(BaseModel):
    name: str
    description: str
    price: float
    icon_emoji: str
    category: str

class GiftSend(BaseModel):
    gift_id: str
    to_user_id: str
    video_id: Optional[str] = None

# Initialize default gifts on startup
@app.on_event("startup")
async def create_default_gifts():
    """Create default gifts if none exist"""
    existing_gifts = gifts_collection.count_documents({})
    if existing_gifts == 0:
        default_gifts = [
            {"name": "Coin", "description": "A shiny coin", "price": 10, "icon_emoji": "🪙", "category": "basic", "is_active": True},
            {"name": "Heart", "description": "Show some love", "price": 25, "icon_emoji": "❤️", "category": "basic", "is_active": True},
            {"name": "Rose", "description": "A beautiful rose", "price": 50, "icon_emoji": "🌹", "category": "romantic", "is_active": True},
            {"name": "Diamond", "description": "Premium gift", "price": 100, "icon_emoji": "💎", "category": "premium", "is_active": True},
            {"name": "Crown", "description": "Royal treatment", "price": 250, "icon_emoji": "👑", "category": "premium", "is_active": True},
            {"name": "Trophy", "description": "You're a winner", "price": 500, "icon_emoji": "🏆", "category": "premium", "is_active": True},
            {"name": "Rocket", "description": "To the moon!", "price": 1000, "icon_emoji": "🚀", "category": "premium", "is_active": True},
        ]
        
        for gift in default_gifts:
            gift["created_at"] = datetime.utcnow()
            gift["created_by"] = "system"
        
        gifts_collection.insert_many(default_gifts)
        print(f"✅ Created {len(default_gifts)} default gifts")

@app.get("/api/gifts")
async def get_all_gifts():
    """Get all active gifts"""
    gifts = list(gifts_collection.find({"is_active": True}).sort("price", 1))
    for gift in gifts:
        serialize_doc(gift)
    return {"gifts": gifts}

@app.post("/api/gifts/send")
async def send_gift(gift_data: GiftSend, firebase_uid: str):
    """Send gift to a creator"""
    # Get sender
    sender = users_collection.find_one({"firebase_uid": firebase_uid})
    if not sender:
        raise HTTPException(status_code=404, detail="Sender not found")
    
    # Get receiver
    try:
        receiver = users_collection.find_one({"_id": ObjectId(gift_data.to_user_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid receiver ID")
    
    if not receiver:
        raise HTTPException(status_code=404, detail="Receiver not found")
    
    # Get gift
    try:
        gift = gifts_collection.find_one({"_id": ObjectId(gift_data.gift_id), "is_active": True})
    except:
        raise HTTPException(status_code=400, detail="Invalid gift ID")
    
    if not gift:
        raise HTTPException(status_code=404, detail="Gift not found or inactive")
    
    # Check if gifts are enabled
    gift_setting = app_settings_collection.find_one({"feature_name": "gifts_enabled"})
    if gift_setting and not gift_setting.get("is_enabled"):
        raise HTTPException(status_code=403, detail="Gifts are currently disabled")
    
    # Check sender's wallet balance
    gift_price = gift.get("price", 0)
    sender_balance = sender.get("wallet_balance", 0)
    
    if sender_balance < gift_price:
        raise HTTPException(status_code=400, detail="Insufficient wallet balance")
    
    # Calculate revenue split (50/50)
    creator_share = gift_price * 0.5
    owner_share = gift_price * 0.5
    
    # Create gift transaction
    gift_transaction = {
        "gift_id": gift_data.gift_id,
        "gift_name": gift.get("name"),
        "gift_icon": gift.get("icon_emoji"),
        "from_user_id": str(sender["_id"]),
        "from_user_name": sender.get("name"),
        "to_user_id": gift_data.to_user_id,
        "to_user_name": receiver.get("name"),
        "video_id": gift_data.video_id,
        "amount": gift_price,
        "creator_share": creator_share,
        "owner_share": owner_share,
        "created_at": datetime.utcnow()
    }
    
    result = gift_transactions_collection.insert_one(gift_transaction)
    
    # Deduct from sender's wallet
    users_collection.update_one(
        {"_id": sender["_id"]},
        {"$inc": {"wallet_balance": -gift_price}}
    )
    
    # Add creator share to receiver's wallet
    users_collection.update_one(
        {"_id": receiver["_id"]},
        {"$inc": {"wallet_balance": creator_share}}
    )
    
    # Create wallet transactions
    # Sender transaction (debit)
    wallet_transactions_collection.insert_one({
        "user_id": str(sender["_id"]),
        "firebase_uid": firebase_uid,
        "type": "gift_sent",
        "amount": -gift_price,
        "status": "completed",
        "gift_transaction_id": str(result.inserted_id),
        "description": f"Sent {gift.get('name')} to {receiver.get('name')}",
        "created_at": datetime.utcnow(),
        "completed_at": datetime.utcnow()
    })
    
    # Receiver transaction (credit)
    wallet_transactions_collection.insert_one({
        "user_id": gift_data.to_user_id,
        "firebase_uid": receiver.get("firebase_uid"),
        "type": "gift_received",
        "amount": creator_share,
        "status": "completed",
        "gift_transaction_id": str(result.inserted_id),
        "description": f"Received {gift.get('name')} from {sender.get('name')}",
        "created_at": datetime.utcnow(),
        "completed_at": datetime.utcnow()
    })
    
    return {
        "message": "Gift sent successfully",
        "transaction_id": str(result.inserted_id),
        "creator_received": round(creator_share, 2),
        "new_balance": round(sender_balance - gift_price, 2)
    }

@app.get("/api/gifts/received")
async def get_received_gifts(firebase_uid: str):
    """Get gifts received by user"""
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    gifts = list(gift_transactions_collection.find(
        {"to_user_id": str(user["_id"])}
    ).sort("created_at", -1))
    
    for gift in gifts:
        serialize_doc(gift)
    
    # Calculate totals
    total_received = sum([g.get("creator_share", 0) for g in gifts])
    
    return {
        "gifts": gifts,
        "total_received": round(total_received, 2),
        "total_gifts": len(gifts)
    }

@app.get("/api/gifts/sent")
async def get_sent_gifts(firebase_uid: str):
    """Get gifts sent by user"""
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    gifts = list(gift_transactions_collection.find(
        {"from_user_id": str(user["_id"])}
    ).sort("created_at", -1))
    
    for gift in gifts:
        serialize_doc(gift)
    
    # Calculate totals
    total_spent = sum([g.get("amount", 0) for g in gifts])
    
    return {
        "gifts": gifts,
        "total_spent": round(total_spent, 2),
        "total_gifts": len(gifts)
    }

@app.get("/api/gifts/dashboard")
async def get_gift_dashboard(firebase_uid: str):
    """Get creator's gift earnings dashboard"""
    user = users_collection.find_one({"firebase_uid": firebase_uid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Get all gifts received
    received_gifts = list(gift_transactions_collection.find(
        {"to_user_id": str(user["_id"])}
    ).sort("created_at", -1))
    
    # Calculate totals
    total_earnings = sum([g.get("creator_share", 0) for g in received_gifts])
    total_gifts = len(received_gifts)
    
    # Get top senders
    sender_totals = {}
    for gift in received_gifts:
        sender_id = gift.get("from_user_id")
        if sender_id not in sender_totals:
            sender_totals[sender_id] = {
                "user_id": sender_id,
                "user_name": gift.get("from_user_name"),
                "total_amount": 0,
                "gift_count": 0
            }
        sender_totals[sender_id]["total_amount"] += gift.get("creator_share", 0)
        sender_totals[sender_id]["gift_count"] += 1
    
    top_senders = sorted(sender_totals.values(), key=lambda x: x["total_amount"], reverse=True)[:10]
    
    # Get gift breakdown by type
    gift_breakdown = {}
    for gift in received_gifts:
        gift_name = gift.get("gift_name")
        if gift_name not in gift_breakdown:
            gift_breakdown[gift_name] = {
                "name": gift_name,
                "icon": gift.get("gift_icon"),
                "count": 0,
                "total": 0
            }
        gift_breakdown[gift_name]["count"] += 1
        gift_breakdown[gift_name]["total"] += gift.get("creator_share", 0)
    
    gift_breakdown_list = sorted(gift_breakdown.values(), key=lambda x: x["total"], reverse=True)
    
    return {
        "total_earnings": round(total_earnings, 2),
        "total_gifts": total_gifts,
        "top_senders": top_senders,
        "gift_breakdown": gift_breakdown_list,
        "recent_gifts": [serialize_doc(g) for g in received_gifts[:20]]
    }

# ==================== ADMIN GIFT ENDPOINTS ====================

@app.post("/api/admin/gifts")
async def create_gift(gift_data: GiftCreate, current_user: dict = Depends(get_current_user)):
    """Create a new gift"""
    new_gift = {
        "name": gift_data.name,
        "description": gift_data.description,
        "price": gift_data.price,
        "icon_emoji": gift_data.icon_emoji,
        "category": gift_data.category,
        "is_active": True,
        "created_by": current_user.get("user_id", "admin"),
        "created_at": datetime.utcnow()
    }
    
    result = gifts_collection.insert_one(new_gift)
    new_gift["_id"] = str(result.inserted_id)
    
    return {"message": "Gift created successfully", "gift": serialize_doc(new_gift)}

@app.put("/api/admin/gifts/{gift_id}")
async def update_gift(
    gift_id: str,
    gift_data: GiftCreate,
    current_user: dict = Depends(get_current_user)
):
    """Update a gift"""
    try:
        result = gifts_collection.update_one(
            {"_id": ObjectId(gift_id)},
            {"$set": {
                "name": gift_data.name,
                "description": gift_data.description,
                "price": gift_data.price,
                "icon_emoji": gift_data.icon_emoji,
                "category": gift_data.category,
                "updated_at": datetime.utcnow()
            }}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Gift not found")
        
        return {"message": "Gift updated successfully"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.delete("/api/admin/gifts/{gift_id}")
async def delete_gift(gift_id: str, current_user: dict = Depends(get_current_user)):
    """Delete a gift (soft delete by setting is_active to False)"""
    try:
        result = gifts_collection.update_one(
            {"_id": ObjectId(gift_id)},
            {"$set": {"is_active": False}}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Gift not found")
        
        return {"message": "Gift deleted successfully"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/admin/gifts/{gift_id}/toggle")
async def toggle_gift(
    gift_id: str,
    enabled: bool,
    current_user: dict = Depends(get_current_user)
):
    """Enable or disable a gift"""
    try:
        result = gifts_collection.update_one(
            {"_id": ObjectId(gift_id)},
            {"$set": {"is_active": enabled}}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Gift not found")
        
        return {"message": f"Gift {'enabled' if enabled else 'disabled'} successfully"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/api/admin/gifts/all")
async def get_all_gifts_admin(current_user: dict = Depends(get_current_user)):
    """Get all gifts including inactive ones"""
    gifts = list(gifts_collection.find().sort("price", 1))
    for gift in gifts:
        serialize_doc(gift)
    return {"gifts": gifts}

@app.get("/api/admin/gifts/transactions")
async def get_all_gift_transactions(
    current_user: dict = Depends(get_current_user),
    limit: int = 100
):
    """Get all gift transactions"""
    transactions = list(gift_transactions_collection.find().sort("created_at", -1).limit(limit))
    
    for txn in transactions:
        serialize_doc(txn)
    
    return {"transactions": transactions, "total": gift_transactions_collection.count_documents({})}

@app.get("/api/admin/gifts/analytics")
async def get_gift_analytics(current_user: dict = Depends(get_current_user)):
    """Get platform-wide gift analytics"""
    # Get all gift transactions
    all_transactions = list(gift_transactions_collection.find())
    
    # Calculate totals
    total_gifts_sent = len(all_transactions)
    total_revenue = sum([t.get("amount", 0) for t in all_transactions])
    total_creator_share = sum([t.get("creator_share", 0) for t in all_transactions])
    total_owner_share = sum([t.get("owner_share", 0) for t in all_transactions])
    
    # Top gifts
    gift_stats = {}
    for txn in all_transactions:
        gift_name = txn.get("gift_name")
        if gift_name not in gift_stats:
            gift_stats[gift_name] = {
                "name": gift_name,
                "icon": txn.get("gift_icon"),
                "count": 0,
                "revenue": 0
            }
        gift_stats[gift_name]["count"] += 1
        gift_stats[gift_name]["revenue"] += txn.get("amount", 0)
    
    top_gifts = sorted(gift_stats.values(), key=lambda x: x["revenue"], reverse=True)[:10]
    
    # Top receivers (creators who received most gifts)
    receiver_stats = {}
    for txn in all_transactions:
        receiver_id = txn.get("to_user_id")
        if receiver_id not in receiver_stats:
            receiver_stats[receiver_id] = {
                "user_id": receiver_id,
                "user_name": txn.get("to_user_name"),
                "total_received": 0,
                "gift_count": 0
            }
        receiver_stats[receiver_id]["total_received"] += txn.get("creator_share", 0)
        receiver_stats[receiver_id]["gift_count"] += 1
    
    top_receivers = sorted(receiver_stats.values(), key=lambda x: x["total_received"], reverse=True)[:10]
    
    # Top senders
    sender_stats = {}
    for txn in all_transactions:
        sender_id = txn.get("from_user_id")
        if sender_id not in sender_stats:
            sender_stats[sender_id] = {
                "user_id": sender_id,
                "user_name": txn.get("from_user_name"),
                "total_spent": 0,
                "gift_count": 0
            }
        sender_stats[sender_id]["total_spent"] += txn.get("amount", 0)
        sender_stats[sender_id]["gift_count"] += 1
    
    top_senders = sorted(sender_stats.values(), key=lambda x: x["total_spent"], reverse=True)[:10]
    
    return {
        "platform_stats": {
            "total_gifts_sent": total_gifts_sent,
            "total_revenue": round(total_revenue, 2),
            "total_creator_share": round(total_creator_share, 2),
            "total_owner_share": round(total_owner_share, 2)
        },
        "top_gifts": top_gifts,
        "top_receivers": top_receivers,
        "top_senders": top_senders
    }

# ==================== ADS TRACKING & ANALYTICS ENDPOINTS ====================

class AdEventCreate(BaseModel):
    ad_type: str  # banner, interstitial, rewarded
    ad_unit_id: Optional[str] = None
    event_type: str  # impression, click, close, error
    screen: str  # home, explore, profile, reels
    video_id: Optional[str] = None
    firebase_uid: Optional[str] = None
    duration_ms: Optional[int] = 0

@app.post("/api/ads/track-event")
async def track_ad_event(event_data: AdEventCreate):
    """Track an ad event (impression, click, close)"""
    ad_event = {
        "ad_type": event_data.ad_type,
        "ad_unit_id": event_data.ad_unit_id or "",
        "event_type": event_data.event_type,
        "screen": event_data.screen,
        "video_id": event_data.video_id,
        "firebase_uid": event_data.firebase_uid,
        "duration_ms": event_data.duration_ms or 0,
        "created_at": datetime.utcnow()
    }
    
    ad_events_collection.insert_one(ad_event)
    
    # Also update video ad stats if video_id is provided
    if event_data.video_id and event_data.event_type == "impression":
        videos_collection.update_one(
            {"_id": ObjectId(event_data.video_id)},
            {"$inc": {"ad_impressions": 1}}
        )
    elif event_data.video_id and event_data.event_type == "click":
        videos_collection.update_one(
            {"_id": ObjectId(event_data.video_id)},
            {"$inc": {"ad_clicks": 1}}
        )
    
    return {"message": "Ad event tracked", "event_type": event_data.event_type}

@app.get("/api/ads/config")
async def get_ad_config():
    """Get ad configuration for the client"""
    ads_setting = app_settings_collection.find_one({"feature_name": "ads_enabled"})
    ads_enabled = ads_setting.get("is_enabled", True) if ads_setting else True
    
    return {
        "ads_enabled": ads_enabled,
        "banner_ad_unit_id": "ca-app-pub-6218532489300827/5839841614",
        "interstitial_ad_unit_id": "ca-app-pub-6218532489300827/4878113733",
        "interstitial_frequency": 4,  # Show interstitial every N videos
        "banner_screens": ["home", "explore", "profile"],
        "cpm_rate": 100,  # ₹100 per 1000 impressions
        "cpc_rate": 5,  # ₹5 per click
    }

@app.get("/api/admin/ads/analytics")
async def get_ad_analytics(
    days: int = 30,
    current_user: dict = Depends(get_current_user)
):
    """Get comprehensive ad analytics for admin"""
    from datetime import timedelta
    
    cutoff_date = datetime.utcnow() - timedelta(days=days)
    
    # All ad events in the period
    all_events = list(ad_events_collection.find({"created_at": {"$gte": cutoff_date}}))
    total_all_time = ad_events_collection.count_documents({})
    
    # Calculate metrics
    total_impressions = len([e for e in all_events if e["event_type"] == "impression"])
    total_clicks = len([e for e in all_events if e["event_type"] == "click"])
    total_closes = len([e for e in all_events if e["event_type"] == "close"])
    total_errors = len([e for e in all_events if e["event_type"] == "error"])
    
    # CTR (Click-Through Rate)
    ctr = round((total_clicks / total_impressions * 100), 2) if total_impressions > 0 else 0
    
    # Revenue estimate
    impression_revenue = (total_impressions / 1000) * 100
    click_revenue = total_clicks * 5
    total_revenue = impression_revenue + click_revenue
    platform_share = total_revenue * 0.3
    creator_share = total_revenue * 0.7
    
    # Breakdown by ad type
    ad_type_stats = {}
    for event in all_events:
        ad_type = event.get("ad_type", "unknown")
        if ad_type not in ad_type_stats:
            ad_type_stats[ad_type] = {"impressions": 0, "clicks": 0, "errors": 0}
        if event["event_type"] == "impression":
            ad_type_stats[ad_type]["impressions"] += 1
        elif event["event_type"] == "click":
            ad_type_stats[ad_type]["clicks"] += 1
        elif event["event_type"] == "error":
            ad_type_stats[ad_type]["errors"] += 1
    
    # Breakdown by screen
    screen_stats = {}
    for event in all_events:
        screen = event.get("screen", "unknown")
        if screen not in screen_stats:
            screen_stats[screen] = {"impressions": 0, "clicks": 0}
        if event["event_type"] == "impression":
            screen_stats[screen]["impressions"] += 1
        elif event["event_type"] == "click":
            screen_stats[screen]["clicks"] += 1
    
    # Daily breakdown for chart data
    daily_stats = {}
    for event in all_events:
        day_key = event["created_at"].strftime("%Y-%m-%d")
        if day_key not in daily_stats:
            daily_stats[day_key] = {"impressions": 0, "clicks": 0, "revenue": 0}
        if event["event_type"] == "impression":
            daily_stats[day_key]["impressions"] += 1
            daily_stats[day_key]["revenue"] += 0.1  # ₹100/1000
        elif event["event_type"] == "click":
            daily_stats[day_key]["clicks"] += 1
            daily_stats[day_key]["revenue"] += 5  # ₹5/click
    
    daily_data = [{"date": k, **v} for k, v in sorted(daily_stats.items())]
    
    return {
        "period_days": days,
        "summary": {
            "total_impressions": total_impressions,
            "total_clicks": total_clicks,
            "total_closes": total_closes,
            "total_errors": total_errors,
            "ctr": ctr,
            "total_events": len(all_events),
            "total_all_time_events": total_all_time,
        },
        "revenue": {
            "total": round(total_revenue, 2),
            "from_impressions": round(impression_revenue, 2),
            "from_clicks": round(click_revenue, 2),
            "platform_share": round(platform_share, 2),
            "creator_share": round(creator_share, 2),
        },
        "by_ad_type": ad_type_stats,
        "by_screen": screen_stats,
        "daily_data": daily_data,
    }

@app.post("/api/admin/ads/toggle")
async def toggle_ads(
    enabled: bool = True,
    current_user: dict = Depends(get_current_user)
):
    """Enable or disable ads platform-wide"""
    app_settings_collection.update_one(
        {"feature_name": "ads_enabled"},
        {"$set": {"is_enabled": enabled}},
        upsert=True
    )
    return {"message": f"Ads {'enabled' if enabled else 'disabled'}", "ads_enabled": enabled}

@app.get("/api/admin/ads/top-performing")
async def get_top_performing_ads(
    limit: int = 10,
    current_user: dict = Depends(get_current_user)
):
    """Get top performing video ad slots"""
    # Get videos with most ad interactions
    videos_with_ads = list(videos_collection.find(
        {"ad_impressions": {"$gt": 0}},
        {"title": 1, "ad_impressions": 1, "ad_clicks": 1, "ad_revenue": 1, "views_count": 1, "user_id": 1}
    ).sort("ad_revenue", -1).limit(limit))
    
    for v in videos_with_ads:
        serialize_doc(v)
        v["ctr"] = round((v.get("ad_clicks", 0) / v.get("ad_impressions", 1)) * 100, 2)
    
    return {"top_videos": videos_with_ads}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
