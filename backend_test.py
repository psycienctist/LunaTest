#!/usr/bin/env python3
"""
Comprehensive Backend API Test Suite for Luna Tick Moon Phase App
Tests the /api/moon-data endpoint thoroughly
"""

import requests
import json
import time
from datetime import datetime
from typing import Dict, Any, Optional

# Use the public backend URL from frontend env
API_BASE_URL = "https://lunar-phase-tracker.preview.emergentagent.com/api"
MOON_DATA_ENDPOINT = f"{API_BASE_URL}/moon-data"

class LunaTickAPITester:
    def __init__(self):
        self.passed_tests = 0
        self.failed_tests = 0
        self.test_results = []
        
    def log_test(self, test_name: str, passed: bool, details: str = ""):
        """Log test result"""
        status = "✅ PASS" if passed else "❌ FAIL"
        result = f"{status} | {test_name}"
        if details:
            result += f" | {details}"
        
        self.test_results.append(result)
        print(result)
        
        if passed:
            self.passed_tests += 1
        else:
            self.failed_tests += 1
    
    def validate_moon_response(self, response_data: Dict[str, Any]) -> tuple[bool, str]:
        """Validate moon data response structure and values"""
        required_fields = ["phase", "phase_name", "illumination", "age", "moonrise", "moonset", "timestamp"]
        
        # Check all required fields exist
        for field in required_fields:
            if field not in response_data:
                return False, f"Missing required field: {field}"
        
        # Validate field types and ranges
        try:
            # Phase should be 0-1
            phase = response_data["phase"]
            if not isinstance(phase, (int, float)) or not (0 <= phase <= 1):
                return False, f"Invalid phase value: {phase} (should be 0-1)"
            
            # Illumination should be 0-100
            illumination = response_data["illumination"]
            if not isinstance(illumination, (int, float)) or not (0 <= illumination <= 100):
                return False, f"Invalid illumination value: {illumination} (should be 0-100)"
            
            # Age should be 0-29.53
            age = response_data["age"]
            if not isinstance(age, (int, float)) or not (0 <= age <= 29.53):
                return False, f"Invalid age value: {age} (should be 0-29.53)"
            
            # Phase name should be one of the valid names
            valid_phase_names = [
                "New Moon", "Waxing Crescent", "First Quarter", "Waxing Gibbous",
                "Full Moon", "Waning Gibbous", "Last Quarter", "Waning Crescent"
            ]
            phase_name = response_data["phase_name"]
            if phase_name not in valid_phase_names:
                return False, f"Invalid phase name: {phase_name}"
            
            # Moonrise and moonset should be ISO strings or null
            for time_field in ["moonrise", "moonset"]:
                time_value = response_data[time_field]
                if time_value is not None:
                    try:
                        datetime.fromisoformat(time_value.replace('Z', '+00:00'))
                    except ValueError:
                        return False, f"Invalid {time_field} format: {time_value}"
            
            # Timestamp should be ISO string
            try:
                datetime.fromisoformat(response_data["timestamp"].replace('Z', '+00:00'))
            except ValueError:
                return False, f"Invalid timestamp format: {response_data['timestamp']}"
            
            return True, "Valid response"
            
        except Exception as e:
            return False, f"Validation error: {str(e)}"
    
    def test_valid_coordinates(self, location_name: str, latitude: float, longitude: float):
        """Test API with valid coordinates"""
        test_name = f"Valid coordinates - {location_name} ({latitude}, {longitude})"
        
        try:
            start_time = time.time()
            response = requests.post(
                MOON_DATA_ENDPOINT,
                json={"latitude": latitude, "longitude": longitude},
                headers={"Content-Type": "application/json"},
                timeout=5
            )
            response_time = time.time() - start_time
            
            if response.status_code != 200:
                self.log_test(test_name, False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # Check response time
            if response_time > 2.0:
                self.log_test(test_name, False, f"Response too slow: {response_time:.2f}s")
                return
            
            response_data = response.json()
            is_valid, validation_msg = self.validate_moon_response(response_data)
            
            if is_valid:
                details = f"Phase: {response_data['phase']:.3f}, Illumination: {response_data['illumination']}%, Time: {response_time:.2f}s"
                self.log_test(test_name, True, details)
            else:
                self.log_test(test_name, False, validation_msg)
                
        except requests.exceptions.Timeout:
            self.log_test(test_name, False, "Request timeout")
        except requests.exceptions.ConnectionError:
            self.log_test(test_name, False, "Connection error")
        except Exception as e:
            self.log_test(test_name, False, f"Error: {str(e)}")
    
    def test_invalid_request(self, test_name: str, payload: Optional[Dict], expected_status: int = 422):
        """Test API with invalid requests"""
        try:
            response = requests.post(
                MOON_DATA_ENDPOINT,
                json=payload,
                headers={"Content-Type": "application/json"},
                timeout=5
            )
            
            if response.status_code == expected_status:
                self.log_test(f"Invalid input - {test_name}", True, f"Correctly rejected with HTTP {response.status_code}")
            else:
                self.log_test(f"Invalid input - {test_name}", False, f"Expected HTTP {expected_status}, got {response.status_code}")
                
        except Exception as e:
            self.log_test(f"Invalid input - {test_name}", False, f"Error: {str(e)}")
    
    def run_all_tests(self):
        """Run the complete test suite"""
        print("🌙 Starting Luna Tick Backend API Test Suite")
        print("=" * 60)
        
        # Test 1-5: Valid coordinates from different locations
        test_locations = [
            ("San Francisco", 37.7749, -122.4194),
            ("New York", 40.7128, -74.0060),
            ("London", 51.5074, -0.1278),
            ("Sydney", -33.8688, 151.2093),
            ("Tokyo", 35.6762, 139.6503)
        ]
        
        for location_name, lat, lng in test_locations:
            self.test_valid_coordinates(location_name, lat, lng)
        
        # Test 6-7: Edge cases - polar regions
        self.test_valid_coordinates("North Pole", 90.0, 0.0)
        self.test_valid_coordinates("South Pole", -90.0, 0.0)
        
        # Test 8-11: Invalid inputs
        self.test_invalid_request("Missing latitude", {"longitude": -122.4194})
        self.test_invalid_request("Missing longitude", {"latitude": 37.7749})
        self.test_invalid_request("Latitude out of range", {"latitude": 100.0, "longitude": 0.0})
        self.test_invalid_request("Longitude out of range", {"latitude": 0.0, "longitude": 200.0})
        
        # Additional edge case tests
        self.test_invalid_request("Empty payload", {})
        self.test_invalid_request("Null payload", None, 422)
        
        # Test boundary values
        self.test_valid_coordinates("Latitude boundary +90", 90.0, 0.0)
        self.test_valid_coordinates("Latitude boundary -90", -90.0, 0.0)
        self.test_valid_coordinates("Longitude boundary +180", 0.0, 180.0)
        self.test_valid_coordinates("Longitude boundary -180", 0.0, -180.0)
        
        print("\n" + "=" * 60)
        print("🌙 Test Summary")
        print(f"✅ Passed: {self.passed_tests}")
        print(f"❌ Failed: {self.failed_tests}")
        print(f"📊 Success Rate: {(self.passed_tests / (self.passed_tests + self.failed_tests) * 100):.1f}%")
        
        if self.failed_tests > 0:
            print("\n❌ Failed Tests:")
            for result in self.test_results:
                if "❌ FAIL" in result:
                    print(f"   {result}")
        
        return self.failed_tests == 0

if __name__ == "__main__":
    tester = LunaTickAPITester()
    success = tester.run_all_tests()
    exit(0 if success else 1)