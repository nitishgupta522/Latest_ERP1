// Global Variables
let currentUser = null;
let currentRole = 'admin';

// DOM Elements - will be queried after DOM is ready
let loginModal = null;
let loginForm = null;
let roleButtons = null;

// Initialize App
async function startApp() {
    // Query DOM elements after DOM is ready
    loginModal = document.getElementById('loginModal');
    loginForm = document.getElementById('loginForm');
    roleButtons = document.querySelectorAll('.role-btn');
    
    console.log('DOM elements queried:', {
        loginModal: !!loginModal,
        loginForm: !!loginForm,
        roleButtons: roleButtons.length
    });
    
    initializeApp();
    setupEventListeners();

    try {
        await window.firebaseInitPromise;
    } catch (error) {
        console.error('Firebase initialization failed before auth listener setup:', error);
    }

    setupAuthStateListener();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startApp);
} else {
    startApp();
}

function initializeApp() {
    console.log('College Management System Initialized');
    
    // Add smooth scrolling for same-page anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });

    // Smooth scroll feature cards to the end of the feature section
    const featureCards = document.querySelectorAll('.feature-card');
    const featureEnd = document.getElementById('features-end');
    if (featureCards.length && featureEnd) {
        featureCards.forEach(card => {
            card.style.cursor = 'pointer';
            card.addEventListener('click', () => {
                smoothScrollTo(featureEnd, 900);
            });
        });
    }
    
    // Add animation on scroll
    addScrollAnimations();
}

function smoothScrollTo(element, duration = 900) {
    const start = window.pageYOffset;
    const targetPosition = element.getBoundingClientRect().top + start;
    const distance = targetPosition - start;
    let startTime = null;

    function easeInOutQuad(t) {
        return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
    }

    function animation(currentTime) {
        if (startTime === null) startTime = currentTime;
        const timeElapsed = currentTime - startTime;
        const progress = Math.min(timeElapsed / duration, 1);
        const ease = easeInOutQuad(progress);
        window.scrollTo(0, start + distance * ease);

        if (timeElapsed < duration) {
            requestAnimationFrame(animation);
        }
    }

    requestAnimationFrame(animation);
}

function emitRoleLoginEvents() {
    // Only dashboards will have ModuleEventBus; index page doesn't need it.
    if (!window.ModuleEventBus) return;

    // currentUser is set by `checkAuthState()` and/or `enforceAuthOnDashboards()`
    if (!currentUser || !currentUser.role) return;

    const payload = { ...currentUser };
    switch (currentUser.role) {
        case 'admin':
            // Used by `admin-controls.js`
            window.ModuleEventBus.emit('adminLogin', payload);
            break;
        case 'student':
            window.ModuleEventBus.emit('studentLogin', payload);
            break;
        case 'parent':
            window.ModuleEventBus.emit('parentLogin', payload);
            break;
        // faculty dashboard modules currently listen to studentLogin; no facultyLogin event exists.
        default:
            break;
    }
}

function setupEventListeners() {
    // Role selection buttons
    if (roleButtons && roleButtons.length) {
        roleButtons.forEach(button => {
            button.addEventListener('click', function() {
                roleButtons.forEach(btn => btn.classList.remove('active'));
                this.classList.add('active');
                currentRole = this.getAttribute('data-role');
            });
        });
    }
    
    // Login form submission
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    // Close modal when clicking outside
    if (loginModal) {
        loginModal.addEventListener('click', function(e) {
            if (e.target === loginModal) {
                closeLoginModal();
            }
        });
    }
    
    // Keyboard navigation
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && loginModal.style.display === 'block') {
            closeLoginModal();
        }
    });
}

// Modal Functions
function showLoginModal() {
    if (!loginModal) {
        loginModal = document.getElementById('loginModal');
    }
    if (!loginModal) return;
    loginModal.style.display = 'block';
    document.body.style.overflow = 'hidden';
}

function closeLoginModal() {
    if (!loginModal) {
        loginModal = document.getElementById('loginModal');
    }
    if (!loginModal) return;
    loginModal.style.display = 'none';
    document.body.style.overflow = 'auto';
    
    // Reset form
    if (!loginForm) {
        loginForm = document.getElementById('loginForm');
    }
    if (loginForm) loginForm.reset();
    showMessage('', 'clear');
}

// Authentication Functions
async function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    
    if (!username || !password) {
        showMessage('Please enter username/email and password', 'error');
        return;
    }
    
    // Show loading state
    const submitBtn = document.querySelector('.btn-login-submit');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<div class="loading"></div> Logging in...';
    submitBtn.disabled = true;
    
    try {
        const authSession = await Auth.signInWithEmail(username, password);
        const profile = await fetchUserProfile(authSession.user.uid);

        currentUser = {
            ...authSession.user,
            ...profile,
            loginTime: new Date().toISOString()
        };
        currentRole = currentUser.role || currentRole;

        Auth.persistSession({
            ...authSession,
            user: currentUser
        });

        showMessage('Login successful! Redirecting...', 'success');
        setTimeout(() => {
            redirectToDashboard(currentUser.role || currentRole);
        }, 800);
    } catch (error) {
        console.error('Login error:', error);
        const message = error && error.message ? error.message : 'Login failed. Please check your credentials and try again.';
        showMessage(message, 'error');
    } finally {
        // Reset button state
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

async function fetchUserProfile(uid) {
    if (!window.DatabaseHelper || typeof DatabaseHelper.getUserProfileByUid !== 'function') {
        throw new Error('Profile lookup service is not available.');
    }

    const profile = await DatabaseHelper.getUserProfileByUid(uid);
    if (!profile) {
        throw new Error('No profile found for this account. Ensure the user has a Firestore profile document.');
    }

    const role = profile.role || currentRole || 'admin';
    return {
        ...profile,
        role,
        fullName: profile.fullName ||
            (profile.firstName ? `${profile.firstName} ${profile.lastName || ''}`.trim() : `${role.charAt(0).toUpperCase() + role.slice(1)} User`),
        email: profile.email,
        class: profile.class,
        department: profile.department,
        studentRollNumber: profile.rollNumber
    };
}

async function checkAuthState() {
    if (!window.Auth) {
        return;
    }

    try {
        const session = await Auth.loadSession();
        if (session?.user) {
            currentUser = session.user;
        }
    } catch (error) {
        console.warn('Auth session verification failed:', error);
        currentUser = null;
    }
}

function setupAuthStateListener() {
    if (!window.auth || typeof window.auth.onAuthStateChanged !== 'function') {
        console.warn('Firebase Auth is not available for auth state listener.');
        return;
    }

    window.auth.onAuthStateChanged(async user => {
        if (user) {
            currentUser = {
                id: user.uid,
                uid: user.uid,
                email: user.email,
                displayName: user.displayName || '',
                provider: 'firebase'
            };

            try {
                const profile = await fetchUserProfile(user.uid);
                currentUser = { ...currentUser, ...profile };
                currentRole = currentUser.role || currentRole;
                console.log('User signed in:', currentUser.id, 'role:', currentUser.role);
            } catch (error) {
                console.warn('Unable to load user profile after sign in:', error.message || error);
            }

            const path = window.location.pathname || '';
            const isHomePage = path.endsWith('/') || path.includes('index.html');
            if (isHomePage && currentUser?.role) {
                redirectToDashboard(currentUser.role);
            }

            updateLoginStateUI(true);
        } else {
            currentUser = null;
            currentRole = 'admin';
            console.log('User signed out. Firestore access will be disabled until login.');
            updateLoginStateUI(false);
            if (!window.location.pathname.includes('index.html') && !window.location.pathname.endsWith('/')) {
                window.location.href = 'index.html';
            }
        }
    });
}

function logout() {
    try { if (window.AuditLog) AuditLog.record({ action: 'logout', role: currentUser?.role || null }); } catch(_) {}
    currentUser = null;
    if (window.Auth && typeof Auth.signOut === 'function') {
        try { Auth.signOut(); } catch(_) {}
    }
    window.location.href = 'index.html';
}

// Dashboard Redirection
function redirectToDashboard(role) {
    const dashboards = {
        admin: 'admin-dashboard.html',
        faculty: 'faculty-dashboard.html',
        student: 'student-dashboard.html',
        parent: 'parent-dashboard.html'
    };
    window.location.href = dashboards[role] || 'admin-dashboard.html';
}

function enforceAuthOnDashboards() {
    const path = window.location.pathname || '';
    const isDashboard =
        path.includes('admin-dashboard') ||
        path.includes('faculty-dashboard') ||
        path.includes('student-dashboard') ||
        path.includes('parent-dashboard');

    if (!isDashboard) return;

    const sessionUser = window.Auth?.getCurrentUser();
    if (!sessionUser && !currentUser) {
        window.location.href = 'index.html';
        return;
    }

    currentUser = sessionUser || currentUser;
}

async function quickLogin(role) {
    currentRole = role;

    const quickLoginCredentials = window.QUICK_LOGIN_CREDENTIALS || {
        admin: null,
        faculty: null,
        student: null,
        parent: null
    };

    const credentials = quickLoginCredentials[role];
    if (credentials && credentials.email && credentials.password) {
        try {
            const authSession = await Auth.signInWithEmail(credentials.email, credentials.password);
            const profile = await fetchUserProfile(authSession.user.uid);
            currentUser = { ...authSession.user, ...profile, loginTime: new Date().toISOString() };
            currentRole = currentUser.role || role;
            showMessage(`Quick login successful as ${currentRole}`, 'success');
            redirectToDashboard(currentUser.role || role);
            return;
        } catch (error) {
            console.error('Quick login with credentials failed:', error);
            showMessage('Quick login failed: ' + (error.message || 'Please use the normal login form.'), 'error');
            return;
        }
    }

    if (!loginModal) {
        loginModal = document.getElementById('loginModal');
    }
    if (!loginModal) return;

    if (!roleButtons || !roleButtons.length) {
        roleButtons = document.querySelectorAll('.role-btn');
    }

    if (roleButtons && roleButtons.length) {
        roleButtons.forEach(btn => {
            const btnRole = btn.getAttribute('data-role');
            btn.classList.toggle('active', btnRole === role);
        });
    }

    loginModal.style.display = 'block';
    document.body.style.overflow = 'hidden';
    showMessage(`Use the login form for ${role}.`, 'info');
}

// Utility Functions
function showMessage(message, type) {
    console.log(`[${type.toUpperCase()}] ${message}`);
    
    // Remove existing messages
    const existingMessage = document.querySelector('.message');
    if (existingMessage) {
        existingMessage.remove();
    }
    
    if (type === 'clear') return;
    
    // Create new message element
    const messageElement = document.createElement('div');
    messageElement.className = `message ${type}`;
    messageElement.textContent = message;
    
    // Try to insert after login form, fallback to body
    try {
        if (loginForm) {
            loginForm.insertAdjacentElement('afterend', messageElement);
        } else {
            // Fallback: add to body
            messageElement.style.position = 'fixed';
            messageElement.style.top = '20px';
            messageElement.style.right = '20px';
            messageElement.style.zIndex = '9999';
            messageElement.style.padding = '10px 20px';
            messageElement.style.borderRadius = '5px';
            
            if (type === 'success') {
                messageElement.style.backgroundColor = '#d4edda';
                messageElement.style.color = '#155724';
                messageElement.style.border = '1px solid #c3e6cb';
            } else if (type === 'error') {
                messageElement.style.backgroundColor = '#f8d7da';
                messageElement.style.color = '#721c24';
                messageElement.style.border = '1px solid #f5c6cb';
            } else {
                messageElement.style.backgroundColor = '#d1ecf1';
                messageElement.style.color = '#0c5460';
                messageElement.style.border = '1px solid #bee5eb';
            }
            
            document.body.appendChild(messageElement);
        }
    } catch (error) {
        console.error('Failed to show message:', error);
        alert(message); // Last resort
    }
    
    // Auto remove messages after 5 seconds
    setTimeout(() => {
        if (messageElement && messageElement.parentNode) {
            messageElement.remove();
        }
    }, 5000);
}

function updateLoginStateUI(isLoggedIn) {
    document.body.classList.toggle('user-logged-in', isLoggedIn);
    document.body.classList.toggle('user-logged-out', !isLoggedIn);

    if (isLoggedIn) {
        closeLoginModal();
        showMessage(`Welcome back, ${currentUser?.fullName || currentUser?.email || 'User'}!`, 'success');
    } else {
        showMessage('Please sign in to access the dashboard.', 'info');
    }
}

function showDemo() {
    showMessage('Please use the login form to sign in. Demo mode is not required for real authentication.', 'info');
    if (loginModal) {
        showLoginModal();
    }
}

function showForgotPassword() {
    alert('Forgot password functionality will redirect to password recovery page.');
}

function showRegistration() {
    document.getElementById('loginModal').style.display = 'none';
    document.getElementById('registrationModal').style.display = 'block';
}

function closeRegistrationModal() {
    document.getElementById('registrationModal').style.display = 'none';
    // Clear all forms
    clearAllRegistrationForms();
}

function showRegistrationTab(tabName, btn) {
    // Hide all registration forms
    document.querySelectorAll('.registration-form').forEach(form => {
        form.classList.remove('active');
    });
    
    // Remove active class from all tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Show selected form and activate tab
    document.getElementById(tabName + 'Registration').classList.add('active');
    const buttonEl = btn || document.querySelector('.registration-tabs .tab-btn.active') || document.querySelector(`.registration-tabs .tab-btn[onclick*="${tabName}"]`);
    if (buttonEl) {
        buttonEl.classList.add('active');
    }
}

function clearAllRegistrationForms() {
    // Clear student form
    document.getElementById('studentForm').reset();
    clearFormErrors('studentForm');
    
    // Clear faculty form
    document.getElementById('facultyForm').reset();
    clearFormErrors('facultyForm');
    
    // Clear parent form
    document.getElementById('parentForm').reset();
    clearFormErrors('parentForm');
    
    // Clear admin form
    const adminForm = document.getElementById('adminForm');
    if (adminForm) { adminForm.reset(); clearFormErrors('adminForm'); }
}

function clearFormErrors(formId) {
    const form = document.getElementById(formId);
    form.querySelectorAll('.error').forEach(element => {
        element.classList.remove('error');
    });
    form.querySelectorAll('.error-message').forEach(element => {
        element.remove();
    });
}

function showFormError(inputId, message) {
    const input = document.getElementById(inputId);
    input.classList.add('error');
    
    // Remove existing error message
    const existingError = input.parentNode.querySelector('.error-message');
    if (existingError) {
        existingError.remove();
    }
    
    // Add new error message
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    input.parentNode.appendChild(errorDiv);
}

function clearFormError(inputId) {
    const input = document.getElementById(inputId);
    input.classList.remove('error');
    const errorMessage = input.parentNode.querySelector('.error-message');
    if (errorMessage) {
        errorMessage.remove();
    }
}

function validateForm(formId) {
    let isValid = true;
    const form = document.getElementById(formId);
    
    // Clear previous errors
    clearFormErrors(formId);
    
    // Get all required inputs
    const requiredInputs = form.querySelectorAll('input[required], select[required], textarea[required]');
    
    requiredInputs.forEach(input => {
        if (!input.value.trim()) {
            showFormError(input.id, 'This field is required');
            isValid = false;
        } else {
            clearFormError(input.id);
        }
    });
    
    // Validate email format
    const emailInputs = form.querySelectorAll('input[type="email"]');
    emailInputs.forEach(input => {
        if (input.value && !isValidEmail(input.value)) {
            showFormError(input.id, 'Please enter a valid email address');
            isValid = false;
        }
    });
    
    // Validate password confirmation
    const passwordInputs = form.querySelectorAll('input[type="password"]');
    if (passwordInputs.length >= 2) {
        const password = passwordInputs[0].value;
        const confirmPassword = passwordInputs[1].value;
        
        if (password && confirmPassword && password !== confirmPassword) {
            showFormError(passwordInputs[1].id, 'Passwords do not match');
            isValid = false;
        }
    }
    
    return isValid;
}

function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function getRoleTitle(role) {
    return role ? (role.charAt(0).toUpperCase() + role.slice(1)) : role;
}

function closeRegistrationSuccessModal() {
    const modal = document.getElementById('registrationSuccessModal');
    if (!modal) return;
    modal.style.display = 'none';
    document.body.style.overflow = 'auto';
}

function showRegistrationSuccessModal({ role, email, fullName }) {
    const modal = document.getElementById('registrationSuccessModal');
    if (!modal) {
        showMessage('Registration successful! Redirecting...', 'success');
        return;
    }

    const roleEl = document.getElementById('registrationSuccessRole');
    const emailEl = document.getElementById('registrationSuccessEmail');
    const subtitleEl = document.getElementById('registrationSuccessSubtitle');
    const statusEl = document.getElementById('registrationSuccessStatus');
    const continueBtn = document.getElementById('registrationSuccessContinueBtn');

    if (roleEl) roleEl.textContent = getRoleTitle(role);
    if (emailEl) emailEl.textContent = email || '—';
    if (subtitleEl) subtitleEl.textContent = fullName ? `Welcome, ${fullName}!` : 'Your account was created successfully.';
    if (statusEl) statusEl.textContent = 'Redirecting to your dashboard...';

    if (continueBtn) {
        continueBtn.disabled = true;
        continueBtn.innerHTML = `<i class="fas fa-arrow-right"></i> Continue`;
    }

    // Bind close handlers once.
    const closeBtn = document.getElementById('registrationSuccessCloseBtn');
    if (closeBtn && !closeBtn.dataset.bound) {
        closeBtn.dataset.bound = '1';
        closeBtn.addEventListener('click', closeRegistrationSuccessModal);
    }

    if (modal && !modal.dataset.bound) {
        modal.dataset.bound = '1';
        modal.addEventListener('click', function (e) {
            if (e.target === modal) closeRegistrationSuccessModal();
        });
    }

    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
}

async function autoLoginAndRedirectAfterRegistration({ email, password, role, maxAttempts = 3 }) {
    const statusEl = document.getElementById('registrationSuccessStatus');
    const continueBtn = document.getElementById('registrationSuccessContinueBtn');

    if (continueBtn) {
        continueBtn.disabled = true;
        continueBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Redirecting...`;
    }

    let lastError = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            if (statusEl) statusEl.textContent = `Redirecting to ${getRoleTitle(role)} dashboard...`;

            const user = await authenticateUser(email, password, role);
            currentUser = user;
            redirectToDashboard(role);
            return; // redirect will happen
        } catch (err) {
            lastError = err;
            const message = err && err.message ? err.message : 'Auto-login failed';

            if (attempt < maxAttempts) {
                if (statusEl) statusEl.textContent = `Finalizing your profile. Retrying login (${attempt}/${maxAttempts})...`;
                await new Promise(resolve => setTimeout(resolve, 1200));
                continue;
            }

            // Give user a retry button.
            if (statusEl) statusEl.textContent = `Registration saved, but auto-login failed. ${message}`;
            if (continueBtn) {
                continueBtn.disabled = false;
                continueBtn.innerHTML = `<i class="fas fa-rotate-right"></i> Retry Login`;
                continueBtn.onclick = () => {
                    autoLoginAndRedirectAfterRegistration({ email, password, role, maxAttempts }).catch(() => {});
                };
            }

            showMessage('Registration completed, but please retry login from the button.', 'error');
            return;
        }
    }

    // Should not reach here, but keep safe.
    showMessage('Registration completed, but something went wrong during login.', 'error');
    if (statusEl && lastError?.message) statusEl.textContent = lastError.message;
}

// Student Registration
async function handleStudentRegistration(event) {
    event.preventDefault();
    
    if (!validateForm('studentForm')) {
        return;
    }
    
    const submitBtn = event.target.querySelector('.btn-register-submit');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<div class="loading"></div> Registering...';
    submitBtn.disabled = true;
    
    try {
        const studentData = {
            firstName: document.getElementById('studentFirstName').value.trim(),
            lastName: document.getElementById('studentLastName').value.trim(),
            email: document.getElementById('studentEmail').value.trim(),
            phone: document.getElementById('studentPhone').value.trim(),
            dateOfBirth: document.getElementById('studentDOB').value,
            gender: document.getElementById('studentGender').value,
            program: document.getElementById('studentProgram').value,
            branch: document.getElementById('studentBranch').value,
            year: document.getElementById('studentYear').value,
            semester: document.getElementById('studentSemester').value,
            class: document.getElementById('studentProgram').value,
            rollNumber: document.getElementById('studentRollNumber').value.trim(),
            section: document.getElementById('studentSection').value,
            address: document.getElementById('studentAddress').value.trim(),
            password: document.getElementById('studentPassword').value,
            role: 'student',
            status: 'pending',
            createdAt: new Date().toISOString()
        };

        if (!window.DatabaseHelper || typeof DatabaseHelper.registerUser !== 'function') {
            throw new Error('Backend is not configured. Please try again later.');
        }

        const emailExists = await DatabaseHelper.checkEmailExists(studentData.email);
        if (emailExists) {
            showMessage('Email is already registered. Please log in instead.', 'error');
            return;
        }

        await DatabaseHelper.registerUser(studentData, 'student');

        const fullName = `${studentData.firstName} ${studentData.lastName}`.trim();
        closeRegistrationModal();
        showRegistrationSuccessModal({ role: 'student', email: studentData.email, fullName });
        await autoLoginAndRedirectAfterRegistration({ email: studentData.email, password: studentData.password, role: 'student' });
        
    } catch (error) {
        console.error('Student registration error:', error);
        showMessage('Registration failed. Please try again.', 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

// Faculty Registration
async function handleFacultyRegistration(event) {
    event.preventDefault();
    
    if (!validateForm('facultyForm')) {
        return;
    }
    
    const submitBtn = event.target.querySelector('.btn-register-submit');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<div class="loading"></div> Registering...';
    submitBtn.disabled = true;
    
    try {
        const facultyData = {
            firstName: document.getElementById('facultyFirstName').value.trim(),
            lastName: document.getElementById('facultyLastName').value.trim(),
            email: document.getElementById('facultyEmail').value.trim(),
            phone: document.getElementById('facultyPhone').value.trim(),
            department: document.getElementById('facultyDepartment').value,
            subject: document.getElementById('facultySubject').value.trim(),
            experience: parseInt(document.getElementById('facultyExperience').value),
            address: document.getElementById('facultyAddress').value.trim(),
            password: document.getElementById('facultyPassword').value,
            role: 'faculty',
            status: 'pending',
            createdAt: new Date().toISOString()
        };
        
        if (typeof DatabaseHelper === 'undefined') {
            throw new Error('Backend is not configured. Please try again later.');
        }

        const emailExists = await DatabaseHelper.checkEmailExists(facultyData.email);
        if (emailExists) {
            showMessage('Email is already registered. Please log in instead.', 'error');
            return;
        }

        await DatabaseHelper.registerUser(facultyData, 'faculty');

        const fullName = `${facultyData.firstName} ${facultyData.lastName}`.trim();
        closeRegistrationModal();
        showRegistrationSuccessModal({ role: 'faculty', email: facultyData.email, fullName });
        await autoLoginAndRedirectAfterRegistration({ email: facultyData.email, password: facultyData.password, role: 'faculty' });
        
    } catch (error) {
        console.error('Faculty registration error:', error);
        showMessage('Registration failed. Please try again.', 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

// Parent Registration
async function handleParentRegistration(event) {
    event.preventDefault();
    
    if (!validateForm('parentForm')) {
        return;
    }
    
    const submitBtn = event.target.querySelector('.btn-register-submit');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<div class="loading"></div> Registering...';
    submitBtn.disabled = true;
    
    try {
        const parentData = {
            firstName: document.getElementById('parentFirstName').value.trim(),
            lastName: document.getElementById('parentLastName').value.trim(),
            email: document.getElementById('parentEmail').value.trim(),
            phone: document.getElementById('parentPhone').value.trim(),
            relationship: document.getElementById('parentRelationship').value,
            address: document.getElementById('parentAddress').value.trim(),
            password: document.getElementById('parentPassword').value,
            role: 'parent',
            status: 'pending',
            createdAt: new Date().toISOString()
        };
        
        if (typeof DatabaseHelper === 'undefined') {
            throw new Error('Backend is not configured. Please try again later.');
        }

        const emailExists = await DatabaseHelper.checkEmailExists(parentData.email);
        if (emailExists) {
            showMessage('Email is already registered. Please log in instead.', 'error');
            return;
        }

        await DatabaseHelper.registerUser(parentData, 'parent');

        const fullName = `${parentData.firstName} ${parentData.lastName}`.trim();
        closeRegistrationModal();
        showRegistrationSuccessModal({ role: 'parent', email: parentData.email, fullName });
        await autoLoginAndRedirectAfterRegistration({ email: parentData.email, password: parentData.password, role: 'parent' });
        
    } catch (error) {
        console.error('Parent registration error:', error);
        showMessage('Registration failed. Please try again.', 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

// Admin Registration
async function handleAdminRegistration(event) {
    event.preventDefault();
    
    if (!validateForm('adminForm')) {
        return;
    }
    
    const submitBtn = event.target.querySelector('.btn-register-submit');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<div class="loading"></div> Registering...';
    submitBtn.disabled = true;
    
    try {
        if (typeof DatabaseHelper === 'undefined' || typeof DatabaseHelper.registerUser !== 'function') {
            throw new Error('Backend is not configured. Please try again later.');
        }

        const adminData = {
            fullName: document.getElementById('adminFullName').value.trim(),
            email: document.getElementById('adminEmail').value.trim(),
            phone: document.getElementById('adminPhone').value.trim(),
            address: document.getElementById('adminAddress').value.trim(),
            password: document.getElementById('adminPassword').value,
            role: 'admin',
            status: 'pending',
            createdAt: new Date().toISOString()
        };

        const emailExists = await DatabaseHelper.checkEmailExists(adminData.email);
        if (emailExists) {
            showMessage('Email is already registered. Please log in instead.', 'error');
            return;
        }

        await DatabaseHelper.registerUser(adminData, 'admin');
        closeRegistrationModal();
        showRegistrationSuccessModal({ role: 'admin', email: adminData.email, fullName: adminData.fullName });
        await autoLoginAndRedirectAfterRegistration({ email: adminData.email, password: adminData.password, role: 'admin' });
    } catch (error) {
        console.error('Admin registration error:', error);
        showMessage('Registration failed. Please try again.', 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}


// Animation Functions
function addScrollAnimations() {
    const animateElements = document.querySelectorAll('.feature-card, .access-card');
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('fade-in-up');
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -100px 0px'
    });
    
    animateElements.forEach(element => {
        observer.observe(element);
    });
}

// Dashboard Navigation Functions
function navigateToSection(section) {
    // This will be used in dashboard pages
    console.log(`Navigating to: ${section}`);
}

// Common Dashboard Functions (will be used across all dashboards)
const DashboardUtils = {
    // Generate dynamic charts
    createChart: function(elementId, type, data, options = {}) {
        // Placeholder for chart creation
        console.log(`Creating ${type} chart in ${elementId}`, data);
    },
    
    // Format currency
    formatCurrency: function(amount) {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR'
        }).format(amount);
    },
    
    // Format date
    formatDate: function(date) {
        return new Intl.DateTimeFormat('en-IN').format(new Date(date));
    },
    
    // Show notifications
    showNotification: function(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
                <span>${message}</span>
                <button class="notification-close" onclick="this.parentElement.parentElement.remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `;
        
        document.body.appendChild(notification);
        
        // Auto remove after 5 seconds
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, 5000);
    },
    
    // Generate QR Code (placeholder)
    generateQR: function(data, elementId) {
        const element = document.getElementById(elementId);
        if (element) {
            element.innerHTML = `<div class="qr-placeholder">QR Code for: ${data}</div>`;
        }
    },
    
    // Export data to CSV
    exportToCSV: function(data, filename) {
        const csv = this.convertToCSV(data);
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        window.URL.revokeObjectURL(url);
    },
    
    convertToCSV: function(data) {
        if (!data || !data.length) return '';
        
        const headers = Object.keys(data[0]);
        const csvHeaders = headers.join(',');
        const csvRows = data.map(row => 
            headers.map(header => `"${row[header] || ''}"`).join(',')
        );
        
        return [csvHeaders, ...csvRows].join('\n');
    }
};

// Firebase Integration Helpers
const FirebaseUtils = {
    // Initialize Firebase (to be called from firebase-config.js)
    init: function(config) {
        // Firebase initialization will happen in firebase-config.js
        console.log('Firebase initialized');
    },
    
    // Authentication helpers
    signIn: async function(email, password) {
        try {
            if (!window.firebase || !firebase.auth) {
                throw new Error('Firebase Auth is not ready. Make sure firebase-config.js loaded successfully.');
            }
            const userCredential = await firebase.auth().signInWithEmailAndPassword(email, password);
            return userCredential.user;
        } catch (error) {
            console.error('FirebaseUtils.signIn failed:', error);
            throw error;
        }
    },
    
    signOut: async function() {
        try {
            if (!window.firebase || !firebase.auth) {
                throw new Error('Firebase Auth is not ready.');
            }
            await firebase.auth().signOut();
            currentUser = null;
        } catch (error) {
            console.error('FirebaseUtils.signOut failed:', error);
            throw error;
        }
    },
    
    // Firestore helpers
    addDocument: async function(collection, data) {
        try {
            if (!window.db || !window.firebase) {
                throw new Error('Firestore is not initialized. Check firebase-config.js and network connectivity.');
            }

            // If Firestore security rules require authentication, make sure user is signed in.
            if (window.auth && !window.auth.currentUser) {
                await window.ensureAuthenticatedUser();
            }

            const docRef = await window.db.collection(collection).add({
                ...data,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            console.log(`Firestore write succeeded: ${collection}/${docRef.id}`);
            return docRef.id;
        } catch (error) {
            console.error(`FirebaseUtils.addDocument failed [collection=${collection}]`, error.message || error);
            throw error;
        }
    },
    
    getDocument: async function(collection, id) {
        try {
            if (!window.db || !window.firebase) {
                throw new Error('Firestore is not initialized. Check firebase-config.js and network connectivity.');
            }
            const doc = await window.db.collection(collection).doc(id).get();
            return doc.exists ? { id: doc.id, ...doc.data() } : null;
        } catch (error) {
            console.error(`FirebaseUtils.getDocument failed [collection=${collection}, id=${id}]`, error);
            throw error;
        }
    },
    
    updateDocument: async function(collection, id, data) {
        try {
            if (!window.db || !window.firebase) {
                throw new Error('Firestore is not initialized. Check firebase-config.js and network connectivity.');
            }
            await window.db.collection(collection).doc(id).update({
                ...data,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (error) {
            console.error(`FirebaseUtils.updateDocument failed [collection=${collection}, id=${id}]`, error);
            throw error;
        }
    },
    
    deleteDocument: async function(collection, id) {
        try {
            if (!window.db || !window.firebase) {
                throw new Error('Firestore is not initialized. Check firebase-config.js and network connectivity.');
            }
            await window.db.collection(collection).doc(id).delete();
        } catch (error) {
            console.error(`FirebaseUtils.deleteDocument failed [collection=${collection}, id=${id}]`, error);
            throw error;
        }
    },

    testFirestoreWrite: async function() {
        try {
            if (!window.db || !window.firebase) {
                throw new Error('Firestore is not initialized. Check firebase-config.js and network connectivity.');
            }
            if (window.auth && !window.auth.currentUser) {
                console.warn('No signed-in user detected. Attempting to wait for auth state.');
                await window.ensureAuthenticatedUser();
            }

            const testDoc = {
                debugMessage: 'Firestore write test',
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                createdBy: window.auth?.currentUser?.uid || 'anonymous'
            };
            const docRef = await window.db.collection('debug_logs').add(testDoc);
            console.log('Firebase test document written:', docRef.id);
            return docRef.id;
        } catch (error) {
            console.error('FirebaseUtils.testFirestoreWrite failed:', error.message || error);
            throw error;
        }
    },
    
    getCollection: async function(collection, orderBy = 'createdAt', limit = null) {
        try {
            let query = firebase.firestore().collection(collection).orderBy(orderBy, 'desc');
            if (limit) query = query.limit(limit);
            
            const snapshot = await query.get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            throw error;
        }
    }
};

// Make functions globally available
window.showLoginModal = showLoginModal;
window.closeLoginModal = closeLoginModal;
window.showDemo = showDemo;
window.showForgotPassword = showForgotPassword;
window.showRegistration = showRegistration;
window.quickLogin = quickLogin;
window.logout = logout;
window.DashboardUtils = DashboardUtils;
window.FirebaseUtils = FirebaseUtils;
window.handleAdminRegistration = handleAdminRegistration;