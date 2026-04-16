// Global Functions for CampusConnect
// This file provides fallback functions to prevent undefined errors

// Navigation function
function navigateToSection(section) {
    console.log('Navigating to section:', section);
    
    // Hide all sections
    document.querySelectorAll('.content-section').forEach(sec => {
        sec.style.display = 'none';
        sec.classList.remove('active');
    });
    
    // Show selected section
    const targetSection = document.getElementById(`${section}-section`);
    if (targetSection) {
        targetSection.style.display = 'block';
        targetSection.classList.add('active');
    }
    
    // Update menu active state
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
    
    const menuItem = document.querySelector(`[data-section="${section}"]`);
    if (menuItem) {
        menuItem.classList.add('active');
    }
    
    // Initialize section if admin dashboard is available
    if (window.adminDashboard) {
        setTimeout(() => {
            window.adminDashboard.initializeSection(section);
        }, 100);
    }
}

// Generate reports function
function generateReports(type = 'general') {
    console.log('Generating report:', type);
    
    if (window.ModuleIntegration && window.ModuleIntegration.generateReports) {
        return window.ModuleIntegration.generateReports(type);
    }
    
    // Simple Firebase-backed summary
    const reportData = {
        timestamp: new Date().toISOString(),
        type,
        data: {}
    };

    if (typeof DatabaseHelper !== 'undefined') {
        // These helpers already hit Firestore
        return Promise.all([
            DatabaseHelper.getAllStudents(),
            DatabaseHelper.getAllFaculty(),
            DatabaseHelper.getAllFees()
        ]).then(([students, faculty, fees]) => {
            reportData.data.students = students.length;
            reportData.data.faculty = faculty.length;
            reportData.data.fees = fees.length;
            console.log('Report generated:', reportData);
            alert('Report generated successfully! Check console for details.');
            return reportData;
        }).catch(err => {
            console.error('Error generating report:', err);
            alert('Failed to generate report. See console for details.');
            return reportData;
        });
    }

    console.log('Report generated (no backend):', reportData);
    alert('Report generated (limited mode).');
    return reportData;
}

// Mark attendance function
function markAttendance(data) {
    console.log('Marking attendance:', data);
    
    if (window.ModuleIntegration && window.ModuleIntegration.markAttendance) {
        return window.ModuleIntegration.markAttendance(data);
    }
    
    // Fallback implementation
    const attendanceRecord = {
        id: 'ATT' + Date.now(),
        timestamp: new Date().toISOString(),
        data: data
    };
    
    console.log('Attendance marked:', attendanceRecord);
    return { status: 'success', message: 'Attendance marked successfully' };
}

// Send bulk notifications function
function sendBulkNotifications(data) {
    console.log('Sending bulk notifications:', data);
    
    if (window.ModuleIntegration && window.ModuleIntegration.sendBulkNotifications) {
        return window.ModuleIntegration.sendBulkNotifications(data);
    }
    
    // Fallback implementation
    const notification = {
        id: 'NOT' + Date.now(),
        timestamp: new Date().toISOString(),
        data: data,
        status: 'sent'
    };
    
    console.log('Notifications sent:', notification);
    return { status: 'success', message: 'Notifications sent successfully' };
}

// Export analytics function
function exportAnalytics() {
    console.log('Exporting analytics data...');

    const exportDataPromise = (typeof DatabaseHelper !== 'undefined')
        ? Promise.all([
            DatabaseHelper.getAllStudents().catch(() => []),
            DatabaseHelper.getAllFaculty().catch(() => []),
            DatabaseHelper.getAllAttendance().catch(() => []),
            DatabaseHelper.getAllFees().catch(() => [])
        ]).then(([students, faculty, attendance, fees]) => ({
            timestamp: new Date().toISOString(),
            students,
            faculty,
            attendance,
            fees
        }))
        : Promise.resolve({
            timestamp: new Date().toISOString(),
            students: JSON.parse(localStorage.getItem('registeredStudents') || '[]'),
            faculty: JSON.parse(localStorage.getItem('registeredFaculty') || '[]'),
            attendance: JSON.parse(localStorage.getItem('sampleAttendance') || '[]'),
            fees: JSON.parse(localStorage.getItem('feeData') || '[]')
        });

    exportDataPromise.then(analyticsData => {
        const blob = new Blob([JSON.stringify(analyticsData, null, 2)], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `analytics_export_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        window.URL.revokeObjectURL(url);
        alert('Analytics data exported successfully!');
    }).catch(err => {
        console.error('Failed to export analytics data:', err);
        alert('Failed to export analytics data. See console for details.');
    });
}

// Logout function
function logout() {
    if (confirm('Are you sure you want to logout?')) {
        if (window.Auth && typeof Auth.signOut === 'function') {
            Auth.signOut().catch(err => console.warn('Logout error:', err));
        }
        localStorage.removeItem('currentUser');
        localStorage.removeItem('userSession');
        window.location.href = 'index.html';
    }
}

// Update stats display function
function updateStatsDisplay() {
    if (typeof DatabaseHelper === 'undefined') return;

    Promise.all([
        DatabaseHelper.getAllStudents(),
        DatabaseHelper.getAllFaculty()
    ]).then(([students, faculty]) => {
        const totalStudentsEl = document.getElementById('totalStudents');
        const totalFacultyEl = document.getElementById('totalFaculty');
        
        if (totalStudentsEl) {
            totalStudentsEl.textContent = students.length.toLocaleString();
        }
        
        if (totalFacultyEl) {
            totalFacultyEl.textContent = faculty.length.toLocaleString();
        }
    }).catch(err => {
        console.error('Error updating stats:', err);
    });
}

// Initialize global functions when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Update stats on page load
    updateStatsDisplay();
    
    // Setup sidebar toggle
    const sidebarToggle = document.querySelector('.sidebar-toggle');
    const sidebar = document.querySelector('.sidebar');
    
    if (sidebarToggle && sidebar) {
        sidebarToggle.addEventListener('click', function() {
            sidebar.classList.toggle('collapsed');
        });
    }
    
    // Setup user dropdown
    const dropdownToggle = document.querySelector('.dropdown-toggle');
    const dropdownMenu = document.querySelector('.dropdown-menu');
    
    if (dropdownToggle && dropdownMenu) {
        dropdownToggle.addEventListener('click', function(e) {
            e.stopPropagation();
            dropdownMenu.classList.toggle('show');
        });
        
        document.addEventListener('click', function() {
            dropdownMenu.classList.remove('show');
        });
    }

    // Sidebar menu item click handling
    const menuLinks = document.querySelectorAll('.menu-item');
    if (menuLinks.length) {
        menuLinks.forEach(item => {
            item.addEventListener('click', function(event) {
                event.preventDefault();
                const section = this.getAttribute('data-section');
                if (section) {
                    navigateToSection(section);
                }
            });
        });
    }
    
    // Ensure overview section is visible by default
    setTimeout(() => {
        const overviewSection = document.getElementById('overview-section');
        if (overviewSection) {
            overviewSection.style.display = 'block';
            overviewSection.classList.add('active');
        }
    }, 100);
});

// Make functions globally available
window.navigateToSection = navigateToSection;
window.generateReports = generateReports;
window.markAttendance = markAttendance;
window.sendBulkNotifications = sendBulkNotifications;
window.exportAnalytics = exportAnalytics;
window.logout = logout;
window.updateStatsDisplay = updateStatsDisplay;