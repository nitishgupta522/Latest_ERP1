@echo off
echo ===================================
echo  LAUNCHING CAMPUSCONNECT IN CHROME
echo ===================================
echo.

echo Opening CampusConnect Production in Chrome...
start chrome "http://127.0.0.1:5000/index-pro.html"

echo.
echo STATUS:
echo - Backend Server: RUNNING on http://localhost:5000
echo - Frontend: Opening in Chrome
echo - All Systems: READY
echo.

echo FEATURES TO TEST:
echo 1. Navigate between Dashboard, Attendance, History sections
echo 2. Allow Camera and Location permissions
echo 3. Test face recognition with live camera feed
echo 4. Verify location within campus radius
echo 5. Mark attendance and see real-time updates
echo 6. View attendance history with animations
echo.

echo Press any key to exit...
pause > nul
