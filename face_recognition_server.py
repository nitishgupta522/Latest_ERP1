#!/usr/bin/env python3
"""
Optimized AI-Powered Face Recognition Attendance System
Enhanced server-side Python implementation with Flask API
"""

import os
import cv2
import numpy as np
import face_recognition
import json
import sqlite3
import base64
import asyncio
import aiofiles
from datetime import datetime, timedelta
from flask import Flask, request, jsonify, send_file, g
from flask_cors import CORS
import geopy.distance
import hashlib
import logging
from werkzeug.utils import secure_filename
import threading
import time
from functools import lru_cache, wraps
import pickle
from concurrent.futures import ThreadPoolExecutor
import redis
from typing import Optional, Dict, List, Tuple
import multiprocessing as mp
from dataclasses import dataclass
import warnings
import psutil  # FIX: Added missing import

warnings.filterwarnings('ignore')

# Configure optimized logging
os.makedirs('logs', exist_ok=True)  # FIX: Create logs directory first
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('logs/face_recognition.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

# Optimized Configuration
@dataclass
class Config:
    UPLOAD_FOLDER: str = 'face_data'
    ALLOWED_EXTENSIONS: set = None
    SCHOOL_LOCATION: Dict = None
    CONFIDENCE_THRESHOLD: float = 0.6
    MAX_FACE_ENCODINGS: int = 1000
    REDIS_URL: str = 'redis://localhost:6379/0'
    CACHE_TTL: int = 3600  # 1 hour
    MAX_WORKERS: int = min(4, mp.cpu_count())
    FACE_MODEL: str = 'hog'  # 'hog' is faster than 'cnn'
    
    def __post_init__(self):
        if self.ALLOWED_EXTENSIONS is None:
            self.ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
        if self.SCHOOL_LOCATION is None:
            self.SCHOOL_LOCATION = {
                'latitude': 28.6139,
                'longitude': 77.2090,
                'radius_km': 0.5
            }

config = Config()

# Global variables for optimization
face_encodings_cache = {}
thread_pool = ThreadPoolExecutor(max_workers=config.MAX_WORKERS)
redis_client = None

# Initialize Redis for caching (optional)
def init_redis():
    """Initialize Redis connection for caching"""
    global redis_client
    try:
        import redis
        redis_client = redis.from_url(config.REDIS_URL, decode_responses=True)
        redis_client.ping()
        logger.info("Redis connected successfully")
    except ImportError:
        logger.warning("Redis not installed, using in-memory caching")
        redis_client = None
    except Exception as e:
        logger.warning(f"Redis connection failed: {e}, using in-memory caching")
        redis_client = None

# Ensure directories exist
os.makedirs(config.UPLOAD_FOLDER, exist_ok=True)
os.makedirs('logs', exist_ok=True)
os.makedirs('cache', exist_ok=True)

# Optimized Database Connection Pool
class DatabasePool:
    def __init__(self, db_path='face_attendance.db', pool_size=10):
        self.db_path = db_path
        self.pool_size = pool_size
        self._pool = []
        self._lock = threading.Lock()
        self._init_pool()
    
    def _init_pool(self):
        """Initialize connection pool"""
        for _ in range(self.pool_size):
            conn = sqlite3.connect(self.db_path, check_same_thread=False)
            conn.row_factory = sqlite3.Row
            self._pool.append(conn)
    
    def get_connection(self):
        """Get connection from pool"""
        with self._lock:
            if self._pool:
                return self._pool.pop()
            else:
                # Create new connection if pool is empty
                conn = sqlite3.connect(self.db_path, check_same_thread=False)
                conn.row_factory = sqlite3.Row
                return conn
    
    def return_connection(self, conn):
        """Return connection to pool"""
        with self._lock:
            if len(self._pool) < self.pool_size:
                self._pool.append(conn)
            else:
                conn.close()

db_pool = DatabasePool()

def get_db():
    """Get database connection with automatic cleanup"""
    if 'db' not in g:
        g.db = db_pool.get_connection()
    return g.db

@app.teardown_appcontext
def close_db(error):
    """Return database connection to pool"""
    db = g.pop('db', None)
    if db is not None:
        db_pool.return_connection(db)

# Optimized Database Setup
def init_database():
    """Initialize SQLite database with optimizations"""
    conn = sqlite3.connect('face_attendance.db')
    cursor = conn.cursor()
    
    # Enable WAL mode for better concurrency
    cursor.execute('PRAGMA journal_mode=WAL')
    cursor.execute('PRAGMA synchronous=NORMAL')
    cursor.execute('PRAGMA cache_size=10000')
    cursor.execute('PRAGMA temp_store=MEMORY')
    
    # Students table with indexes
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS students (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            class TEXT NOT NULL,
            section TEXT NOT NULL,
            face_encoding BLOB,
            face_hash TEXT,
            face_image_path TEXT,
            is_active BOOLEAN DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Create indexes for better performance
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_student_id ON students(student_id)')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_class_section ON students(class, section)')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_face_hash ON students(face_hash)')
    
    # Attendance records table with partitioning by date
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS attendance_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT NOT NULL,
            date DATE NOT NULL,
            time TIME NOT NULL,
            status TEXT NOT NULL,
            confidence_score REAL,
            location_lat REAL,
            location_lng REAL,
            distance_from_school REAL,
            image_path TEXT,
            session_id TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (student_id) REFERENCES students (student_id)
        )
    ''')
    
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(date)')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance_records(student_id)')
    cursor.execute('CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_attendance ON attendance_records(student_id, date)')
    
    # Face recognition sessions table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS recognition_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT UNIQUE NOT NULL,
            student_id TEXT,
            status TEXT NOT NULL,
            confidence_score REAL,
            location_verified BOOLEAN,
            processing_time REAL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (student_id) REFERENCES students (student_id)
        )
    ''')
    
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_session_id ON recognition_sessions(session_id)')
    
    # System metrics table for monitoring
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS system_metrics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            metric_name TEXT NOT NULL,
            metric_value REAL NOT NULL,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    conn.commit()
    conn.close()
    logger.info("Optimized database initialized successfully")

# Performance monitoring decorator
def monitor_performance(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        start_time = time.time()
        try:
            result = func(*args, **kwargs)
            execution_time = time.time() - start_time
            
            # Log slow operations
            if execution_time > 1.0:
                logger.warning(f"Slow operation: {func.__name__} took {execution_time:.2f}s")
            
            return result
        except Exception as e:
            execution_time = time.time() - start_time
            logger.error(f"Error in {func.__name__} after {execution_time:.2f}s: {str(e)}")
            raise
    return wrapper

# Optimized utility functions
@lru_cache(maxsize=1000)
def allowed_file(filename: str) -> bool:
    """Check if file extension is allowed (cached)"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in config.ALLOWED_EXTENSIONS

@lru_cache(maxsize=10000)
def calculate_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate distance between coordinates (cached)"""
    coords_1 = (lat1, lon1)
    coords_2 = (lat2, lon2)
    return geopy.distance.geodesic(coords_1, coords_2).kilometers

def verify_location(student_lat: float, student_lng: float) -> Tuple[bool, float]:
    """Verify if student is within school premises"""
    distance = calculate_distance(
        student_lat, student_lng,
        config.SCHOOL_LOCATION['latitude'], 
        config.SCHOOL_LOCATION['longitude']
    )
    return distance <= config.SCHOOL_LOCATION['radius_km'], distance

# Optimized face processing functions
def preprocess_image(image_path: str) -> Optional[np.ndarray]:
    """Preprocess image for faster face detection"""
    try:
        # Use OpenCV for faster loading
        image = cv2.imread(image_path)
        if image is None:
            return None
        
        # Convert BGR to RGB
        image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        
        # Resize image if too large (speeds up processing)
        height, width = image.shape[:2]
        if width > 1000 or height > 1000:
            scale = 1000 / max(width, height)
            new_width = int(width * scale)
            new_height = int(height * scale)
            image = cv2.resize(image, (new_width, new_height), interpolation=cv2.INTER_AREA)
        
        return image
    except Exception as e:
        logger.error(f"Error preprocessing image {image_path}: {str(e)}")
        return None

@monitor_performance
def encode_face_from_image(image_path: str) -> Optional[np.ndarray]:
    """Extract face encoding from image with optimization"""
    try:
        # Check cache first
        if redis_client:
            cache_key = f"face_encoding:{hashlib.md5(image_path.encode()).hexdigest()}"
            cached_encoding = redis_client.get(cache_key)
            if cached_encoding:
                return pickle.loads(base64.b64decode(cached_encoding))
        
        # Preprocess image
        image = preprocess_image(image_path)
        if image is None:
            return None
        
        # Use faster HOG model for face detection
        face_locations = face_recognition.face_locations(image, model=config.FACE_MODEL)
        
        if not face_locations:
            return None
        
        # Get the largest face (most likely the main subject)
        if len(face_locations) > 1:
            areas = [(bottom - top) * (right - left) for top, right, bottom, left in face_locations]
            largest_face_idx = areas.index(max(areas))
            face_locations = [face_locations[largest_face_idx]]
        
        face_encodings = face_recognition.face_encodings(
            image, 
            face_locations, 
            num_jitters=1  # Reduce jitters for speed
        )
        
        if len(face_encodings) > 0:
            encoding = face_encodings[0]
            
            # Cache the result
            if redis_client:
                encoded_data = base64.b64encode(pickle.dumps(encoding)).decode()
                redis_client.setex(cache_key, config.CACHE_TTL, encoded_data)
            
            return encoding
        
        return None
        
    except Exception as e:
        logger.error(f"Error encoding face from {image_path}: {str(e)}")
        return None

def generate_face_hash(face_encoding: np.ndarray) -> str:
    """Generate hash for face encoding for faster lookups"""
    return hashlib.sha256(face_encoding.tobytes()).hexdigest()[:32]

@monitor_performance
def load_all_face_encodings() -> List[Dict]:
    """Load all face encodings with caching"""
    global face_encodings_cache
    
    # Check if cache is still valid (refresh every 5 minutes)
    cache_file = 'cache/face_encodings.pkl'
    cache_valid = (
        os.path.exists(cache_file) and 
        time.time() - os.path.getmtime(cache_file) < 300
    )
    
    if cache_valid and face_encodings_cache:
        return list(face_encodings_cache.values())
    
    # Load from database
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT student_id, name, class, section, face_encoding, face_hash
        FROM students 
        WHERE face_encoding IS NOT NULL AND is_active = 1
    ''')
    
    students = []
    face_encodings_cache = {}
    
    for row in cursor.fetchall():
        student_id, name, class_name, section, encoding_blob, face_hash = row
        if encoding_blob:
            face_encoding = np.frombuffer(encoding_blob, dtype=np.float64)
            student_data = {
                'student_id': student_id,
                'name': name,
                'class': class_name,
                'section': section,
                'face_encoding': face_encoding,
                'face_hash': face_hash
            }
            students.append(student_data)
            face_encodings_cache[student_id] = student_data
    
    # Cache to file
    try:
        with open(cache_file, 'wb') as f:
            pickle.dump(face_encodings_cache, f)
    except Exception as e:
        logger.warning(f"Failed to cache face encodings: {e}")
    
    logger.info(f"Loaded {len(students)} face encodings")
    return students

# API Routes with optimizations

@app.route('/api/register-face', methods=['POST'])
@monitor_performance
def register_face():
    """Register a new student's face with optimization"""
    try:
        if 'image' not in request.files:
            return jsonify({'error': 'No image file provided'}), 400
        
        file = request.files['image']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({'error': 'Invalid file type'}), 400
        
        # Get student data
        student_id = request.form.get('student_id')
        name = request.form.get('name')
        class_name = request.form.get('class')
        section = request.form.get('section')
        
        if not all([student_id, name, class_name, section]):
            return jsonify({'error': 'Missing required student information'}), 400
        
        # Save uploaded file with optimized name
        file_ext = file.filename.rsplit('.', 1)[1].lower()
        filename = f"{student_id}_{int(time.time())}.{file_ext}"
        filepath = os.path.join(config.UPLOAD_FOLDER, filename)
        file.save(filepath)
        
        # Extract face encoding in background
        def process_face_registration():
            face_encoding = encode_face_from_image(filepath)
            
            if face_encoding is None:
                os.remove(filepath)
                return False
            
            # Generate face hash for faster lookups
            face_hash = generate_face_hash(face_encoding)
            
            # Save to database
            conn = get_db()
            cursor = conn.cursor()
            
            cursor.execute('''
                INSERT OR REPLACE INTO students 
                (student_id, name, class, section, face_encoding, face_hash, face_image_path, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ''', (student_id, name, class_name, section, face_encoding.tobytes(), face_hash, filepath))
            
            conn.commit()
            
            # Clear cache
            global face_encodings_cache
            face_encodings_cache = {}
            
            return True
        
        # Process in background thread
        future = thread_pool.submit(process_face_registration)
        result = future.result(timeout=30)  # 30 second timeout
        
        if not result:
            return jsonify({'error': 'No face detected in image'}), 400
        
        logger.info(f"Face registered for student {student_id}")
        return jsonify({
            'success': True,
            'message': 'Face registered successfully',
            'student_id': student_id
        })
        
    except Exception as e:
        logger.error(f"Error registering face: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/recognize-face', methods=['POST'])
@monitor_performance
def recognize_face():
    """Recognize face and mark attendance with optimization"""
    try:
        start_time = time.time()
        
        if 'image' not in request.files:
            return jsonify({'error': 'No image file provided'}), 400
        
        file = request.files['image']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        # Get location data
        student_lat = float(request.form.get('latitude', 0))
        student_lng = float(request.form.get('longitude', 0))
        
        # Verify location
        location_verified, distance = verify_location(student_lat, student_lng)
        
        if not location_verified:
            return jsonify({
                'error': 'Location verification failed',
                'message': f'You are {distance:.2f} km away from school. Please be within {config.SCHOOL_LOCATION["radius_km"]} km to mark attendance.',
                'distance': distance
            }), 400
        
        # Save uploaded image with optimized name
        session_id = hashlib.md5(f"{time.time()}_{student_lat}_{student_lng}".encode()).hexdigest()[:16]
        temp_filename = f"recognition_{session_id}.jpg"
        temp_filepath = os.path.join(config.UPLOAD_FOLDER, temp_filename)
        file.save(temp_filepath)
        
        # Extract face encoding
        unknown_face_encoding = encode_face_from_image(temp_filepath)
        
        if unknown_face_encoding is None:
            os.remove(temp_filepath)
            return jsonify({'error': 'No face detected in image'}), 400
        
        # Load known faces
        known_students = load_all_face_encodings()
        
        if not known_students:
            os.remove(temp_filepath)
            return jsonify({'error': 'No registered faces found'}), 400
        
        # Optimized face comparison using vectorization
        known_encodings = np.array([s['face_encoding'] for s in known_students])
        face_distances = face_recognition.face_distance(known_encodings, unknown_face_encoding)
        
        best_match_index = np.argmin(face_distances)
        best_distance = face_distances[best_match_index]
        best_match = known_students[best_match_index]
        
        # Check confidence threshold
        if best_distance > config.CONFIDENCE_THRESHOLD:
            os.remove(temp_filepath)
            return jsonify({
                'error': 'Face not recognized',
                'message': f'No matching face found (confidence: {(1-best_distance)*100:.1f}%)'
            }), 400
        
        confidence_score = (1 - best_distance) * 100
        
        # FIX: Define student_id from matched student
        student_id = best_match['student_id']
        
        # Check if attendance already marked today (with proper locking)
        today = datetime.now().date()
        conn = get_db()
        cursor = conn.cursor()
        
        # FIX: Proper transaction handling
        cursor.execute('BEGIN IMMEDIATE')
        try:
            cursor.execute('''
                SELECT id FROM attendance_records 
                WHERE student_id = ? AND date = ?
            ''', (student_id, today))
            
            if cursor.fetchone():
                conn.rollback()
                os.remove(temp_filepath)
                return jsonify({
                    'error': 'Attendance already marked',
                    'message': 'You have already marked attendance for today'
                }), 400
            
            # Save attendance record
            now = datetime.now()
            processing_time = time.time() - start_time
            
            cursor.execute('''
                INSERT INTO attendance_records 
                (student_id, date, time, status, confidence_score, 
                 location_lat, location_lng, distance_from_school, image_path, session_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                student_id, today, now.time(), 'present',
                confidence_score, student_lat, student_lng, distance, temp_filepath, session_id
            ))
            
            # Log recognition session
            cursor.execute('''
                INSERT INTO recognition_sessions 
                (session_id, student_id, status, confidence_score, location_verified, processing_time)
                VALUES (?, ?, ?, ?, ?, ?)
            ''', (session_id, student_id, 'success', confidence_score, location_verified, processing_time))
            
            conn.commit()
            
        except Exception as e:
            conn.rollback()
            raise e
        
        logger.info(f"Attendance marked for student {student_id} in {processing_time:.2f}s")
        
        return jsonify({
            'success': True,
            'message': 'Attendance marked successfully',
            'processing_time': round(processing_time, 2),
            'student': {
                'student_id': best_match['student_id'],
                'name': best_match['name'],
                'class': best_match['class'],
                'section': best_match['section']
            },
            'attendance': {
                'date': today.isoformat(),
                'time': now.time().isoformat(),
                'status': 'present',
                'confidence_score': round(confidence_score, 2),
                'location_verified': location_verified,
                'distance_from_school': round(distance, 2),
                'session_id': session_id
            }
        })
        
    except Exception as e:
        logger.error(f"Error recognizing face: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/batch-recognize', methods=['POST'])
@monitor_performance
def batch_recognize():
    """Batch face recognition for multiple students"""
    try:
        if 'images' not in request.files:
            return jsonify({'error': 'No image files provided'}), 400
        
        files = request.files.getlist('images')
        if len(files) > 10:  # Limit batch size
            return jsonify({'error': 'Too many images, maximum 10 allowed'}), 400
        
        results = []
        known_students = load_all_face_encodings()
        
        if not known_students:
            return jsonify({'error': 'No registered faces found'}), 400
        
        known_encodings = np.array([s['face_encoding'] for s in known_students])
        
        for i, file in enumerate(files):
            try:
                # Save temp file
                temp_filename = f"batch_{int(time.time())}_{i}.jpg"
                temp_filepath = os.path.join(config.UPLOAD_FOLDER, temp_filename)
                file.save(temp_filepath)
                
                # Process face
                face_encoding = encode_face_from_image(temp_filepath)
                
                if face_encoding is not None:
                    face_distances = face_recognition.face_distance(known_encodings, face_encoding)
                    best_match_index = np.argmin(face_distances)
                    best_distance = face_distances[best_match_index]
                    
                    if best_distance <= config.CONFIDENCE_THRESHOLD:
                        best_match = known_students[best_match_index]
                        confidence = (1 - best_distance) * 100
                        
                        results.append({
                            'image_index': i,
                            'recognized': True,
                            'student': {
                                'student_id': best_match['student_id'],
                                'name': best_match['name'],
                                'class': best_match['class'],
                                'section': best_match['section']
                            },
                            'confidence_score': round(confidence, 2)
                        })
                    else:
                        results.append({
                            'image_index': i,
                            'recognized': False,
                            'reason': 'Low confidence'
                        })
                else:
                    results.append({
                        'image_index': i,
                        'recognized': False,
                        'reason': 'No face detected'
                    })
                
                os.remove(temp_filepath)
                
            except Exception as e:
                results.append({
                    'image_index': i,
                    'recognized': False,
                    'reason': f'Processing error: {str(e)}'
                })
        
        return jsonify({
            'success': True,
            'results': results,
            'summary': {
                'total_processed': len(files),
                'recognized': len([r for r in results if r['recognized']]),
                'failed': len([r for r in results if not r['recognized']])
            }
        })
        
    except Exception as e:
        logger.error(f"Error in batch recognition: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/class-attendance/<class_name>/<section>', methods=['GET'])
def get_class_attendance(class_name, section):
    """Get attendance for entire class with optimization"""
    try:
        date = request.args.get('date', datetime.now().date().isoformat())
        
        conn = get_db()
        cursor = conn.cursor()
        
        # Get all students in class with their attendance status in one query
        cursor.execute('''
            SELECT s.student_id, s.name, 
                   CASE WHEN ar.student_id IS NOT NULL THEN 1 ELSE 0 END as present,
                   ar.time, ar.confidence_score
            FROM students s
            LEFT JOIN attendance_records ar ON s.student_id = ar.student_id AND ar.date = ?
            WHERE s.class = ? AND s.section = ? AND s.is_active = 1
            ORDER BY s.name
        ''', (date, class_name, section))
        
        class_attendance = []
        present_count = 0
        
        for row in cursor.fetchall():
            student_id, name, present, time, confidence = row
            is_present = bool(present)
            if is_present:
                present_count += 1
            
            class_attendance.append({
                'student_id': student_id,
                'name': name,
                'present': is_present,
                'time': time,
                'confidence_score': confidence
            })
        
        total_students = len(class_attendance)
        attendance_percentage = (present_count / total_students * 100) if total_students > 0 else 0
        
        return jsonify({
            'success': True,
            'class': class_name,
            'section': section,
            'date': date,
            'attendance': class_attendance,
            'summary': {
                'total_students': total_students,
                'present_students': present_count,
                'absent_students': total_students - present_count,
                'attendance_percentage': round(attendance_percentage, 2)
            }
        })
        
    except Exception as e:
        logger.error(f"Error getting class attendance: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/attendance-report', methods=['GET'])
def generate_attendance_report():
    """Generate comprehensive attendance report"""
    try:
        start_date = request.args.get('start_date', (datetime.now() - timedelta(days=30)).date().isoformat())
        end_date = request.args.get('end_date', datetime.now().date().isoformat())
        class_name = request.args.get('class')
        section = request.args.get('section')
        
        conn = get_db()
        cursor = conn.cursor()
        
        # Build dynamic query based on filters
        base_query = '''
            SELECT s.student_id, s.name, s.class, s.section,
                   COUNT(ar.id) as total_days,
                   SUM(CASE WHEN ar.status = 'present' THEN 1 ELSE 0 END) as present_days,
                   AVG(ar.confidence_score) as avg_confidence
            FROM students s
            LEFT JOIN attendance_records ar ON s.student_id = ar.student_id 
                AND ar.date BETWEEN ? AND ?
            WHERE s.is_active = 1
        '''
        
        params = [start_date, end_date]
        
        if class_name:
            base_query += ' AND s.class = ?'
            params.append(class_name)
        
        if section:
            base_query += ' AND s.section = ?'
            params.append(section)
        
        base_query += ' GROUP BY s.student_id, s.name, s.class, s.section ORDER BY s.class, s.section, s.name'
        
        cursor.execute(base_query, params)
        
        report_data = []
        for row in cursor.fetchall():
            student_id, name, cls, sec, total_days, present_days, avg_confidence = row
            attendance_percentage = (present_days / total_days * 100) if total_days > 0 else 0
            
            report_data.append({
                'student_id': student_id,
                'name': name,
                'class': cls,
                'section': sec,
                'total_days': total_days,
                'present_days': present_days,
                'absent_days': total_days - present_days,
                'attendance_percentage': round(attendance_percentage, 2),
                'average_confidence': round(avg_confidence, 2) if avg_confidence else 0
            })
        
        return jsonify({
            'success': True,
            'report': {
                'date_range': {'start': start_date, 'end': end_date},
                'filters': {'class': class_name, 'section': section},
                'data': report_data,
                'summary': {
                    'total_students': len(report_data),
                    'overall_attendance': round(
                        sum(r['attendance_percentage'] for r in report_data) / len(report_data), 2
                    ) if report_data else 0
                }
            }
        })
        
    except Exception as e:
        logger.error(f"Error generating attendance report: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/attendance-history/<student_id>', methods=['GET'])
def get_attendance_history(student_id):
    """Get attendance history for a student"""
    try:
        days = min(int(request.args.get('days', 30)), 365)  # Limit to 1 year max
        
        conn = get_db()
        cursor = conn.cursor()
        
        cursor.execute('''
            SELECT date, time, status, confidence_score, location_lat, location_lng, 
                   distance_from_school, session_id
            FROM attendance_records 
            WHERE student_id = ? AND date >= date('now', '-{} days')
            ORDER BY date DESC, time DESC
            LIMIT 100
        '''.format(days), (student_id,))
        
        records = []
        for row in cursor.fetchall():
            date, time, status, confidence, lat, lng, distance, session_id = row
            records.append({
                'date': date,
                'time': time,
                'status': status,
                'confidence_score': confidence,
                'location': {'lat': lat, 'lng': lng} if lat and lng else None,
                'distance_from_school': distance,
                'session_id': session_id
            })
        
        return jsonify({
            'success': True,
            'student_id': student_id,
            'records': records,
            'total_records': len(records)
        })
        
    except Exception as e:
        logger.error(f"Error getting attendance history: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/attendance-stats/<student_id>', methods=['GET'])
def get_attendance_stats(student_id):
    """Get attendance statistics for a student"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        # Get total days and present days for current month
        current_month = datetime.now().strftime('%Y-%m')
        cursor.execute('''
            SELECT COUNT(*) as total_days,
                   SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_days,
                   AVG(confidence_score) as avg_confidence
            FROM attendance_records 
            WHERE student_id = ? AND date LIKE ?
        ''', (student_id, f"{current_month}%"))
        
        row = cursor.fetchone()
        total_days = row[0] if row[0] else 0
        present_days = row[1] if row[1] else 0
        avg_confidence = row[2] if row[2] else 0
        attendance_percentage = (present_days / total_days * 100) if total_days > 0 else 0
        
        # Get streak information
        cursor.execute('''
            SELECT date, status FROM attendance_records 
            WHERE student_id = ? 
            ORDER BY date DESC 
            LIMIT 30
        ''', (student_id,))
        
        recent_records = cursor.fetchall()
        current_streak = 0
        for date, status in recent_records:
            if status == 'present':
                current_streak += 1
            else:
                break
        
        return jsonify({
            'success': True,
            'student_id': student_id,
            'stats': {
                'total_days': total_days,
                'present_days': present_days,
                'attendance_percentage': round(attendance_percentage, 2),
                'average_confidence': round(avg_confidence, 2) if avg_confidence else 0,
                'current_streak': current_streak,
                'month': current_month
            }
        })
        
    except Exception as e:
        logger.error(f"Error getting attendance stats: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/health', methods=['GET'])
def health_check():
    """Enhanced health check endpoint"""
    try:
        # Check database connection
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT 1')
        db_status = 'healthy'
    except Exception:
        db_status = 'unhealthy'
    
    # Check Redis connection
    redis_status = 'not_configured'
    if redis_client:
        try:
            redis_client.ping()
            redis_status = 'healthy'
        except Exception:
            redis_status = 'unhealthy'
    
    # System metrics
    cpu_percent = psutil.cpu_percent(interval=1)
    memory_percent = psutil.virtual_memory().percent
    disk_percent = psutil.disk_usage('/').percent
    
    return jsonify({
        'status': 'healthy' if db_status == 'healthy' else 'degraded',
        'timestamp': datetime.now().isoformat(),
        'version': '2.0.0',
        'services': {
            'database': db_status,
            'redis': redis_status,
            'face_recognition': 'healthy'
        },
        'system': {
            'cpu_usage': cpu_percent,
            'memory_usage': memory_percent,
            'disk_usage': disk_percent,
            'active_threads': threading.active_count()
        },
        'cache': {
            'face_encodings_loaded': len(face_encodings_cache),
            'function_cache_size': allowed_file.cache_info().currsize
        }
    })

@app.route('/api/school-location', methods=['GET'])
def get_school_location():
    """Get school location configuration"""
    return jsonify({
        'success': True,
        'location': config.SCHOOL_LOCATION
    })

@app.route('/api/update-school-location', methods=['POST'])
def update_school_location():
    """Update school location configuration"""
    try:
        data = request.get_json()
        
        if 'latitude' in data and 'longitude' in data:
            config.SCHOOL_LOCATION['latitude'] = float(data['latitude'])
            config.SCHOOL_LOCATION['longitude'] = float(data['longitude'])
        
        if 'radius_km' in data:
            config.SCHOOL_LOCATION['radius_km'] = float(data['radius_km'])
        
        # Clear location-related caches
        calculate_distance.cache_clear()
        
        return jsonify({
            'success': True,
            'message': 'School location updated successfully',
            'location': config.SCHOOL_LOCATION
        })
        
    except Exception as e:
        logger.error(f"Error updating school location: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/system-stats', methods=['GET'])
def get_system_stats():
    """Get system performance statistics"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        # Database stats
        cursor.execute('SELECT COUNT(*) FROM students WHERE is_active = 1')
        total_students = cursor.fetchone()[0]
        
        cursor.execute('SELECT COUNT(*) FROM students WHERE face_encoding IS NOT NULL AND is_active = 1')
        registered_faces = cursor.fetchone()[0]
        
        cursor.execute('SELECT COUNT(*) FROM attendance_records WHERE date = date("now")')
        today_attendance = cursor.fetchone()[0]
        
        return jsonify({
            'success': True,
            'stats': {
                'total_students': total_students,
                'registered_faces': registered_faces,
                'today_attendance': today_attendance,
                'cache_size': len(face_encodings_cache),
                'active_threads': threading.active_count(),
                'database_path': os.path.abspath('face_attendance.db'),
                'upload_folder': os.path.abspath(config.UPLOAD_FOLDER),
                'redis_connected': redis_client is not None
            }
        })
        
    except Exception as e:
        logger.error(f"Error getting system stats: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/clear-cache', methods=['POST'])
def clear_cache():
    """Clear all caches"""
    try:
        global face_encodings_cache
        face_encodings_cache = {}
        
        # Clear file cache
        cache_file = 'cache/face_encodings.pkl'
        if os.path.exists(cache_file):
            os.remove(cache_file)
        
        # Clear Redis cache
        if redis_client:
            redis_client.flushdb()
        
        # Clear function caches
        allowed_file.cache_clear()
        calculate_distance.cache_clear()
        
        return jsonify({
            'success': True,
            'message': 'All caches cleared successfully'
        })
        
    except Exception as e:
        logger.error(f"Error clearing cache: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

# Cleanup function for old files
def cleanup_old_files():
    """Cleanup old recognition images and logs"""
    try:
        cutoff_date = datetime.now() - timedelta(days=30)
        cutoff_timestamp = cutoff_date.timestamp()
        
        # Clean up old recognition images
        for filename in os.listdir(config.UPLOAD_FOLDER):
            if filename.startswith('recognition_') or filename.startswith('temp_'):
                filepath = os.path.join(config.UPLOAD_FOLDER, filename)
                if os.path.getmtime(filepath) < cutoff_timestamp:
                    try:
                        os.remove(filepath)
                        logger.info(f"Cleaned up old file: {filename}")
                    except Exception as e:
                        logger.warning(f"Failed to clean up {filename}: {e}")
        
        # Clean up old cache files
        cache_dir = 'cache'
        if os.path.exists(cache_dir):
            for filename in os.listdir(cache_dir):
                filepath = os.path.join(cache_dir, filename)
                if os.path.getmtime(filepath) < cutoff_timestamp:
                    try:
                        os.remove(filepath)
                        logger.info(f"Cleaned up old cache file: {filename}")
                    except Exception as e:
                        logger.warning(f"Failed to clean up cache {filename}: {e}")
        
        logger.info("File cleanup completed")
        
    except Exception as e:
        logger.error(f"Error during cleanup: {e}")

# Background task scheduler
def start_background_tasks():
    """Start background maintenance tasks"""
    def background_worker():
        while True:
            try:
                time.sleep(3600)  # Run every hour
                cleanup_old_files()
            except Exception as e:
                logger.error(f"Background task error: {e}")
    
    cleanup_thread = threading.Thread(target=background_worker, daemon=True)
    cleanup_thread.start()
    logger.info("Background tasks started")

# Application factory
def create_app():
    """Create and configure the Flask application"""
    # Initialize Redis
    init_redis()
    
    # Initialize database
    init_database()
    
    # Load face encodings cache on startup
    logger.info("Preloading face encodings...")
    load_all_face_encodings()
    
    # Start background tasks
    start_background_tasks()
    
    logger.info("Face Recognition Attendance Server initialized successfully")
    return app

if __name__ == '__main__':
    # Create the application
    app = create_app()
    
    # Configuration
    host = os.environ.get('HOST', '0.0.0.0')
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('DEBUG', 'False').lower() == 'true'
    
    logger.info(f"Starting optimized server on {host}:{port}")
    logger.info(f"School location: {config.SCHOOL_LOCATION['latitude']}, {config.SCHOOL_LOCATION['longitude']}")
    logger.info(f"Allowed radius: {config.SCHOOL_LOCATION['radius_km']} km")
    logger.info(f"Max workers: {config.MAX_WORKERS}")
    logger.info(f"Face model: {config.FACE_MODEL}")
    
    # Use production WSGI server if available
    try:
        from waitress import serve
        logger.info("Using Waitress WSGI server for better performance")
        serve(app, host=host, port=port, threads=config.MAX_WORKERS*2)
    except ImportError:
        logger.warning("Waitress not available, using Flask development server")
        app.run(host=host, port=port, debug=debug, threaded=True)