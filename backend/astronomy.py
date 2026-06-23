"""Astronomy computations using PyEphem.

All ephem computations are done in UTC. Inputs come in as a local naive datetime
plus an IANA timezone; outputs are converted back to the observer's local clock.
"""
import math
from datetime import datetime, timedelta, timezone as dt_timezone
from zoneinfo import ZoneInfo

import ephem

# Body name -> ephem class
PLANET_BODIES = {
    "Mercury": ephem.Mercury,
    "Venus": ephem.Venus,
    "Mars": ephem.Mars,
    "Jupiter": ephem.Jupiter,
    "Saturn": ephem.Saturn,
    "Uranus": ephem.Uranus,
    "Neptune": ephem.Neptune,
    "Pluto": ephem.Pluto,
}

ALL_BODIES = {"Sun": ephem.Sun, "Moon": ephem.Moon, **PLANET_BODIES}


def _ephem_date_to_local(ed, tz: ZoneInfo) -> datetime:
    """Convert an ephem.Date (UTC) to a tz-aware local datetime."""
    dt_utc = ed.datetime().replace(tzinfo=dt_timezone.utc)
    return dt_utc.astimezone(tz)


def _fmt_time(local_dt: datetime, ref_date) -> dict:
    """Format a local datetime, flagging if it's not on the reference date."""
    same_day = local_dt.date() == ref_date
    label = local_dt.strftime("%H:%M")
    if not same_day:
        label = local_dt.strftime("%H:%M (%b %d)")
    return {"time": label, "iso": local_dt.isoformat(), "next_day": not same_day}


def _make_observer(lat: float, lon: float, elevation: float, when_utc: datetime) -> ephem.Observer:
    obs = ephem.Observer()
    obs.lat = str(lat)
    obs.lon = str(lon)
    obs.elevation = elevation
    obs.date = ephem.Date(when_utc.replace(tzinfo=None))
    return obs


def _rise_set_transit(obs: ephem.Observer, body_cls, start_utc: datetime, tz: ZoneInfo, ref_date):
    """Compute next rising/transit/setting after the start of the observer's day."""
    result = {"rise": None, "transit": None, "set": None, "status": "normal"}
    body = body_cls()
    probe = ephem.Observer()
    probe.lat = obs.lat
    probe.lon = obs.lon
    probe.elevation = obs.elevation
    probe.date = ephem.Date(start_utc.replace(tzinfo=None))

    for key, fn in (("rise", probe.next_rising), ("transit", probe.next_transit), ("set", probe.next_setting)):
        try:
            ed = fn(body)
            result[key] = _fmt_time(_ephem_date_to_local(ed, tz), ref_date)
        except ephem.AlwaysUpError:
            result["status"] = "circumpolar"  # never sets
        except ephem.NeverUpError:
            result["status"] = "never_rises"
        except Exception:
            pass
    return result


def _body_position(body_cls, obs: ephem.Observer) -> dict:
    body = body_cls()
    body.compute(obs)
    return {
        "altitude": round(math.degrees(float(body.alt)), 2),
        "azimuth": round(math.degrees(float(body.az)), 2),
        "ra": str(body.ra),
        "dec": str(body.dec),
        "magnitude": round(float(body.mag), 2) if hasattr(body, "mag") else None,
        "constellation": ephem.constellation(body)[1],
        "above_horizon": math.degrees(float(body.alt)) > 0,
    }


def _moon_info(obs: ephem.Observer, when_utc: datetime) -> dict:
    moon = ephem.Moon()
    moon.compute(obs)
    illumination = round(float(moon.phase), 1)  # percent illuminated

    edate = ephem.Date(when_utc.replace(tzinfo=None))
    prev_new = ephem.previous_new_moon(edate)
    next_new = ephem.next_new_moon(edate)
    lunation = float(next_new) - float(prev_new)
    age_days = float(edate) - float(prev_new)
    frac = age_days / lunation if lunation else 0

    if frac < 0.02 or frac > 0.98:
        phase_name = "New Moon"
    elif frac < 0.23:
        phase_name = "Waxing Crescent"
    elif frac < 0.27:
        phase_name = "First Quarter"
    elif frac < 0.48:
        phase_name = "Waxing Gibbous"
    elif frac < 0.52:
        phase_name = "Full Moon"
    elif frac < 0.73:
        phase_name = "Waning Gibbous"
    elif frac < 0.77:
        phase_name = "Last Quarter"
    else:
        phase_name = "Waning Crescent"

    return {
        "illumination": illumination,
        "phase_name": phase_name,
        "age_days": round(age_days, 1),
        "cycle_fraction": round(frac, 4),
        "waxing": frac < 0.5,
    }


def compute_observation(lat: float, lon: float, elevation: float, local_dt_str: str, tz_name: str):
    """Main computation. local_dt_str is an ISO local datetime (no tz)."""
    tz = ZoneInfo(tz_name)
    local_dt = datetime.fromisoformat(local_dt_str)
    if local_dt.tzinfo is None:
        local_dt = local_dt.replace(tzinfo=tz)
    when_utc = local_dt.astimezone(dt_timezone.utc)

    # Start of the observer's local day, in UTC, for rise/set search.
    day_start_local = local_dt.replace(hour=0, minute=0, second=0, microsecond=0)
    day_start_utc = day_start_local.astimezone(dt_timezone.utc)
    ref_date = local_dt.date()

    obs = _make_observer(lat, lon, elevation, when_utc)

    def build(name, body_cls, include_mag=True):
        pos = _body_position(body_cls, obs)
        rst = _rise_set_transit(obs, body_cls, day_start_utc, tz, ref_date)
        entry = {"name": name, **pos, **rst}
        if not include_mag:
            entry.pop("magnitude", None)
        return entry

    sun = build("Sun", ephem.Sun, include_mag=False)
    moon = build("Moon", ephem.Moon)
    moon.update(_moon_info(obs, when_utc))

    planets = [build(name, cls) for name, cls in PLANET_BODIES.items()]

    altitude_curve = _altitude_curve(lat, lon, elevation, day_start_utc, tz)

    return {
        "observer": {
            "latitude": lat,
            "longitude": lon,
            "elevation": elevation,
            "timezone": tz_name,
            "datetime_local": local_dt.isoformat(),
            "datetime_utc": when_utc.isoformat(),
        },
        "sun": sun,
        "moon": moon,
        "planets": planets,
        "altitude_curve": altitude_curve,
    }


def _altitude_curve(lat, lon, elevation, day_start_utc: datetime, tz: ZoneInfo, step_minutes=30):
    """Altitude (deg) of each body sampled across the observer's local day."""
    bodies = {name: cls() for name, cls in ALL_BODIES.items()}
    obs = ephem.Observer()
    obs.lat = str(lat)
    obs.lon = str(lon)
    obs.elevation = elevation

    times = []
    series = {name: [] for name in ALL_BODIES}
    steps = int(24 * 60 / step_minutes) + 1
    for i in range(steps):
        moment_utc = day_start_utc + timedelta(minutes=i * step_minutes)
        obs.date = ephem.Date(moment_utc.replace(tzinfo=None))
        local_label = moment_utc.astimezone(tz).strftime("%H:%M")
        times.append(local_label)
        for name, body in bodies.items():
            body.compute(obs)
            series[name].append(round(math.degrees(float(body.alt)), 2))

    return {"times": times, "series": series, "step_minutes": step_minutes}
