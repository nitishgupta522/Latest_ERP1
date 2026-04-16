# CampusConnect - Quick Setup Guide

## 🚀 Quick Start

### Option 1: Web Only (Fastest)
1. Open `index.html` in your browser
2. Use demo credentials:
   - Admin: admin / AdminDemo!A7f$1
   - Faculty: faculty / FacultyDemo#K9x@3
   - Student: student / StudentDemo%Q4z&8
   - Parent: parent / ParentDemo^M2p*6

### Option 2: Full Setup (with AI Features)
1. **Install Python 3.7+**
2. **Run setup script:**
   ```bash
   # Windows
   .\setup_and_run.ps1
   
   # Or manually:
   python -m venv .venv
   .\.venv\Scripts\activate
   pip install -r requirements.txt
   python start_backend.py
   ```
3. **Open web interface:** http://localhost:5000

## 🔧 Requirements

- Python 3.7+ (for AI features)
- Modern web browser
- Internet connection (for Firebase)

## 📁 Project Structure

```
CAMPUSCONNECT/
├── index.html              # Main landing page
├── admin-dashboard.html     # Admin portal
├── faculty-dashboard.html   # Faculty portal  
├── student-dashboard.html   # Student portal
├── parent-dashboard.html    # Parent portal
├── styles.css              # Main styles
├── dashboard-styles.css    # Dashboard styles
├── main.js                 # Core logic
├── firebase-config.js      # Database setup
├── face_recognition_server.py  # AI backend
└── requirements.txt        # Python packages
```

## 🎯 Key Features

- **Multi-Role Access:** Admin, Faculty, Student, Parent
- **AI Attendance:** Face recognition system
- **Real-time Updates:** Live data sync
- **Offline Mode:** Works without internet
- **Responsive Design:** Mobile-friendly

## 🐛 Troubleshooting

**Firebase Issues:**
- System auto-falls back to localStorage
- Features work in demo mode

**Python Backend Issues:**
- Check Python version: `python --version`
- Install missing packages: `pip install -r requirements.txt`

**Module Loading Errors:**
- System continues without failed modules
- Check browser console for details

## 📞 Support

Check console logs for errors. Most issues auto-resolve with fallbacks.

---

**Ready in 2 minutes!** 🎉
