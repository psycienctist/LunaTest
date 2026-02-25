from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime
import ephem
import math


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class StatusCheckCreate(BaseModel):
    client_name: str

class MoonDataRequest(BaseModel):
    latitude: float
    longitude: float

class MoonDataResponse(BaseModel):
    phase: float  # 0 to 1
    phase_name: str
    illumination: float  # 0 to 100
    age: float  # days
    moonrise: Optional[str]  # ISO format time
    moonset: Optional[str]  # ISO format time
    timestamp: str


def get_phase_name(phase: float) -> str:
    """
    Convert moon phase (0-1) to readable name
    0 = New Moon
    0.25 = First Quarter
    0.5 = Full Moon
    0.75 = Last Quarter
    """
    if phase < 0.033 or phase > 0.967:
        return "New Moon"
    elif 0.033 <= phase < 0.216:
        return "Waxing Crescent"
    elif 0.216 <= phase < 0.283:
        return "First Quarter"
    elif 0.283 <= phase < 0.467:
        return "Waxing Gibbous"
    elif 0.467 <= phase < 0.533:
        return "Full Moon"
    elif 0.533 <= phase < 0.717:
        return "Waning Gibbous"
    elif 0.717 <= phase < 0.783:
        return "Last Quarter"
    else:  # 0.783 <= phase < 0.967
        return "Waning Crescent"


# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Luna Tick API"}

@api_router.post("/moon-data", response_model=MoonDataResponse)
async def get_moon_data(request: MoonDataRequest):
    """
    Get moon phase data and rise/set times for a given location
    """
    try:
        # Get current date/time
        now = datetime.utcnow()
        
        # Get moon illumination data
        moon_illum = suncalc.getMoonIllumination(now)
        
        # Get moon times (rise/set)
        moon_times = suncalc.getMoonTimes(now, request.latitude, request.longitude)
        
        # Extract phase (0 to 1)
        phase = moon_illum['phase']
        
        # Calculate illumination percentage
        illumination = moon_illum['fraction'] * 100
        
        # Calculate moon age in days (full lunar cycle is ~29.53 days)
        age = phase * 29.53059
        
        # Get phase name
        phase_name = get_phase_name(phase)
        
        # Format moonrise and moonset times
        moonrise = None
        moonset = None
        
        if 'rise' in moon_times and moon_times['rise']:
            moonrise = moon_times['rise'].isoformat()
        
        if 'set' in moon_times and moon_times['set']:
            moonset = moon_times['set'].isoformat()
        
        return MoonDataResponse(
            phase=phase,
            phase_name=phase_name,
            illumination=round(illumination, 1),
            age=round(age, 1),
            moonrise=moonrise,
            moonset=moonset,
            timestamp=now.isoformat()
        )
    
    except Exception as e:
        logger.error(f"Error calculating moon data: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error calculating moon data: {str(e)}")


@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.dict()
    status_obj = StatusCheck(**status_dict)
    _ = await db.status_checks.insert_one(status_obj.dict())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find().to_list(1000)
    return [StatusCheck(**status_check) for status_check in status_checks]

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()