// Firebase Configuration (CampusConnect - ERP System)
// Uses compat SDK (global `firebase`) to keep the existing code working.

// Global variables for Firebase services
let auth = null;
let db = null;
let storage = null;

// Initialize Firebase safely
function initializeFirebase() {
    return new Promise((resolve, reject) => {
        if (typeof firebase === 'undefined') {
            const missingSdkError = new Error('Firebase SDK not loaded: Firestore and auth are unavailable.');
            console.error(missingSdkError.message);
            window.firebaseMode = 'disabled';
            window.firebaseReady = false;
            reject(missingSdkError);
            return;
        }

        try {
            const firebaseConfig = {
                apiKey: "AIzaSyD8cUrthFcBhgMw7wAHFQeKs9RlR5ITQ3Y",
                authDomain: "erpsystem-bbe45.firebaseapp.com",
                projectId: "erpsystem-bbe45",
                storageBucket: "erpsystem-bbe45.firebasestorage.app",
                messagingSenderId: "1036508393173",
                appId: "1:1036508393173:web:b31875ba0e24ec11c77c5c",
                measurementId: "G-WH8S8HCLFS"
            };

            // Initialize Firebase (compat)
            if (!firebase.apps.length) {
                firebase.initializeApp(firebaseConfig);
            }

            // Initialize Firebase services
            auth = firebase.auth();
            db = firebase.firestore();
            // Some pages may not load `firebase-storage-compat` => `firebase.storage` can be undefined/non-function.
            storage = (typeof firebase.storage === 'function') ? firebase.storage() : null;

            // Make services globally available
            window.auth = auth;
            window.db = db;
            window.storage = storage;
            window.firebase = firebase;
            window.firebaseMode = 'firestore';
            window.firebaseReady = true;
            window.backendEnabled = true;
            window.currentFirebaseUser = null;
            window.firebaseUserReady = false;

            // Listen for auth state changes and keep a simple global user state.
            auth.onAuthStateChanged(user => {
                window.currentFirebaseUser = user;
                window.firebaseUserReady = true;
                if (user) {
                    console.log('Firebase auth state changed: signed in as', user.uid);
                } else {
                    console.log('Firebase auth state changed: signed out');
                }
            });

            // Development-only Firestore rules for fast local testing.
            // Replace these rules with secure role-based ACLs before production.
            // service cloud.firestore {
            //   match /databases/{database}/documents {
            //     match /{document=**} {
            //       allow read, write: if true;
            //     }
            //   }
            // }

            console.log('Firebase initialized successfully');
            resolve({ auth, db, storage, firebase });
        } catch (error) {
            console.error('Firebase initialization failed:', error);
            window.firebaseMode = 'disabled';
            window.firebaseReady = false;
            reject(error);
        }
    });
}

// Authentication helpers for Firestore access.
async function waitForFirebaseAuthState(timeoutMs = 5000) {
    if (!window.auth) {
        throw new Error('Firebase Auth is not initialized yet.');
    }

    if (window.firebaseUserReady) {
        return window.currentFirebaseUser;
    }

    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            unsubscribe();
            reject(new Error('Timed out waiting for Firebase auth state.'));
        }, timeoutMs);

        const unsubscribe = auth.onAuthStateChanged(user => {
            clearTimeout(timer);
            window.currentFirebaseUser = user;
            window.firebaseUserReady = true;
            unsubscribe();
            resolve(user);
        });
    });
}

async function ensureAuthenticatedUser() {
    if (!window.auth) {
        throw new Error('Firebase Auth is not initialized. Ensure firebase-config.js loaded before Firestore access.');
    }

    const user = await waitForFirebaseAuthState();
    if (!user) {
        throw new Error('Firestore access requires a signed-in user. Please sign in first.');
    }
    return user;
}

window.waitForFirebaseAuthState = waitForFirebaseAuthState;
window.ensureAuthenticatedUser = ensureAuthenticatedUser;

// Try to initialize Firebase, but don't block the app
window.firebaseInitPromise = initializeFirebase().then(() => {
    console.log(`Firebase initialization completed (mode=${window.firebaseMode})`);
    return window.auth;
}).catch(error => {
    console.warn('Firebase initialization failed, backend database access is unavailable.', error);
    window.firebaseMode = 'disabled';
    window.firebaseReady = false;
    return Promise.reject(error);
});

// Database Collections Structure
const COLLECTIONS = {
    USERS: 'users',
    STUDENTS: 'students',
    FACULTY: 'faculty',
    PARENTS: 'parents',
    COURSES: 'courses',
    SUBJECTS: 'subjects',
    ATTENDANCE: 'attendance',
    FEES: 'fees',
    RESULTS: 'results',
    ANNOUNCEMENTS: 'announcements',
    ASSIGNMENTS: 'assignments',
    ASSIGNMENT_SUBMISSIONS: 'assignment_submissions',
    MESSAGES: 'messages',
    NOTIFICATIONS: 'notifications',
    LIBRARY: 'library',
    HOSTEL: 'hostel',
    TRANSPORT: 'transport',
    TIMETABLE: 'timetable',
    EVENTS: 'events'
};

// Sample Data for Development
const SAMPLE_DATA = {
    students: [
        {
            id: 'STU001',
            name: 'Rahul Sharma',
            email: 'rahul@student.school.edu',
            rollNumber: '2024001',
            class: '12',
            section: 'A',
            dateOfBirth: '2006-05-15',
            phoneNumber: '+91-9876543210',
            address: 'Lucknow, UP',
            parentId: 'PAR001',
            admissionDate: '2022-04-01',
            fees: {
                total: 50000,
                paid: 30000,
                pending: 20000
            },
            attendance: {
                present: 180,
                total: 200,
                percentage: 90
            }
        },
        {
            id: 'STU002',
            name: 'Priya Gupta',
            email: 'priya@student.school.edu',
            rollNumber: '2024002',
            class: '11',
            section: 'B',
            dateOfBirth: '2007-08-22',
            phoneNumber: '+91-9876543211',
            address: 'Kanpur, UP',
            parentId: 'PAR002',
            admissionDate: '2023-04-01',
            fees: {
                total: 48000,
                paid: 48000,
                pending: 0
            },
            attendance: {
                present: 195,
                total: 200,
                percentage: 97.5
            }
        }
    ],
    
    faculty: [
        {
            id: 'FAC001',
            name: 'Dr. Amit Kumar',
            email: 'amit@faculty.school.edu',
            employeeId: 'EMP001',
            department: 'Mathematics',
            subjects: ['Mathematics', 'Statistics'],
            qualification: 'PhD in Mathematics',
            experience: 10,
            phoneNumber: '+91-9876543220',
            joiningDate: '2020-06-01',
            classes: ['B.Tech', 'M.Tech']
        },
        {
            id: 'FAC002',
            name: 'Mrs. Sunita Singh',
            email: 'sunita@faculty.school.edu',
            employeeId: 'EMP002',
            department: 'Physics',
            subjects: ['Physics', 'Science'],
            qualification: 'M.Sc. Physics',
            experience: 8,
            phoneNumber: '+91-9876543221',
            joiningDate: '2021-04-01',
            classes: ['B.Tech', 'MBA']
        }
    ],
    
    parents: [
        {
            id: 'PAR001',
            name: 'Mr. Rajesh Sharma',
            email: 'rajesh@parent.school.edu',
            phoneNumber: '+91-9876543230',
            occupation: 'Business',
            studentIds: ['STU001'],
            address: 'Lucknow, UP'
        },
        {
            id: 'PAR002',
            name: 'Mrs. Meera Gupta',
            email: 'meera@parent.school.edu',
            phoneNumber: '+91-9876543231',
            occupation: 'Teacher',
            studentIds: ['STU002'],
            address: 'Kanpur, UP'
        }
    ],
    
    courses: [
        {
            id: 'COU001',
            name: 'Science Stream',
            class: '12',
            subjects: ['Physics', 'Chemistry', 'Mathematics', 'English', 'Computer Science'],
            credits: 100,
            duration: '2 years'
        },
        {
            id: 'COU002',
            name: 'Commerce Stream',
            class: '12',
            subjects: ['Accountancy', 'Business Studies', 'Economics', 'English', 'Mathematics'],
            credits: 100,
            duration: '2 years'
        }
    ],
    
    announcements: [
        {
            id: 'ANN001',
            title: 'Annual Function 2025',
            content: 'The annual function will be held on March 15, 2025. All students are requested to participate.',
            date: '2025-02-01',
            type: 'event',
            priority: 'high',
            targetAudience: ['students', 'parents', 'faculty']
        },
        {
            id: 'ANN002',
            title: 'Exam Schedule Released',
            content: 'The final examination schedule has been released. Please check your respective class sections.',
            date: '2025-01-15',
            type: 'academic',
            priority: 'urgent',
            targetAudience: ['students', 'parents']
        }
    ]
};

// Database helper functions
const DatabaseHelper = {
    // Initialize sample data
    async initializeSampleData() {
        try {
            if (!db) {
                throw new Error('Firestore is not ready. DatabaseHelper.initializeSampleData must run after Firebase initialization.');
            }

            if (window.auth && !window.auth.currentUser) {
                throw new Error('User is not authenticated. Sample data initialization requires login.');
            }

            for (const [collection, data] of Object.entries(SAMPLE_DATA)) {
                for (const item of data) {
                    await db.collection(collection).doc(item.id).set({
                        ...item,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                }
            }
            console.log('Sample data initialized successfully');
        } catch (error) {
            console.error('Error initializing sample data:', error);
            throw error;
        }
    },
    
    // Student operations
    async addStudent(studentData) {
        try {
            const docRef = await db.collection(COLLECTIONS.STUDENTS).add({
                ...studentData,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            return docRef.id;
        } catch (error) {
            throw new Error('Failed to add student: ' + error.message);
        }
    },

    // Registration operations
    async registerUser(userData, role) {
        try {
            // Create user account with Firebase Auth
            const userCredential = await auth.createUserWithEmailAndPassword(
                userData.email, 
                userData.password
            );
            
            const userId = userCredential.user.uid;
            
            // Save user data to appropriate collection
            const collectionName = role === 'student' ? COLLECTIONS.STUDENTS : 
                                 role === 'faculty' ? COLLECTIONS.FACULTY : 
                                 COLLECTIONS.PARENTS;
            
            const docRef = await db.collection(collectionName).doc(userId).set({
                ...userData,
                uid: userId,
                role: role,
                status: 'pending',
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            return userId;
        } catch (error) {
            throw error;
        }
    },

    async checkEmailExists(email) {
        try {
            const students = await db.collection(COLLECTIONS.STUDENTS)
                .where('email', '==', email).get();
            const faculty = await db.collection(COLLECTIONS.FACULTY)
                .where('email', '==', email).get();
            const parents = await db.collection(COLLECTIONS.PARENTS)
                .where('email', '==', email).get();
            
            return !students.empty || !faculty.empty || !parents.empty;
        } catch (error) {
            throw error;
        }
    },
    
    async getStudent(studentId) {
        try {
            const doc = await db.collection(COLLECTIONS.STUDENTS).doc(studentId).get();
            return doc.exists ? { id: doc.id, ...doc.data() } : null;
        } catch (error) {
            throw new Error('Failed to get student: ' + error.message);
        }
    },

    async getParent(parentId) {
        try {
            const doc = await db.collection(COLLECTIONS.PARENTS).doc(parentId).get();
            return doc.exists ? { id: doc.id, ...doc.data() } : null;
        } catch (error) {
            throw new Error('Failed to get parent: ' + error.message);
        }
    },

    async getUserProfile(uid, role) {
        if (!uid || !role) {
            throw new Error('User id and role are required to fetch a profile.');
        }

        const collection =
            role === 'student' ? COLLECTIONS.STUDENTS :
            role === 'faculty' ? COLLECTIONS.FACULTY :
            role === 'parent' ? COLLECTIONS.PARENTS :
            COLLECTIONS.USERS;

        const doc = await db.collection(collection).doc(uid).get();
        return doc.exists ? { id: doc.id, ...doc.data() } : null;
    },

    async getUserProfileByUid(uid) {
        if (!uid) {
            throw new Error('User id is required to fetch a profile by UID.');
        }

        const lookupOrder = [
            { collection: COLLECTIONS.USERS, role: null },
            { collection: COLLECTIONS.STUDENTS, role: 'student' },
            { collection: COLLECTIONS.FACULTY, role: 'faculty' },
            { collection: COLLECTIONS.PARENTS, role: 'parent' }
        ];

        for (const entry of lookupOrder) {
            const doc = await db.collection(entry.collection).doc(uid).get();
            if (doc.exists) {
                const data = doc.data() || {};
                return {
                    id: doc.id,
                    role: data.role || entry.role,
                    ...data
                };
            }
        }

        return null;
    },
    
    async getAllFaculty() {
        try {
            const snapshot = await db.collection(COLLECTIONS.FACULTY).orderBy('name').get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw new Error('Failed to get faculty: ' + error.message);
        }
    },

    async getAllFees() {
        try {
            const snapshot = await db.collection(COLLECTIONS.FEES).orderBy('createdAt', 'desc').get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw new Error('Failed to get fees: ' + error.message);
        }
    },

    async getAllStudents() {
        try {
            const snapshot = await db.collection(COLLECTIONS.STUDENTS).orderBy('name').get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw new Error('Failed to get students: ' + error.message);
        }
    },
    
    // Attendance operations
    async markAttendance(attendanceData) {
        try {
            const docRef = await db.collection(COLLECTIONS.ATTENDANCE).add({
                ...attendanceData,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            return docRef.id;
        } catch (error) {
            throw new Error('Failed to mark attendance: ' + error.message);
        }
    },
    
    async getAttendance(studentId, dateRange) {
        try {
            let query = db.collection(COLLECTIONS.ATTENDANCE)
                .where('studentId', '==', studentId);
                
            if (dateRange && dateRange.start && dateRange.end) {
                query = query.where('date', '>=', dateRange.start)
                           .where('date', '<=', dateRange.end);
            }
            
            const snapshot = await query.orderBy('date', 'desc').get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw new Error('Failed to get attendance: ' + error.message);
        }
    },
    
    // Fee operations
    async addFeeRecord(feeData) {
        try {
            const docRef = await db.collection(COLLECTIONS.FEES).add({
                ...feeData,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            return docRef.id;
        } catch (error) {
            throw new Error('Failed to add fee record: ' + error.message);
        }
    },
    
    async getFeeStatus(studentId) {
        try {
            const snapshot = await db.collection(COLLECTIONS.FEES)
                .where('studentId', '==', studentId)
                .orderBy('createdAt', 'desc')
                .get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw new Error('Failed to get fee status: ' + error.message);
        }
    },
    
    // Result operations
    async addResult(resultData) {
        try {
            const docRef = await db.collection(COLLECTIONS.RESULTS).add({
                ...resultData,
                publishedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            return docRef.id;
        } catch (error) {
            throw new Error('Failed to add result: ' + error.message);
        }
    },
    
    async getResults(studentId, examType) {
        try {
            let query = db.collection(COLLECTIONS.RESULTS)
                .where('studentId', '==', studentId);
                
            if (examType) {
                query = query.where('examType', '==', examType);
            }
            
            const snapshot = await query.orderBy('publishedAt', 'desc').get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw new Error('Failed to get results: ' + error.message);
        }
    },
    
    // Announcement operations
    async addAnnouncement(announcementData) {
        try {
            const docRef = await db.collection(COLLECTIONS.ANNOUNCEMENTS).add({
                ...announcementData,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            return docRef.id;
        } catch (error) {
            throw new Error('Failed to add announcement: ' + error.message);
        }
    },
    
    async getAnnouncements(targetAudience) {
        try {
            let query = db.collection(COLLECTIONS.ANNOUNCEMENTS);
            
            if (targetAudience) {
                query = query.where('targetAudience', 'array-contains', targetAudience);
            }
            
            const snapshot = await query.orderBy('createdAt', 'desc').limit(10).get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw new Error('Failed to get announcements: ' + error.message);
        }
    },

    // Assignment operations
    async createAssignment(assignmentData) {
        try {
            const docRef = await db.collection(COLLECTIONS.ASSIGNMENTS).add({
                ...assignmentData,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            return docRef.id;
        } catch (error) {
            throw new Error('Failed to create assignment: ' + error.message);
        }
    },

    async getAssignments(filters = {}) {
        try {
            let query = db.collection(COLLECTIONS.ASSIGNMENTS);
            
            if (filters.class) {
                query = query.where('class', '==', filters.class);
            }
            if (filters.subject) {
                query = query.where('subject', '==', filters.subject);
            }
            if (filters.facultyId) {
                query = query.where('facultyId', '==', filters.facultyId);
            }
            if (filters.status) {
                query = query.where('status', '==', filters.status);
            }
            
            const snapshot = await query.orderBy('createdAt', 'desc').get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw new Error('Failed to get assignments: ' + error.message);
        }
    },

    async getAssignmentById(assignmentId) {
        try {
            const doc = await db.collection(COLLECTIONS.ASSIGNMENTS).doc(assignmentId).get();
            return doc.exists ? { id: doc.id, ...doc.data() } : null;
        } catch (error) {
            throw new Error('Failed to get assignment: ' + error.message);
        }
    },

    async updateAssignment(assignmentId, updateData) {
        try {
            await db.collection(COLLECTIONS.ASSIGNMENTS).doc(assignmentId).update({
                ...updateData,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (error) {
            throw new Error('Failed to update assignment: ' + error.message);
        }
    },

    async deleteAssignment(assignmentId) {
        try {
            await db.collection(COLLECTIONS.ASSIGNMENTS).doc(assignmentId).delete();
        } catch (error) {
            throw new Error('Failed to delete assignment: ' + error.message);
        }
    },

    // Assignment submission operations
    async submitAssignment(submissionData) {
        try {
            const docRef = await db.collection(COLLECTIONS.ASSIGNMENT_SUBMISSIONS).add({
                ...submissionData,
                submittedAt: firebase.firestore.FieldValue.serverTimestamp(),
                status: 'submitted'
            });
            return docRef.id;
        } catch (error) {
            throw new Error('Failed to submit assignment: ' + error.message);
        }
    },

    async getAssignmentSubmissions(assignmentId) {
        try {
            const snapshot = await db.collection(COLLECTIONS.ASSIGNMENT_SUBMISSIONS)
                .where('assignmentId', '==', assignmentId)
                .orderBy('submittedAt', 'desc')
                .get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw new Error('Failed to get assignment submissions: ' + error.message);
        }
    },

    async getStudentSubmissions(studentId) {
        try {
            const snapshot = await db.collection(COLLECTIONS.ASSIGNMENT_SUBMISSIONS)
                .where('studentId', '==', studentId)
                .orderBy('submittedAt', 'desc')
                .get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw new Error('Failed to get student submissions: ' + error.message);
        }
    },

    async gradeAssignment(submissionId, gradeData) {
        try {
            await db.collection(COLLECTIONS.ASSIGNMENT_SUBMISSIONS).doc(submissionId).update({
                ...gradeData,
                gradedAt: firebase.firestore.FieldValue.serverTimestamp(),
                status: 'graded'
            });
        } catch (error) {
            throw new Error('Failed to grade assignment: ' + error.message);
        }
    },

    // Message operations
    async sendMessage(messageData) {
        try {
            const docRef = await db.collection(COLLECTIONS.MESSAGES).add({
                ...messageData,
                sentAt: firebase.firestore.FieldValue.serverTimestamp(),
                read: false
            });
            return docRef.id;
        } catch (error) {
            throw new Error('Failed to send message: ' + error.message);
        }
    },

    async getMessages(recipientId, recipientType) {
        try {
            const snapshot = await db.collection(COLLECTIONS.MESSAGES)
                .where('recipientId', '==', recipientId)
                .where('recipientType', '==', recipientType)
                .orderBy('sentAt', 'desc')
                .get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw new Error('Failed to get messages: ' + error.message);
        }
    },

    // Notification operations
    async createNotification(notificationData) {
        try {
            const docRef = await db.collection(COLLECTIONS.NOTIFICATIONS).add({
                ...notificationData,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                read: false
            });
            return docRef.id;
        } catch (error) {
            throw new Error('Failed to create notification: ' + error.message);
        }
    },

    async getNotifications(recipientId, recipientType) {
        try {
            const snapshot = await db.collection(COLLECTIONS.NOTIFICATIONS)
                .where('recipientId', '==', recipientId)
                .where('recipientType', '==', recipientType)
                .orderBy('createdAt', 'desc')
                .limit(20)
                .get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw new Error('Failed to get notifications: ' + error.message);
        }
    },

    async markNotificationAsRead(notificationId) {
        try {
            await db.collection(COLLECTIONS.NOTIFICATIONS).doc(notificationId).update({
                read: true,
                readAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (error) {
            throw new Error('Failed to mark notification as read: ' + error.message);
        }
    }
};

// File Storage Helper Functions
const FileStorageHelper = {
    // Upload file to Firebase Storage
    async uploadFile(file, path) {
        try {
            if (!storage) {
                throw new Error('Firebase Storage is not initialized. Ensure `firebase-storage-compat.min.js` is loaded.');
            }
            const storageRef = storage.ref();
            const fileRef = storageRef.child(path);
            const snapshot = await fileRef.put(file);
            const downloadURL = await snapshot.ref.getDownloadURL();
            return {
                url: downloadURL,
                path: path,
                name: file.name,
                size: file.size,
                type: file.type
            };
        } catch (error) {
            throw new Error('Failed to upload file: ' + error.message);
        }
    },

    // Delete file from Firebase Storage
    async deleteFile(path) {
        try {
            if (!storage) {
                throw new Error('Firebase Storage is not initialized. Ensure `firebase-storage-compat.min.js` is loaded.');
            }
            const fileRef = storage.ref().child(path);
            await fileRef.delete();
        } catch (error) {
            throw new Error('Failed to delete file: ' + error.message);
        }
    },

    // Get file download URL
    async getDownloadURL(path) {
        try {
            if (!storage) {
                throw new Error('Firebase Storage is not initialized. Ensure `firebase-storage-compat.min.js` is loaded.');
            }
            const fileRef = storage.ref().child(path);
            return await fileRef.getDownloadURL();
        } catch (error) {
            throw new Error('Failed to get download URL: ' + error.message);
        }
    },

    // Generate unique file path
    generateFilePath(type, originalName, userId) {
        const timestamp = Date.now();
        const extension = originalName.split('.').pop();
        const fileName = `${timestamp}_${originalName.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
        return `${type}/${userId}/${fileName}`;
    }
};

// Real-time listeners
const RealtimeListeners = {
    // Listen to attendance updates
    listenToAttendance(callback) {
        return db.collection(COLLECTIONS.ATTENDANCE)
            .orderBy('timestamp', 'desc')
            .limit(50)
            .onSnapshot(callback);
    },
    
    // Listen to announcements
    listenToAnnouncements(callback) {
        return db.collection(COLLECTIONS.ANNOUNCEMENTS)
            .orderBy('createdAt', 'desc')
            .limit(10)
            .onSnapshot(callback);
    },
    
    // Listen to fee updates
    listenToFeeUpdates(studentId, callback) {
        return db.collection(COLLECTIONS.FEES)
            .where('studentId', '==', studentId)
            .orderBy('createdAt', 'desc')
            .onSnapshot(callback);
    },

    // Listen to assignments
    listenToAssignments(filters, callback) {
        let query = db.collection(COLLECTIONS.ASSIGNMENTS);
        
        if (filters.class) {
            query = query.where('class', '==', filters.class);
        }
        if (filters.subject) {
            query = query.where('subject', '==', filters.subject);
        }
        if (filters.facultyId) {
            query = query.where('facultyId', '==', filters.facultyId);
        }
        
        return query.orderBy('createdAt', 'desc').onSnapshot(callback);
    },

    // Listen to assignment submissions
    listenToAssignmentSubmissions(assignmentId, callback) {
        return db.collection(COLLECTIONS.ASSIGNMENT_SUBMISSIONS)
            .where('assignmentId', '==', assignmentId)
            .orderBy('submittedAt', 'desc')
            .onSnapshot(callback);
    },

    // Listen to results for a student
    listenToResults(studentId, callback) {
        return db.collection(COLLECTIONS.RESULTS)
            .where('studentId', '==', studentId)
            .orderBy('publishedAt', 'desc')
            .limit(10)
            .onSnapshot(callback);
    },

    // Listen to faculty assignment submissions
    listenToAssignmentSubmissionsForFaculty(facultyId, callback) {
        return db.collection(COLLECTIONS.ASSIGNMENT_SUBMISSIONS)
            .where('facultyId', '==', facultyId)
            .orderBy('submittedAt', 'desc')
            .limit(20)
            .onSnapshot(callback);
    },

    // Listen to messages
    listenToMessages(recipientId, recipientType, callback) {
        const BACKEND_API_BASE_URL = window.__BACKEND_API_BASE_URL__ || 'http://localhost:8081';

        let stopped = false;
        const pollIntervalMs = 5000;

        const buildSnapshotLike = (rows) => {
            const docs = (rows || []).map((row) => ({
                id: row.id,
                data: () => {
                    // Return only the document fields (not id)
                    const { id, ...rest } = row;
                    return rest;
                }
            }));
            return { docs };
        };

        const poll = async () => {
            if (stopped) return;
            if (!auth || !auth.currentUser) {
                callback(buildSnapshotLike([]));
                return;
            }
            const token = await auth.currentUser.getIdToken();
            const url = new URL(`${BACKEND_API_BASE_URL}/api/messages`);
            url.searchParams.set('recipientId', recipientId);
            url.searchParams.set('recipientType', recipientType);

            const res = await fetch(url.toString(), {
                method: 'GET',
                headers: { Authorization: `Bearer ${token}` }
            });

            if (!res.ok) throw new Error(`Failed to load messages (HTTP ${res.status})`);
            const rows = await res.json();
            callback(buildSnapshotLike(rows));
        };

        // Initial poll + subsequent polling
        poll().catch((e) => {
            console.error('Polling messages failed:', e);
            callback(buildSnapshotLike([]));
        });

        const interval = setInterval(() => {
            poll().catch((e) => console.error('Polling messages failed:', e));
        }, pollIntervalMs);

        // Return unsubscribe function (used by some dashboards)
        return () => {
            stopped = true;
            clearInterval(interval);
        };
    },

    // Listen to notifications
    listenToNotifications(recipientId, recipientType, callback) {
        return db.collection(COLLECTIONS.NOTIFICATIONS)
            .where('recipientId', '==', recipientId)
            .where('recipientType', '==', recipientType)
            .orderBy('createdAt', 'desc')
            .limit(20)
            .onSnapshot(callback);
    }
};

// -------------------------
// Backend REST adapter
// -------------------------
// Routes DatabaseHelper CRUD/read operations through the Node/Express backend
// (REST API + Firebase Admin). This is the primary migration step away from
// direct Firestore reads/writes in the browser.
(function setupBackendAdapter() {
    const BACKEND_API_BASE_URL = window.__BACKEND_API_BASE_URL__ || 'http://localhost:8081';
    const USE_BACKEND_API = true;

    if (!USE_BACKEND_API || typeof fetch === 'undefined') return;

    async function getIdToken() {
        if (!auth || !auth.currentUser) {
            throw new Error('Authentication is required to call backend APIs.');
        }
        return await auth.currentUser.getIdToken();
    }

    async function backendRequest(method, path, { query, body, authRequired = true } = {}) {
        let url = `${BACKEND_API_BASE_URL}${path}`;
        if (query && typeof query === 'object') {
            const qs = new URLSearchParams();
            for (const [k, v] of Object.entries(query)) {
                if (v === undefined || v === null || v === '') continue;
                qs.set(k, String(v));
            }
            const qstr = qs.toString();
            if (qstr) url += `?${qstr}`;
        }

        const headers = {};
        if (authRequired) {
            const token = await getIdToken();
            headers['Authorization'] = `Bearer ${token}`;
        }

        if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
        }

        const res = await fetch(url, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined
        });

        let data = null;
        try { data = await res.json(); } catch (_) {}

        if (!res.ok) {
            const msg = data?.error || data?.message || `HTTP ${res.status}`;
            const err = new Error(msg);
            err.status = res.status;
            err.payload = data;
            throw err;
        }

        return data;
    }

    // Auth/registration helpers
    DatabaseHelper.checkEmailExists = async (email) => {
        const data = await backendRequest(
            'POST',
            '/api/auth/check-email-exists',
            { authRequired: false, body: { email } }
        );
        return !!data?.exists;
    };

    DatabaseHelper.registerUser = async (userData, role) => {
        // Create user in Firebase Auth (passwords stay client-side; backend only writes profile).
        const userCredential = await auth.createUserWithEmailAndPassword(userData.email, userData.password);
        const userId = userCredential.user.uid;
        const token = await userCredential.user.getIdToken();

        // Never store plaintext passwords in Firestore profile documents.
        const { password: _password, confirmPassword: _confirmPassword, ...profileData } = userData || {};

        await fetch(`${BACKEND_API_BASE_URL}/api/auth/profile`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ uid: userId, role, userData: profileData })
        });

        return userId;
    };

    // Student CRUD
    DatabaseHelper.addStudent = async (studentData) => {
        const data = await backendRequest('POST', '/api/students', { body: studentData });
        return data.id;
    };

    DatabaseHelper.updateStudent = async (studentId, updateData) => {
        await backendRequest('PUT', `/api/students/${encodeURIComponent(studentId)}`, { body: updateData });
    };

    DatabaseHelper.deleteStudent = async (studentId) => {
        await backendRequest('DELETE', `/api/students/${encodeURIComponent(studentId)}`);
    };

    DatabaseHelper.getStudent = async (studentId) => {
        try {
            return await backendRequest('GET', `/api/students/${encodeURIComponent(studentId)}`);
        } catch (e) {
            if (e?.status === 404) return null;
            throw e;
        }
    };

    DatabaseHelper.getAllStudents = async () => {
        return await backendRequest('GET', '/api/students');
    };

    // Faculty CRUD
    DatabaseHelper.getAllFaculty = async () => {
        return await backendRequest('GET', '/api/faculty');
    };

    DatabaseHelper.addFaculty = async (facultyData) => {
        const data = await backendRequest('POST', '/api/faculty', { body: facultyData });
        return data.id;
    };

    DatabaseHelper.updateFaculty = async (facultyId, updateData) => {
        await backendRequest('PUT', `/api/faculty/${encodeURIComponent(facultyId)}`, { body: updateData });
    };

    DatabaseHelper.deleteFaculty = async (facultyId) => {
        await backendRequest('DELETE', `/api/faculty/${encodeURIComponent(facultyId)}`);
    };

    // Fee CRUD
    DatabaseHelper.getAllFees = async () => {
        return await backendRequest('GET', '/api/fees');
    };

    DatabaseHelper.addFeeRecord = async (feeData) => {
        const data = await backendRequest('POST', '/api/fees', { body: feeData });
        return data.id;
    };

    DatabaseHelper.getFeeStatus = async (studentId) => {
        return await backendRequest('GET', '/api/fees', { query: { studentId } });
    };

    // Attendance
    DatabaseHelper.markAttendance = async (attendanceData) => {
        const data = await backendRequest('POST', '/api/attendance/bulk', {
            body: { records: [attendanceData] }
        });
        return Array.isArray(data?.ids) ? data.ids[0] : null;
    };

    DatabaseHelper.getAllAttendance = async () => {
        return await backendRequest('GET', '/api/admin/attendance');
    };

    DatabaseHelper.updateAttendance = async (recordId, updateData) => {
        await backendRequest('PUT', `/api/attendance/${encodeURIComponent(recordId)}`, { body: updateData });
    };

    DatabaseHelper.deleteAttendance = async (recordId) => {
        await backendRequest('DELETE', `/api/attendance/${encodeURIComponent(recordId)}`);
    };

    DatabaseHelper.getAttendance = async (studentId, dateRange) => {
        const query = { studentId };
        if (dateRange && dateRange.start) query.start = dateRange.start;
        if (dateRange && dateRange.end) query.end = dateRange.end;
        return await backendRequest('GET', '/api/attendance', { query });
    };

    // Announcements
    DatabaseHelper.addAnnouncement = async (announcementData) => {
        const data = await backendRequest('POST', '/api/announcements', { body: announcementData });
        return data.id;
    };

    DatabaseHelper.getAnnouncements = async (targetAudience) => {
        return await backendRequest('GET', '/api/announcements', { query: { audience: targetAudience } });
    };

    // Assignments
    DatabaseHelper.createAssignment = async (assignmentData) => {
        const data = await backendRequest('POST', '/api/assignments', { body: assignmentData });
        return data.id;
    };

    DatabaseHelper.getAssignments = async (filters = {}) => {
        const query = {};
        if (filters.class) query.class = filters.class;
        if (filters.subject) query.subject = filters.subject;
        if (filters.facultyId) query.facultyId = filters.facultyId;
        if (filters.status) query.status = filters.status;
        return await backendRequest('GET', '/api/assignments', { query });
    };

    DatabaseHelper.getAssignmentById = async (assignmentId) => {
        try {
            return await backendRequest('GET', `/api/assignments/${encodeURIComponent(assignmentId)}`);
        } catch (e) {
            if (e?.status === 404) return null;
            throw e;
        }
    };

    DatabaseHelper.updateAssignment = async (assignmentId, updateData) => {
        await backendRequest('PUT', `/api/assignments/${encodeURIComponent(assignmentId)}`, { body: updateData });
    };

    DatabaseHelper.deleteAssignment = async (assignmentId) => {
        await backendRequest('DELETE', `/api/assignments/${encodeURIComponent(assignmentId)}`);
    };

    // Assignment submissions
    DatabaseHelper.submitAssignment = async (submissionData) => {
        const data = await backendRequest('POST', '/api/assignment-submissions', { body: submissionData });
        return data.id;
    };

    DatabaseHelper.getAssignmentSubmissions = async (assignmentId) => {
        return await backendRequest('GET', '/api/assignment-submissions', { query: { assignmentId } });
    };

    DatabaseHelper.getStudentSubmissions = async (studentId) => {
        return await backendRequest('GET', `/api/assignment-submissions/student/${encodeURIComponent(studentId)}`);
    };

    DatabaseHelper.gradeAssignment = async (submissionId, gradeData) => {
        await backendRequest('PUT', `/api/assignment-submissions/${encodeURIComponent(submissionId)}/grade`, {
            body: gradeData
        });
    };

    // Messages
    DatabaseHelper.sendMessage = async (messageData) => {
        const data = await backendRequest('POST', '/api/messages', { body: messageData });
        return data.id;
    };

    DatabaseHelper.getMessages = async (recipientId, recipientType) => {
        return await backendRequest('GET', '/api/messages', { query: { recipientId, recipientType } });
    };

    // Note: results/notifications still use direct Firestore for now
    // because backend endpoints are not implemented in this step.
})();

// Initialize DatabaseHelper after Firebase is ready
function initializeDatabaseHelper() {
    // Make collections and helpers globally available
    window.COLLECTIONS = COLLECTIONS;
    window.SAMPLE_DATA = SAMPLE_DATA;
    window.DatabaseHelper = DatabaseHelper;
    window.FileStorageHelper = FileStorageHelper;
    window.RealtimeListeners = RealtimeListeners;
    
    console.log('DatabaseHelper initialized and made available globally');
}

// Export for use in other files
window.db = db;
window.auth = auth;
window.storage = storage;
window.COLLECTIONS = COLLECTIONS;
window.SAMPLE_DATA = SAMPLE_DATA;
window.DatabaseHelper = DatabaseHelper;
window.FileStorageHelper = FileStorageHelper;
window.RealtimeListeners = RealtimeListeners;
window.initializeFirebase = initializeFirebase;
window.initializeDatabaseHelper = initializeDatabaseHelper;

// Initialize sample data on first load (enabled for demo)
if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    // Only initialize sample data in development/demo mode after Firebase is ready.
    window.firebaseInitPromise.then(() => {
        if (!window.auth || typeof window.auth.onAuthStateChanged !== 'function') {
            console.warn('Firebase Auth is not available for sample data initialization.');
            return;
        }

        window.auth.onAuthStateChanged(async user => {
            if (!user) {
                console.log('Sample data initialization delayed until user logs in.');
                return;
            }

            try {
                await DatabaseHelper.initializeSampleData();
                console.log('Demo data initialized successfully');
            } catch (error) {
                console.warn('Failed to initialize demo data:', error.message || error);
            }
        });
    }).catch(error => {
        console.warn('Failed to initialize demo data:', error.message || error);
    });
}