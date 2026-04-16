#!/usr/bin/env python3
"""
Simple Backend Test - Minimal version to check if server starts
"""

from flask import Flask, jsonify
from flask_cors import CORS
import sqlite3
import os

app = Flask(__name__)
CORS(app)

# Create a simple database
def create_simple_db():
    conn = sqlite3.connect('test_attendance.db')
    cursor = conn.cursor()
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS students (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS attendance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT,
            date TEXT,
            time TEXT,
            status TEXT
        )
    ''')
    
    # Add test student
    cursor.execute('INSERT OR IGNORE INTO students (id, name) VALUES (?, ?)', ('STU001', 'Test Student'))
    
    conn.commit()
    conn.close()
    print("Simple database created")

@app.route('/')
def home():
    return jsonify({
        "success": True,
        "message": "Simple Attendance Backend is running",
        "version": "1.0.0"
    })

@app.route('/api/health')
def health():
    return jsonify({
        "success": True,
        "message": "Backend is healthy",
        "database": "SQLite",
        "test_student": "STU001"
    })

@app.route('/api/test-location', methods=['POST'])
def test_location():
    from flask import request
    import json
    
    try:
        data = json.loads(request.data) if request.data else {}
    except:
        data = {}
    
    lat = data.get('lat', 0)
    lng = data.get('lng', 0)
    
    # Simple distance calculation (demo campus location)
    campus_lat, campus_lng = 28.6139, 77.2090
    distance = ((lat - campus_lat) ** 2 + (lng - campus_lng) ** 2) ** 0.5 * 111000  # Rough conversion to meters
    
    return jsonify({
        "success": True,
        "is_within_campus": distance <= 500,
        "distance": distance,
        "message": f"Distance from campus: {distance:.0f}m"
    })

@app.route('/api/test-face', methods=['POST'])
def test_face():
    from flask import request
    # Simple face test - always succeeds for demo
    return jsonify({
        "success": True,
        "student_id": "STU001",
        "student_name": "Test Student",
        "confidence": 0.95,
        "message": "Face recognition simulated"
    })

@app.route('/api/test-attendance', methods=['POST'])
def test_attendance():
    from flask import request
    import json
    from datetime import datetime
    
    try:
        data = json.loads(request.data) if request.data else {}
    except:
        data = {}
    
    # Save to database
    conn = sqlite3.connect('test_attendance.db')
    cursor = conn.cursor()
    
    cursor.execute('''
        INSERT INTO attendance (student_id, date, time, status)
        VALUES (?, ?, ?, ?)
    ''', (
        data.get('student_id', 'STU001'),
        datetime.now().strftime('%Y-%m-%d'),
        datetime.now().strftime('%H:%M:%S'),
        'present'
    ))
    
    conn.commit()
    conn.close()
    
    return jsonify({
        "success": True,
        "message": "Attendance marked successfully",
        "status": "present",
        "time": datetime.now().strftime('%H:%M:%S')
    })

if __name__ == '__main__':
    print("Starting Simple Backend Test...")
    print("=" * 50)
    
    # Create database
    create_simple_db()
    
    print("Starting server on http://localhost:5000")
    print("Test endpoints:")
    print("   GET  /api/health - Health check")
    print("   POST /api/test-location - Test location")
    print("   POST /api/test-face - Test face recognition")
    print("   POST /api/test-attendance - Test attendance")
    print("=" * 50)
    print("Open test-attendance-simple.html to test")
    print("Press Ctrl+C to stop server")
    
    try:
        app.run(host='0.0.0.0', port=5000, debug=False)
    except KeyboardInterrupt:
        print("\nServer stopped")
