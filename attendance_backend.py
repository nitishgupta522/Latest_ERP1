#!/usr/bin/env python3
"""
AI Attendance System Backend
Handles face recognition, geolocation verification, and database operations
"""

import cv2
import numpy as np
import face_recognition
import json
import sqlite3
from datetime import datetime, timedelta
import hashlib
import os
from flask import Flask, request, jsonify
from flask_cors import CORS
import base64
import io
from PIL import Image

app = Flask(__name__)
CORS(app)

# Configuration
DATABASE_FILE = 'attendance.db'
KNOWN_FACES_DIR = 'known_faces'
ATTENDANCE_IMAGES_DIR = 'attendance_images'
CAMPUS_LOCATION = {'lat': 28.6139, 'lng': 77.2090, 'radius': 500}  # Example: Delhi

# Create directories
os.makedirs(KNOWN_FACES_DIR, exist_ok=True)
os.makedirs(ATTENDANCE_IMAGES_DIR, exist_ok=True)

class AttendanceSystem:
    def __init__(self):
        self.known_face_encodings = []
        self.known_face_names = []
        self.initialize_database()
        self.load_known_faces()
    
    def initialize_database(self):
        """Initialize SQLite database with required tables"""
        conn = sqlite3.connect(DATABASE_FILE)
        cursor = conn.cursor()
        
        # Students table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS students (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT UNIQUE,
                course TEXT,
                semester TEXT,
                face_encoding_path TEXT,
                registered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        # Attendance table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS attendance (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id TEXT,
                date TEXT NOT NULL,
                time TEXT NOT NULL,
                location_lat REAL,
                location_lng REAL,
                status TEXT DEFAULT 'present',
                method TEXT DEFAULT 'face_recognition',
                verified BOOLEAN DEFAULT 0,
                image_path TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (student_id) REFERENCES students (id)
            )
        ''')
        
        # Locations table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS locations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                radius INTEGER DEFAULT 500,
                is_active BOOLEAN DEFAULT 1
            )
        ''')
        
        # Insert default campus location
        cursor.execute('''
            INSERT OR IGNORE INTO locations (name, latitude, longitude, radius)
            VALUES (?, ?, ?, ?)
        ''', ('Main Campus', CAMPUS_LOCATION['lat'], CAMPUS_LOCATION['lng'], CAMPUS_LOCATION['radius']))
        
        conn.commit()
        conn.close()
        print("Database initialized successfully")
    
    def load_known_faces(self):
        """Load known face encodings from database"""
        conn = sqlite3.connect(DATABASE_FILE)
        cursor = conn.cursor()
        
        cursor.execute('SELECT id, name, face_encoding_path FROM students WHERE face_encoding_path IS NOT NULL')
        students = cursor.fetchall()
        
        for student_id, name, encoding_path in students:
            if os.path.exists(encoding_path):
                try:
                    # Load face encoding
                    with open(encoding_path, 'rb') as f:
                        encoding = np.load(f)
                    self.known_face_encodings.append(encoding)
                    self.known_face_names.append(f"{name} ({student_id})")
                except Exception as e:
                    print(f"Error loading face encoding for {name}: {e}")
        
        conn.close()
        print(f"Loaded {len(self.known_face_encodings)} known faces")
    
    def register_student_face(self, student_id, name, image_data):
        """Register a new student face"""
        try:
            # Decode base64 image
            image_data = base64.b64decode(image_data.split(',')[1])
            image = Image.open(io.BytesIO(image_data))
            image = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
            
            # Find face locations and encodings
            face_locations = face_recognition.face_locations(image)
            
            if len(face_locations) == 0:
                return {"success": False, "error": "No face detected in the image"}
            
            if len(face_locations) > 1:
                return {"success": False, "error": "Multiple faces detected. Please provide an image with only one face."}
            
            # Get face encoding
            face_encodings = face_recognition.face_encodings(image, face_locations)
            
            if len(face_encodings) == 0:
                return {"success": False, "error": "Could not generate face encoding"}
            
            face_encoding = face_encodings[0]
            
            # Save face encoding
            encoding_filename = f"{student_id}_{hashlib.md5(name.encode()).hexdigest()[:8]}.npy"
            encoding_path = os.path.join(KNOWN_FACES_DIR, encoding_filename)
            np.save(encoding_path, face_encoding)
            
            # Save to database
            conn = sqlite3.connect(DATABASE_FILE)
            cursor = conn.cursor()
            
            cursor.execute('''
                INSERT OR REPLACE INTO students (id, name, face_encoding_path)
                VALUES (?, ?, ?)
            ''', (student_id, name, encoding_path))
            
            conn.commit()
            conn.close()
            
            # Reload known faces
            self.load_known_faces()
            
            return {"success": True, "message": "Face registered successfully"}
            
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    def recognize_face(self, image_data):
        """Recognize face from image data"""
        try:
            # Decode base64 image
            image_data = base64.b64decode(image_data.split(',')[1])
            image = Image.open(io.BytesIO(image_data))
            image = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
            
            # Find face locations and encodings
            face_locations = face_recognition.face_locations(image)
            
            if len(face_locations) == 0:
                return {"success": False, "error": "No face detected"}
            
            # Get face encodings
            face_encodings = face_recognition.face_encodings(image, face_locations)
            
            if len(face_encodings) == 0:
                return {"success": False, "error": "Could not generate face encoding"}
            
            # Compare with known faces
            results = []
            for face_encoding in face_encodings:
                matches = face_recognition.compare_faces(self.known_face_encodings, face_encoding, tolerance=0.6)
                
                if True in matches:
                    first_match_index = matches.index(True)
                    name = self.known_face_names[first_match_index]
                    
                    # Extract student ID from name
                    student_id = name.split('(')[-1].replace(')', '')
                    student_name = name.split('(')[0].strip()
                    
                    # Calculate confidence
                    face_distances = face_recognition.face_distance(self.known_face_encodings, face_encoding)
                    confidence = 1 - face_distances[first_match_index]
                    
                    results.append({
                        "success": True,
                        "student_id": student_id,
                        "student_name": student_name,
                        "confidence": float(confidence),
                        "face_location": face_locations[0]
                    })
                else:
                    results.append({"success": False, "error": "Face not recognized"})
            
            return results[0] if results else {"success": False, "error": "No matching face found"}
            
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    def verify_location(self, lat, lng):
        """Verify if location is within campus radius"""
        try:
            # Calculate distance from campus
            distance = self.calculate_distance(
                lat, lng, 
                CAMPUS_LOCATION['lat'], 
                CAMPUS_LOCATION['lng']
            )
            
            is_within_radius = distance <= CAMPUS_LOCATION['radius']
            
            return {
                "success": True,
                "is_within_campus": is_within_radius,
                "distance": distance,
                "campus_location": CAMPUS_LOCATION
            }
            
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    def calculate_distance(self, lat1, lon1, lat2, lon2):
        """Calculate distance between two coordinates in meters"""
        from math import radians, cos, sin, asin, sqrt
        
        # Convert latitude and longitude to radians
        lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
        
        # Haversine formula
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
        c = 2 * asin(sqrt(a))
        
        # Radius of Earth in meters
        r = 6371e3
        return c * r
    
    def mark_attendance(self, student_id, lat, lng, image_data):
        """Mark attendance for a student"""
        try:
            # Verify location first
            location_result = self.verify_location(lat, lng)
            if not location_result["success"]:
                return {"success": False, "error": "Location verification failed"}
            
            if not location_result["is_within_campus"]:
                return {"success": False, "error": f"Outside campus radius. Distance: {location_result['distance']:.0f}m"}
            
            # Check if already marked today
            conn = sqlite3.connect(DATABASE_FILE)
            cursor = conn.cursor()
            
            today = datetime.now().strftime('%Y-%m-%d')
            cursor.execute('''
                SELECT COUNT(*) FROM attendance 
                WHERE student_id = ? AND date = ?
            ''', (student_id, today))
            
            already_marked = cursor.fetchone()[0] > 0
            
            if already_marked:
                conn.close()
                return {"success": False, "error": "Attendance already marked for today"}
            
            # Save attendance image
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
            image_filename = f"{student_id}_{timestamp}.jpg"
            image_path = os.path.join(ATTENDANCE_IMAGES_DIR, image_filename)
            
            # Save image
            image_bytes = base64.b64decode(image_data.split(',')[1])
            with open(image_path, 'wb') as f:
                f.write(image_bytes)
            
            # Determine attendance status based on time
            current_time = datetime.now().time()
            morning_cutoff = datetime.strptime('09:30', '%H:%M').time()
            
            status = 'present' if current_time <= morning_cutoff else 'late'
            
            # Insert attendance record
            cursor.execute('''
                INSERT INTO attendance 
                (student_id, date, time, location_lat, location_lng, status, method, verified, image_path)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                student_id,
                today,
                datetime.now().strftime('%H:%M:%S'),
                lat,
                lng,
                status,
                'face_recognition',
                True,
                image_path
            ))
            
            conn.commit()
            conn.close()
            
            return {
                "success": True,
                "message": f"Attendance marked as {status}",
                "status": status,
                "time": datetime.now().strftime('%H:%M:%S'),
                "location_verified": True,
                "distance_from_campus": location_result['distance']
            }
            
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    def get_attendance_history(self, student_id, limit=10):
        """Get attendance history for a student"""
        try:
            conn = sqlite3.connect(DATABASE_FILE)
            cursor = conn.cursor()
            
            cursor.execute('''
                SELECT date, time, status, verified, method, location_lat, location_lng
                FROM attendance 
                WHERE student_id = ?
                ORDER BY date DESC, time DESC
                LIMIT ?
            ''', (student_id, limit))
            
            records = cursor.fetchall()
            conn.close()
            
            history = []
            for record in records:
                history.append({
                    "date": record[0],
                    "time": record[1],
                    "status": record[2],
                    "verified": bool(record[3]),
                    "method": record[4],
                    "location": {"lat": record[5], "lng": record[6]}
                })
            
            return {"success": True, "history": history}
            
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    def get_student_stats(self, student_id):
        """Get attendance statistics for a student"""
        try:
            conn = sqlite3.connect(DATABASE_FILE)
            cursor = conn.cursor()
            
            # Get total attendance records
            cursor.execute('''
                SELECT 
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present,
                    SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late,
                    SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent
                FROM attendance 
                WHERE student_id = ?
            ''', (student_id,))
            
            stats = cursor.fetchone()
            conn.close()
            
            total, present, late, absent = stats
            
            if total == 0:
                return {"success": True, "stats": {
                    "total": 0,
                    "present": 0,
                    "late": 0,
                    "absent": 0,
                    "attendance_rate": 0
                }}
            
            attendance_rate = ((present + late) / total) * 100
            
            return {"success": True, "stats": {
                "total": total,
                "present": present,
                "late": late,
                "absent": absent,
                "attendance_rate": round(attendance_rate, 2)
            }}
            
        except Exception as e:
            return {"success": False, "error": str(e)}

# Initialize attendance system
attendance_system = AttendanceSystem()

# API Routes
@app.route('/api/register-face', methods=['POST'])
def register_face():
    """Register a new student face"""
    data = request.json
    student_id = data.get('student_id')
    name = data.get('name')
    image_data = data.get('image')
    
    if not all([student_id, name, image_data]):
        return jsonify({"success": False, "error": "Missing required fields"})
    
    result = attendance_system.register_student_face(student_id, name, image_data)
    return jsonify(result)

@app.route('/api/recognize-face', methods=['POST'])
def recognize_face():
    """Recognize face from image"""
    data = request.json
    image_data = data.get('image')
    
    if not image_data:
        return jsonify({"success": False, "error": "No image provided"})
    
    result = attendance_system.recognize_face(image_data)
    return jsonify(result)

@app.route('/api/verify-location', methods=['POST'])
def verify_location():
    """Verify if location is within campus"""
    data = request.json
    lat = data.get('lat')
    lng = data.get('lng')
    
    if lat is None or lng is None:
        return jsonify({"success": False, "error": "Location coordinates required"})
    
    result = attendance_system.verify_location(float(lat), float(lng))
    return jsonify(result)

@app.route('/api/mark-attendance', methods=['POST'])
def mark_attendance():
    """Mark attendance with face recognition and location verification"""
    data = request.json
    student_id = data.get('student_id')
    lat = data.get('lat')
    lng = data.get('lng')
    image_data = data.get('image')
    
    if not all([student_id, lat, lng, image_data]):
        return jsonify({"success": False, "error": "Missing required fields"})
    
    result = attendance_system.mark_attendance(student_id, float(lat), float(lng), image_data)
    return jsonify(result)

@app.route('/api/attendance-history/<student_id>', methods=['GET'])
def get_attendance_history(student_id):
    """Get attendance history for a student"""
    limit = request.args.get('limit', 10, type=int)
    result = attendance_system.get_attendance_history(student_id, limit)
    return jsonify(result)

@app.route('/api/student-stats/<student_id>', methods=['GET'])
def get_student_stats(student_id):
    """Get attendance statistics for a student"""
    result = attendance_system.get_student_stats(student_id)
    return jsonify(result)

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        "success": True,
        "message": "AI Attendance System is running",
        "known_faces": len(attendance_system.known_face_encodings),
        "campus_location": CAMPUS_LOCATION
    })

if __name__ == '__main__':
    print("Starting AI Attendance System Backend...")
    print(f"Database: {DATABASE_FILE}")
    print(f"Known faces directory: {KNOWN_FACES_DIR}")
    print(f"Attendance images directory: {ATTENDANCE_IMAGES_DIR}")
    print(f"Campus location: {CAMPUS_LOCATION}")
    print("\nAPI Endpoints:")
    print("  POST /api/register-face - Register student face")
    print("  POST /api/recognize-face - Recognize face")
    print("  POST /api/verify-location - Verify location")
    print("  POST /api/mark-attendance - Mark attendance")
    print("  GET  /api/attendance-history/<student_id> - Get history")
    print("  GET  /api/student-stats/<student_id> - Get stats")
    print("  GET  /api/health - Health check")
    
    app.run(host='0.0.0.0', port=5000, debug=True)
