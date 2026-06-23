from fastapi import FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import Optional
from zoneinfo import available_timezones

from cities import search_cities
from astronomy import compute_observation

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="Astronomy Observatory API")
api_router = APIRouter(prefix="/api")

# Common timezone presets for the selector
COMMON_TIMEZONES = [
    "UTC", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
    "America/Anchorage", "Pacific/Honolulu", "America/Sao_Paulo", "America/Argentina/Buenos_Aires",
    "America/Mexico_City", "America/Toronto", "Europe/London", "Europe/Paris", "Europe/Berlin",
    "Europe/Madrid", "Europe/Rome", "Europe/Moscow", "Europe/Istanbul", "Europe/Athens",
    "Africa/Cairo", "Africa/Johannesburg", "Africa/Nairobi", "Asia/Dubai", "Asia/Tehran",
    "Asia/Karachi", "Asia/Kolkata", "Asia/Dhaka", "Asia/Bangkok", "Asia/Singapore",
    "Asia/Hong_Kong", "Asia/Shanghai", "Asia/Tokyo", "Asia/Seoul", "Asia/Taipei",
    "Australia/Perth", "Australia/Sydney", "Australia/Melbourne", "Pacific/Auckland",
]


class ObservationRequest(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    elevation: float = Field(default=0, ge=-500, le=9000)
    datetime_local: str  # ISO local datetime, e.g. "2026-06-15T21:30"
    timezone: str = "UTC"


@api_router.get("/")
async def root():
    return {"message": "Astronomy Observatory API", "engine": "PyEphem"}


@api_router.get("/cities")
async def get_cities(q: str = Query(default="", description="city search query")):
    return {"cities": search_cities(q)}


@api_router.get("/timezones")
async def get_timezones():
    return {"common": COMMON_TIMEZONES}


@api_router.get("/timezone-for")
async def timezone_for(lat: float = Query(...), lon: float = Query(...)):
    """Resolve an IANA timezone for given coordinates."""
    try:
        from timezonefinder import TimezoneFinder
        tf = TimezoneFinder()
        tz = tf.timezone_at(lat=lat, lng=lon) or tf.certain_timezone_at(lat=lat, lng=lon)
        return {"timezone": tz or "UTC"}
    except Exception as e:
        logger.warning(f"timezone lookup failed: {e}")
        return {"timezone": "UTC"}


@api_router.post("/observation")
async def observation(req: ObservationRequest):
    if req.timezone not in available_timezones():
        raise HTTPException(status_code=400, detail=f"Unknown timezone: {req.timezone}")
    try:
        result = compute_observation(
            lat=req.latitude,
            lon=req.longitude,
            elevation=req.elevation,
            local_dt_str=req.datetime_local,
            tz_name=req.timezone,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"Invalid input: {e}")
    except Exception as e:
        logger.exception("computation failed")
        raise HTTPException(status_code=500, detail=f"Computation error: {e}")
    return result


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
