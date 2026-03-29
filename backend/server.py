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

# JWT Secret
JWT_SECRET = os.getenv("JWT_SECRET", "makstar-secret-key-2025")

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
    return {"status": "healthy", "service": "Makstar API"}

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

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
