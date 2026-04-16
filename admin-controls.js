// Admin Controls Module
// Comprehensive admin dashboard with QR upload and bank account management

class AdminControlsManager {
    constructor() {
        this.currentAdmin = null;
        this.bankAccounts = [];
        this.qrCodes = [];
        this.editingBankAccountId = null;
        this.editingQRCodeId = null;
        this.setupEventListeners();
    }

    getBackendApiBaseUrl() {
        return window.__BACKEND_API_BASE_URL__ || 'http://localhost:8081';
    }

    async getBackendAuthToken() {
        const auth = window.auth;
        if (!auth || !auth.currentUser) {
            throw new Error('Authentication required. Please log in again.');
        }
        return await auth.currentUser.getIdToken();
    }

    async backendRequest(method, path, { query, body } = {}) {
        const base = this.getBackendApiBaseUrl();
        const url = new URL(base + path);
        if (query && typeof query === 'object') {
            for (const [k, v] of Object.entries(query)) {
                if (v === undefined || v === null || v === '') continue;
                url.searchParams.set(k, String(v));
            }
        }

        const headers = { };
        headers.Authorization = `Bearer ${await this.getBackendAuthToken()}`;
        if (body !== undefined) headers['Content-Type'] = 'application/json';

        const res = await fetch(url.toString(), {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined
        });

        let data = null;
        try { data = await res.json(); } catch (_) {}

        if (!res.ok) {
            throw new Error(data?.error || data?.message || `HTTP ${res.status}`);
        }
        return data;
    }

    setupEventListeners() {
        // Listen for admin login
        if (window.ModuleEventBus) {
            window.ModuleEventBus.on('adminLogin', (adminData) => {
                this.currentAdmin = adminData;
                this.loadAdminData();
            });
        }
    }

    // Initialize admin controls
    init() {
        this.loadCurrentAdmin();
        this.setupAdminUI();
        this.loadBankAccounts();
        this.loadQRCodes();
    }

    // Load current admin data
    loadCurrentAdmin() {
        let user = null;
        if (window.Auth && typeof Auth.getCurrentUser === 'function') {
            user = Auth.getCurrentUser();
        }

        if (user?.role === 'admin') {
            this.currentAdmin = user;
        }
    }

    // Backward-compatible loader used by ModuleEventBus `adminLogin` handler.
    // Some versions of the app expected this method to exist.
    loadAdminData() {
        this.loadCurrentAdmin();
        this.loadBankAccounts();
        this.loadQRCodes();
    }

    // Setup admin UI
    setupAdminUI() {
        const adminSection = document.getElementById('admin-controls-section');
        if (!adminSection) return;

        adminSection.innerHTML = `
            <div class="admin-controls-container">
                <div class="admin-header">
                    <h2><i class="fas fa-cogs"></i> Admin Controls</h2>
                    <p>Manage school settings, payment methods, and system configuration</p>
                </div>

                <div class="admin-tabs">
                    <button class="tab-btn active" onclick="adminControlsManager.showTab('bank-accounts')">
                        <i class="fas fa-university"></i> Bank Accounts
                    </button>
                    <button class="tab-btn" onclick="adminControlsManager.showTab('qr-codes')">
                        <i class="fas fa-qrcode"></i> QR Codes
                    </button>
                    <button class="tab-btn" onclick="adminControlsManager.showTab('system-settings')">
                        <i class="fas fa-sliders-h"></i> System Settings
                    </button>
                    <button class="tab-btn" onclick="adminControlsManager.showTab('reports')">
                        <i class="fas fa-chart-bar"></i> Reports
                    </button>
                </div>

                <!-- Bank Accounts Tab -->
                <div id="bank-accounts-tab" class="tab-content active">
                    <div class="section-header">
                        <h3><i class="fas fa-university"></i> Bank Account Management</h3>
                        <button class="btn-add" onclick="adminControlsManager.openBankAccountModal()">
                            <i class="fas fa-plus"></i> Add Bank Account
                        </button>
                    </div>
                    
                    <div class="bank-accounts-list" id="bank-accounts-list">
                        <div class="loading">Loading bank accounts...</div>
                    </div>
                </div>

                <!-- QR Codes Tab -->
                <div id="qr-codes-tab" class="tab-content">
                    <div class="section-header">
                        <h3><i class="fas fa-qrcode"></i> QR Code Management</h3>
                        <button class="btn-add" onclick="adminControlsManager.openQRUploadModal()">
                            <i class="fas fa-upload"></i> Upload QR Code
                        </button>
                    </div>
                    
                    <div class="qr-codes-list" id="qr-codes-list">
                        <div class="loading">Loading QR codes...</div>
                    </div>
                </div>

                <!-- System Settings Tab -->
                <div id="system-settings-tab" class="tab-content">
                    <div class="section-header">
                        <h3><i class="fas fa-sliders-h"></i> System Configuration</h3>
                    </div>
                    
                    <div class="settings-grid">
                        <div class="setting-card">
                            <h4>School Information</h4>
                            <div class="setting-form">
                                <div class="form-group">
                                    <label>School Name</label>
                                    <input type="text" id="school-name" value="Campus Connect School">
                                </div>
                                <div class="form-group">
                                    <label>School Address</label>
                                    <textarea id="school-address" rows="3">123 Education Street, Learning City, LC 12345</textarea>
                                </div>
                                <div class="form-group">
                                    <label>Contact Number</label>
                                    <input type="tel" id="school-phone" value="+91-9876543210">
                                </div>
                                <button class="btn-save" onclick="adminControlsManager.saveSchoolInfo()">
                                    <i class="fas fa-save"></i> Save Information
                                </button>
                            </div>
                        </div>

                        <div class="setting-card">
                            <h4>Fee Configuration</h4>
                            <div class="setting-form">
                                <div class="form-group">
                                    <label>Default Fee Amount (₹)</label>
                                    <input type="number" id="default-fee" value="50000">
                                </div>
                                <div class="form-group">
                                    <label>Late Fee Percentage (%)</label>
                                    <input type="number" id="late-fee-percentage" value="5">
                                </div>
                                <div class="form-group">
                                    <label>Payment Due Date (Days)</label>
                                    <input type="number" id="payment-due-days" value="30">
                                </div>
                                <button class="btn-save" onclick="adminControlsManager.saveFeeConfig()">
                                    <i class="fas fa-save"></i> Save Configuration
                                </button>
                            </div>
                        </div>

                        <div class="setting-card">
                            <h4>Attendance Settings</h4>
                            <div class="setting-form">
                                <div class="form-group">
                                    <label>Minimum Attendance Required (%)</label>
                                    <input type="number" id="min-attendance" value="75">
                                </div>
                                <div class="form-group">
                                    <label>Working Days per Month</label>
                                    <input type="number" id="working-days" value="22">
                                </div>
                                <div class="form-group">
                                    <label>Auto-mark Absent After (Hours)</label>
                                    <input type="number" id="auto-absent-hours" value="2">
                                </div>
                                <button class="btn-save" onclick="adminControlsManager.saveAttendanceConfig()">
                                    <i class="fas fa-save"></i> Save Settings
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Reports Tab -->
                <div id="reports-tab" class="tab-content">
                    <div class="section-header">
                        <h3><i class="fas fa-chart-bar"></i> System Reports</h3>
                        <div class="report-actions">
                            <button class="btn-export" onclick="adminControlsManager.exportReport('students')">
                                <i class="fas fa-download"></i> Export Students
                            </button>
                            <button class="btn-export" onclick="adminControlsManager.exportReport('fees')">
                                <i class="fas fa-download"></i> Export Fees
                            </button>
                            <button class="btn-export" onclick="adminControlsManager.exportReport('attendance')">
                                <i class="fas fa-download"></i> Export Attendance
                            </button>
                        </div>
                    </div>
                    
                    <div class="reports-grid">
                        <div class="report-card">
                            <h4>Student Statistics</h4>
                            <div class="report-content" id="student-stats">
                                <div class="loading">Loading statistics...</div>
                            </div>
                        </div>
                        
                        <div class="report-card">
                            <h4>Fee Collection</h4>
                            <div class="report-content" id="fee-stats">
                                <div class="loading">Loading statistics...</div>
                            </div>
                        </div>
                        
                        <div class="report-card">
                            <h4>Attendance Overview</h4>
                            <div class="report-content" id="attendance-stats">
                                <div class="loading">Loading statistics...</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        this.addAdminStyles();
        this.setupModals();
    }

    // Add CSS styles for admin controls
    addAdminStyles() {
        const style = document.createElement('style');
        style.textContent = `
            .admin-controls-container {
                background: white;
                border-radius: 12px;
                padding: 24px;
                box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                margin-bottom: 20px;
            }

            .admin-header {
                text-align: center;
                margin-bottom: 25px;
                padding-bottom: 15px;
                border-bottom: 2px solid #f0f0f0;
            }

            .admin-header h2 {
                color: #1e293b;
                margin-bottom: 8px;
            }

            .admin-header p {
                color: #64748b;
                margin: 0;
            }

            .admin-tabs {
                display: flex;
                gap: 10px;
                margin-bottom: 25px;
                border-bottom: 2px solid #f0f0f0;
            }

            .tab-btn {
                padding: 12px 20px;
                border: none;
                background: none;
                cursor: pointer;
                border-bottom: 3px solid transparent;
                transition: all 0.3s ease;
                display: flex;
                align-items: center;
                gap: 8px;
                font-weight: 500;
                color: #64748b;
            }

            .tab-btn.active {
                color: #3b82f6;
                border-bottom-color: #3b82f6;
            }

            .tab-btn:hover {
                color: #3b82f6;
            }

            .tab-content {
                display: none;
            }

            .tab-content.active {
                display: block;
            }

            .section-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 20px;
                padding-bottom: 15px;
                border-bottom: 1px solid #e2e8f0;
            }

            .section-header h3 {
                color: #374151;
                margin: 0;
                display: flex;
                align-items: center;
                gap: 8px;
            }

            .btn-add, .btn-save, .btn-export {
                padding: 8px 16px;
                border: none;
                border-radius: 6px;
                cursor: pointer;
                font-weight: 500;
                transition: all 0.3s ease;
                display: flex;
                align-items: center;
                gap: 6px;
            }

            .btn-add {
                background: #10b981;
                color: white;
            }

            .btn-add:hover {
                background: #059669;
            }

            .btn-save {
                background: #3b82f6;
                color: white;
            }

            .btn-save:hover {
                background: #2563eb;
            }

            .btn-export {
                background: #6b7280;
                color: white;
            }

            .btn-export:hover {
                background: #4b5563;
            }

            .report-actions {
                display: flex;
                gap: 10px;
            }

            .bank-accounts-list, .qr-codes-list {
                display: grid;
                gap: 15px;
            }

            .bank-account-card, .qr-code-card {
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                border-radius: 8px;
                padding: 20px;
                transition: all 0.3s ease;
            }

            .bank-account-card:hover, .qr-code-card:hover {
                box-shadow: 0 4px 12px rgba(0,0,0,0.1);
            }

            .account-header, .qr-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 15px;
            }

            .account-name, .qr-name {
                font-weight: 600;
                color: #1e293b;
                font-size: 16px;
            }

            .account-status, .qr-status {
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 12px;
                font-weight: 600;
            }

            .account-status.active, .qr-status.active {
                background: #d1fae5;
                color: #065f46;
            }

            .account-status.inactive, .qr-status.inactive {
                background: #fee2e2;
                color: #991b1b;
            }

            .account-details, .qr-details {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
                margin-bottom: 15px;
            }

            .detail-item {
                display: flex;
                flex-direction: column;
            }

            .detail-label {
                font-size: 12px;
                color: #64748b;
                margin-bottom: 2px;
            }

            .detail-value {
                font-weight: 500;
                color: #1e293b;
            }

            .account-actions, .qr-actions {
                display: flex;
                gap: 8px;
            }

            .btn-edit, .btn-delete, .btn-activate, .btn-deactivate {
                padding: 6px 12px;
                border: none;
                border-radius: 4px;
                cursor: pointer;
                font-size: 12px;
                font-weight: 500;
                transition: all 0.3s ease;
            }

            .btn-edit {
                background: #3b82f6;
                color: white;
            }

            .btn-delete {
                background: #ef4444;
                color: white;
            }

            .btn-activate {
                background: #10b981;
                color: white;
            }

            .btn-deactivate {
                background: #6b7280;
                color: white;
            }

            .settings-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
                gap: 20px;
            }

            .setting-card {
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                border-radius: 8px;
                padding: 20px;
            }

            .setting-card h4 {
                color: #374151;
                margin-bottom: 15px;
                padding-bottom: 10px;
                border-bottom: 1px solid #e2e8f0;
            }

            .setting-form {
                display: flex;
                flex-direction: column;
                gap: 15px;
            }

            .form-group {
                display: flex;
                flex-direction: column;
            }

            .form-group label {
                font-size: 14px;
                font-weight: 500;
                color: #374151;
                margin-bottom: 5px;
            }

            .form-group input, .form-group textarea {
                padding: 8px 12px;
                border: 1px solid #d1d5db;
                border-radius: 6px;
                font-size: 14px;
                transition: border-color 0.3s ease;
            }

            .form-group input:focus, .form-group textarea:focus {
                outline: none;
                border-color: #3b82f6;
                box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
            }

            .reports-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
                gap: 20px;
            }

            .report-card {
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                border-radius: 8px;
                padding: 20px;
            }

            .report-card h4 {
                color: #374151;
                margin-bottom: 15px;
                padding-bottom: 10px;
                border-bottom: 1px solid #e2e8f0;
            }

            .report-content {
                min-height: 150px;
            }

            .stat-item {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 8px 0;
                border-bottom: 1px solid #e2e8f0;
            }

            .stat-item:last-child {
                border-bottom: none;
            }

            .stat-label {
                color: #64748b;
                font-size: 14px;
            }

            .stat-value {
                font-weight: 600;
                color: #1e293b;
            }

            .modal {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                display: none;
                align-items: center;
                justify-content: center;
                z-index: 10000;
            }

            .modal-content {
                background: white;
                border-radius: 12px;
                padding: 24px;
                max-width: 500px;
                width: 90%;
                max-height: 80vh;
                overflow-y: auto;
            }

            .modal-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 20px;
                padding-bottom: 15px;
                border-bottom: 1px solid #e2e8f0;
            }

            .modal-header h3 {
                color: #1e293b;
                margin: 0;
            }

            .modal-close {
                background: none;
                border: none;
                font-size: 24px;
                cursor: pointer;
                color: #6b7280;
            }

            .modal-body {
                margin-bottom: 20px;
            }

            .modal-footer {
                display: flex;
                gap: 10px;
                justify-content: flex-end;
            }

            .btn-cancel {
                padding: 8px 16px;
                border: 1px solid #d1d5db;
                background: white;
                color: #374151;
                border-radius: 6px;
                cursor: pointer;
            }

            .btn-submit {
                padding: 8px 16px;
                border: none;
                background: #3b82f6;
                color: white;
                border-radius: 6px;
                cursor: pointer;
            }

            .file-upload-area {
                border: 2px dashed #d1d5db;
                border-radius: 8px;
                padding: 40px 20px;
                text-align: center;
                cursor: pointer;
                transition: all 0.3s ease;
            }

            .file-upload-area:hover {
                border-color: #3b82f6;
                background: #f8fafc;
            }

            .file-upload-area.dragover {
                border-color: #3b82f6;
                background: #eff6ff;
            }

            .upload-icon {
                font-size: 48px;
                color: #9ca3af;
                margin-bottom: 10px;
            }

            .upload-text {
                color: #6b7280;
                margin-bottom: 5px;
            }

            .upload-hint {
                font-size: 12px;
                color: #9ca3af;
            }

            .loading {
                text-align: center;
                padding: 20px;
                color: #6b7280;
            }
        `;
        document.head.appendChild(style);
    }

    // Setup modals
    setupModals() {
        // Bank Account Modal
        const bankModal = document.createElement('div');
        bankModal.id = 'bank-account-modal';
        bankModal.className = 'modal';
        bankModal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Add Bank Account</h3>
                    <button class="modal-close" onclick="adminControlsManager.closeModal('bank-account-modal')">&times;</button>
                </div>
                <div class="modal-body">
                    <form id="bank-account-form">
                        <div class="form-group">
                            <label>Bank Name *</label>
                            <input type="text" id="bank-name" required>
                        </div>
                        <div class="form-group">
                            <label>Account Holder Name *</label>
                            <input type="text" id="account-holder" required>
                        </div>
                        <div class="form-group">
                            <label>Account Number *</label>
                            <input type="text" id="account-number" required>
                        </div>
                        <div class="form-group">
                            <label>IFSC Code *</label>
                            <input type="text" id="ifsc-code" required>
                        </div>
                        <div class="form-group">
                            <label>Branch Name</label>
                            <input type="text" id="branch-name">
                        </div>
                        <div class="form-group">
                            <label>Account Type</label>
                            <select id="account-type">
                                <option value="savings">Savings</option>
                                <option value="current">Current</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Status</label>
                            <select id="account-status">
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" onclick="adminControlsManager.closeModal('bank-account-modal')">Cancel</button>
                    <button class="btn-submit" onclick="adminControlsManager.saveBankAccount()">Save Account</button>
                </div>
            </div>
        `;

        // QR Upload Modal
        const qrModal = document.createElement('div');
        qrModal.id = 'qr-upload-modal';
        qrModal.className = 'modal';
        qrModal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>Upload QR Code</h3>
                    <button class="modal-close" onclick="adminControlsManager.closeModal('qr-upload-modal')">&times;</button>
                </div>
                <div class="modal-body">
                    <form id="qr-upload-form">
                        <div class="form-group">
                            <label>QR Code Name *</label>
                            <input type="text" id="qr-name" required>
                        </div>
                        <div class="form-group">
                            <label>Payment Method *</label>
                            <select id="payment-method" required>
                                <option value="upi">UPI</option>
                                <option value="wallet">Wallet</option>
                                <option value="card">Card</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>QR Code Image *</label>
                            <div class="file-upload-area" onclick="document.getElementById('qr-image').click()">
                                <div class="upload-icon">
                                    <i class="fas fa-cloud-upload-alt"></i>
                                </div>
                                <div class="upload-text">Click to upload QR code image</div>
                                <div class="upload-hint">PNG, JPG, JPEG up to 5MB</div>
                                <input type="file" id="qr-image" accept="image/*" style="display: none;" onchange="adminControlsManager.handleFileSelect(event)">
                            </div>
                            <div id="file-preview" style="display: none; margin-top: 10px;">
                                <img id="preview-image" style="max-width: 200px; max-height: 200px; border-radius: 8px;">
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Description</label>
                            <textarea id="qr-description" rows="3"></textarea>
                        </div>
                        <div class="form-group">
                            <label>Status</label>
                            <select id="qr-status">
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>
                    </form>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" onclick="adminControlsManager.closeModal('qr-upload-modal')">Cancel</button>
                    <button class="btn-submit" onclick="adminControlsManager.saveQRCode()">Upload QR Code</button>
                </div>
            </div>
        `;

        document.body.appendChild(bankModal);
        document.body.appendChild(qrModal);
    }

    // Show tab
    showTab(tabName) {
        // Hide all tabs
        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        // Show selected tab
        document.getElementById(`${tabName}-tab`).classList.add('active');
        event.target.classList.add('active');

        // Load tab data
        switch (tabName) {
            case 'bank-accounts':
                this.loadBankAccounts();
                break;
            case 'qr-codes':
                this.loadQRCodes();
                break;
            case 'reports':
                this.loadReports();
                break;
        }
    }

    // Open bank account modal
    openBankAccountModal() {
        document.getElementById('bank-account-modal').style.display = 'flex';
    }

    // Open QR upload modal
    openQRUploadModal() {
        document.getElementById('qr-upload-modal').style.display = 'flex';
    }

    // Close modal
    closeModal(modalId) {
        document.getElementById(modalId).style.display = 'none';
    }

    // Handle file select
    handleFileSelect(event) {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                document.getElementById('preview-image').src = e.target.result;
                document.getElementById('file-preview').style.display = 'block';
            };
            reader.readAsDataURL(file);
        }
    }

    // Save bank account
    async saveBankAccount() {
        const form = document.getElementById('bank-account-form');
        if (!form) return;

        const isEditing = !!this.editingBankAccountId;
        const payload = {
            bankName: document.getElementById('bank-name').value,
            accountHolder: document.getElementById('account-holder').value,
            accountNumber: document.getElementById('account-number').value,
            ifscCode: document.getElementById('ifsc-code').value,
            branchName: document.getElementById('branch-name').value,
            accountType: document.getElementById('account-type').value,
            status: document.getElementById('account-status').value,
            createdBy: this.currentAdmin?.id
        };

        try {
            if (isEditing) {
                await this.backendRequest(
                    'PUT',
                    `/api/admin/bank-accounts/${encodeURIComponent(this.editingBankAccountId)}`,
                    { body: { ...payload } }
                );
                if (window.notificationManager) window.notificationManager.success('Bank account updated successfully!');
            } else {
                // Let backend create the document ID.
                const data = await this.backendRequest(
                    'POST',
                    '/api/admin/bank-accounts',
                    { body: payload }
                );
                if (window.notificationManager) window.notificationManager.success('Bank account added successfully!');
            }

            this.editingBankAccountId = null;
            this.closeModal('bank-account-modal');
            await this.loadBankAccounts();
            form.reset();

        } catch (error) {
            console.error('Error saving bank account:', error);
            if (window.notificationManager) {
                window.notificationManager.error('Failed to save bank account');
            }
        }
    }

    // Save QR code
    async saveQRCode() {
        const form = document.getElementById('qr-upload-form');
        const fileInput = document.getElementById('qr-image');

        const isEditing = !!this.editingQRCodeId;
        let imageData = null;

        if (fileInput.files && fileInput.files[0]) {
            imageData = await this.convertFileToBase64(fileInput.files[0]);
        } else if (isEditing) {
            const existing = this.qrCodes.find(q => q.id === this.editingQRCodeId);
            imageData = existing?.imageData || null;
        }

        if (!imageData) {
            if (window.notificationManager) window.notificationManager.warning('Please select a QR code image');
            return;
        }

        const payload = {
            name: document.getElementById('qr-name').value,
            paymentMethod: document.getElementById('payment-method').value,
            description: document.getElementById('qr-description').value,
            status: document.getElementById('qr-status').value,
            imageData,
            createdBy: this.currentAdmin?.id
        };

        try {
            if (isEditing) {
                await this.backendRequest(
                    'PUT',
                    `/api/admin/qr-codes/${encodeURIComponent(this.editingQRCodeId)}`,
                    { body: { ...payload } }
                );
                if (window.notificationManager) window.notificationManager.success('QR code updated successfully!');
            } else {
                await this.backendRequest(
                    'POST',
                    '/api/admin/qr-codes',
                    { body: payload }
                );
                if (window.notificationManager) window.notificationManager.success('QR code uploaded successfully!');
            }

            this.editingQRCodeId = null;
            this.closeModal('qr-upload-modal');
            await this.loadQRCodes();
            form.reset();
            document.getElementById('file-preview').style.display = 'none';

        } catch (error) {
            console.error('Error saving QR code:', error);
            if (window.notificationManager) {
                window.notificationManager.error('Failed to upload QR code');
            }
        }
    }

    // Convert file to base64
    convertFileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    }

    // Load bank accounts
    async loadBankAccounts() {
        try {
            const data = await this.backendRequest('GET', '/api/admin/bank-accounts');
            this.bankAccounts = Array.isArray(data) ? data : (data?.rows || []);
        } catch (error) {
            console.error('Error loading bank accounts:', error);
            this.bankAccounts = [];
        }
        this.updateBankAccountsDisplay();
    }

    // Update bank accounts display
    updateBankAccountsDisplay() {
        const accountsList = document.getElementById('bank-accounts-list');
        if (!accountsList) return;

        if (this.bankAccounts.length === 0) {
            accountsList.innerHTML = '<div class="loading">No bank accounts found</div>';
            return;
        }

        accountsList.innerHTML = this.bankAccounts.map(account => `
            <div class="bank-account-card">
                <div class="account-header">
                    <div class="account-name">${account.bankName}</div>
                    <div class="account-status ${account.status}">${account.status.toUpperCase()}</div>
                </div>
                <div class="account-details">
                    <div class="detail-item">
                        <div class="detail-label">Account Holder</div>
                        <div class="detail-value">${account.accountHolder}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">Account Number</div>
                        <div class="detail-value">****${account.accountNumber.slice(-4)}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">IFSC Code</div>
                        <div class="detail-value">${account.ifscCode}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">Account Type</div>
                        <div class="detail-value">${account.accountType}</div>
                    </div>
                </div>
                <div class="account-actions">
                    <button class="btn-edit" onclick="adminControlsManager.editBankAccount('${account.id}')">Edit</button>
                    <button class="btn-${account.status === 'active' ? 'deactivate' : 'activate'}" 
                            onclick="adminControlsManager.toggleBankAccountStatus('${account.id}')">
                        ${account.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
                    <button class="btn-delete" onclick="adminControlsManager.deleteBankAccount('${account.id}')">Delete</button>
                </div>
            </div>
        `).join('');
    }

    // Load QR codes
    async loadQRCodes() {
        try {
            const data = await this.backendRequest('GET', '/api/admin/qr-codes');
            this.qrCodes = Array.isArray(data) ? data : (data?.rows || []);
        } catch (error) {
            console.error('Error loading QR codes:', error);
            this.qrCodes = [];
        }
        this.updateQRCodesDisplay();
    }

    // Update QR codes display
    updateQRCodesDisplay() {
        const qrList = document.getElementById('qr-codes-list');
        if (!qrList) return;

        if (this.qrCodes.length === 0) {
            qrList.innerHTML = '<div class="loading">No QR codes found</div>';
            return;
        }

        qrList.innerHTML = this.qrCodes.map(qr => `
            <div class="qr-code-card">
                <div class="qr-header">
                    <div class="qr-name">${qr.name}</div>
                    <div class="qr-status ${qr.status}">${qr.status.toUpperCase()}</div>
                </div>
                <div class="qr-details">
                    <div class="detail-item">
                        <div class="detail-label">Payment Method</div>
                        <div class="detail-value">${qr.paymentMethod.toUpperCase()}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">Description</div>
                        <div class="detail-value">${qr.description || 'No description'}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">Created</div>
                        <div class="detail-value">${this.formatDate(qr.createdAt)}</div>
                    </div>
                </div>
                <div class="qr-image-preview">
                    <img src="${qr.imageData}" alt="QR Code" style="max-width: 100px; max-height: 100px; border-radius: 4px;">
                </div>
                <div class="qr-actions">
                    <button class="btn-edit" onclick="adminControlsManager.editQRCode('${qr.id}')">Edit</button>
                    <button class="btn-${qr.status === 'active' ? 'deactivate' : 'activate'}" 
                            onclick="adminControlsManager.toggleQRCodeStatus('${qr.id}')">
                        ${qr.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
                    <button class="btn-delete" onclick="adminControlsManager.deleteQRCode('${qr.id}')">Delete</button>
                </div>
            </div>
        `).join('');
    }

    // Load reports
    loadReports() {
        this.loadStudentStats();
        this.loadFeeStats();
        this.loadAttendanceStats();
    }

    // Load student statistics
    async loadStudentStats() {
        try {
            const [students, faculty] = await Promise.all([
                this.backendRequest('GET', '/api/students'),
                this.backendRequest('GET', '/api/faculty'),
            ]);

            const safeStudents = Array.isArray(students) ? students : [];
            const safeFaculty = Array.isArray(faculty) ? faculty : [];

            const stats = {
                totalStudents: safeStudents.length,
                totalFaculty: safeFaculty.length,
                // Backend endpoints for parents list aren't implemented yet.
                totalParents: 0,
                activeStudents: safeStudents.filter(s => s.status === 'active').length,
                pendingRegistrations: safeStudents.filter(s => s.status === 'pending').length
            };

            const el = document.getElementById('student-stats');
            if (!el) return;

            el.innerHTML = `
                <div class="stat-item">
                    <span class="stat-label">Total Students</span>
                    <span class="stat-value">${stats.totalStudents}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Active Students</span>
                    <span class="stat-value">${stats.activeStudents}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Total Faculty</span>
                    <span class="stat-value">${stats.totalFaculty}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Total Parents</span>
                    <span class="stat-value">${stats.totalParents}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Pending Registrations</span>
                    <span class="stat-value">${stats.pendingRegistrations}</span>
                </div>
            `;
        } catch (error) {
            console.error('Error loading student stats:', error);
            if (window.notificationManager) window.notificationManager.error('Failed to load student statistics');
        }
    }

    // Load fee statistics
    loadFeeStats() {
        // Simulate fee statistics
        const stats = {
            totalFees: 1500000,
            collectedFees: 1200000,
            pendingFees: 300000,
            collectionRate: 80
        };

        document.getElementById('fee-stats').innerHTML = `
            <div class="stat-item">
                <span class="stat-label">Total Fees</span>
                <span class="stat-value">₹${stats.totalFees.toLocaleString()}</span>
            </div>
            <div class="stat-item">
                <span class="stat-label">Collected Fees</span>
                <span class="stat-value">₹${stats.collectedFees.toLocaleString()}</span>
            </div>
            <div class="stat-item">
                <span class="stat-label">Pending Fees</span>
                <span class="stat-value">₹${stats.pendingFees.toLocaleString()}</span>
            </div>
            <div class="stat-item">
                <span class="stat-label">Collection Rate</span>
                <span class="stat-value">${stats.collectionRate}%</span>
            </div>
        `;
    }

    // Load attendance statistics
    loadAttendanceStats() {
        // Simulate attendance statistics
        const stats = {
            totalAttendance: 2500,
            presentDays: 2200,
            absentDays: 300,
            attendanceRate: 88
        };

        document.getElementById('attendance-stats').innerHTML = `
            <div class="stat-item">
                <span class="stat-label">Total Attendance</span>
                <span class="stat-value">${stats.totalAttendance}</span>
            </div>
            <div class="stat-item">
                <span class="stat-label">Present Days</span>
                <span class="stat-value">${stats.presentDays}</span>
            </div>
            <div class="stat-item">
                <span class="stat-label">Absent Days</span>
                <span class="stat-value">${stats.absentDays}</span>
            </div>
            <div class="stat-item">
                <span class="stat-label">Attendance Rate</span>
                <span class="stat-value">${stats.attendanceRate}%</span>
            </div>
        `;
    }

    // Export report
    async exportReport(type) {
        try {
            const data = await this.backendRequest('GET', '/api/admin/reports/export', { query: { type } });
            const rows = Array.isArray(data?.rows) ? data.rows : [];
            const filename = data?.filename || `${type}_report.csv`;

            if (rows.length === 0) {
                if (window.notificationManager) window.notificationManager.warning('No data available to export');
                return;
            }

            this.downloadCSV(rows, filename);
        } catch (error) {
            console.error('Error exporting report:', error);
            if (window.notificationManager) window.notificationManager.error('Failed to export report');
        }
    }

    // Download CSV
    downloadCSV(data, filename) {
        const csv = this.convertToCSV(data);
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        window.URL.revokeObjectURL(url);

        if (window.notificationManager) {
            window.notificationManager.success(`Report exported as ${filename}`);
        }
    }

    // Convert to CSV
    convertToCSV(data) {
        if (!data || !data.length) return '';
        
        const headers = Object.keys(data[0]);
        const csvHeaders = headers.join(',');
        const csvRows = data.map(row => 
            headers.map(header => `"${row[header] || ''}"`).join(',')
        );
        
        return [csvHeaders, ...csvRows].join('\n');
    }

    // Format date
    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }

    // Edit bank account (pre-fills modal inputs)
    editBankAccount(accountId) {
        const account = this.bankAccounts.find(a => a.id === accountId);
        if (!account) return;

        this.editingBankAccountId = accountId;
        this.openBankAccountModal();

        document.getElementById('bank-name').value = account.bankName || '';
        document.getElementById('account-holder').value = account.accountHolder || '';
        document.getElementById('account-number').value = account.accountNumber || '';
        document.getElementById('ifsc-code').value = account.ifscCode || '';
        document.getElementById('branch-name').value = account.branchName || '';
        document.getElementById('account-type').value = account.accountType || 'savings';
        document.getElementById('account-status').value = account.status || 'active';
    }

    // Edit QR code (pre-fills modal inputs; image preview uses existing base64)
    editQRCode(qrId) {
        const qr = this.qrCodes.find(q => q.id === qrId);
        if (!qr) return;

        this.editingQRCodeId = qrId;
        this.openQRUploadModal();

        document.getElementById('qr-name').value = qr.name || '';
        document.getElementById('payment-method').value = qr.paymentMethod || 'upi';
        document.getElementById('qr-description').value = qr.description || '';
        document.getElementById('qr-status').value = qr.status || 'active';

        const preview = document.getElementById('file-preview');
        const img = document.getElementById('preview-image');
        if (img && preview) {
            img.src = qr.imageData || '';
            preview.style.display = qr.imageData ? 'block' : 'none';
        }
    }

    // Toggle bank account status
    async toggleBankAccountStatus(accountId) {
        const account = this.bankAccounts.find(a => a.id === accountId);
        if (account) {
            const newStatus = account.status === 'active' ? 'inactive' : 'active';
            await this.backendRequest(
                'PUT',
                `/api/admin/bank-accounts/${encodeURIComponent(accountId)}`,
                { body: { status: newStatus } }
            );
            account.status = newStatus;
            this.updateBankAccountsDisplay();
            
            if (window.notificationManager) {
                window.notificationManager.success(`Bank account ${account.status}d successfully`);
            }
        }
    }

    // Toggle QR code status
    async toggleQRCodeStatus(qrId) {
        const qr = this.qrCodes.find(q => q.id === qrId);
        if (qr) {
            const newStatus = qr.status === 'active' ? 'inactive' : 'active';
            await this.backendRequest(
                'PUT',
                `/api/admin/qr-codes/${encodeURIComponent(qrId)}`,
                { body: { status: newStatus } }
            );
            qr.status = newStatus;
            this.updateQRCodesDisplay();
            
            if (window.notificationManager) {
                window.notificationManager.success(`QR code ${qr.status}d successfully`);
            }
        }
    }

    // Delete bank account
    deleteBankAccount(accountId) {
        if (window.notificationManager) {
            window.notificationManager.confirm(
                'Are you sure you want to delete this bank account?',
                async () => {
                    try {
                        await this.backendRequest(
                            'DELETE',
                            `/api/admin/bank-accounts/${encodeURIComponent(accountId)}`
                        );
                        this.bankAccounts = this.bankAccounts.filter(a => a.id !== accountId);
                        this.updateBankAccountsDisplay();
                        window.notificationManager.success('Bank account deleted successfully');
                    } catch (error) {
                        console.error('Error deleting bank account:', error);
                        window.notificationManager.error('Failed to delete bank account');
                    }
                }
            );
        }
    }

    // Delete QR code
    deleteQRCode(qrId) {
        if (window.notificationManager) {
            window.notificationManager.confirm(
                'Are you sure you want to delete this QR code?',
                async () => {
                    try {
                        await this.backendRequest(
                            'DELETE',
                            `/api/admin/qr-codes/${encodeURIComponent(qrId)}`
                        );
                        this.qrCodes = this.qrCodes.filter(q => q.id !== qrId);
                        this.updateQRCodesDisplay();
                        window.notificationManager.success('QR code deleted successfully');
                    } catch (error) {
                        console.error('Error deleting QR code:', error);
                        window.notificationManager.error('Failed to delete QR code');
                    }
                }
            );
        }
    }

    // Save school information
    async saveSchoolInfo() {
        const schoolInfo = {
            name: document.getElementById('school-name').value,
            address: document.getElementById('school-address').value,
            phone: document.getElementById('school-phone').value
        };
        await this.backendRequest('POST', '/api/admin/settings', { body: { school_info: schoolInfo } });
        if (window.notificationManager) window.notificationManager.success('School information saved successfully');
    }

    // Save fee configuration
    async saveFeeConfig() {
        const feeConfig = {
            defaultFee: document.getElementById('default-fee').value,
            lateFeePercentage: document.getElementById('late-fee-percentage').value,
            paymentDueDays: document.getElementById('payment-due-days').value
        };
        await this.backendRequest('POST', '/api/admin/settings', { body: { fee_config: feeConfig } });
        if (window.notificationManager) window.notificationManager.success('Fee configuration saved successfully');
    }

    // Save attendance configuration
    async saveAttendanceConfig() {
        const attendanceConfig = {
            minAttendance: document.getElementById('min-attendance').value,
            workingDays: document.getElementById('working-days').value,
            autoAbsentHours: document.getElementById('auto-absent-hours').value
        };
        await this.backendRequest('POST', '/api/admin/settings', { body: { attendance_config: attendanceConfig } });
        if (window.notificationManager) window.notificationManager.success('Attendance configuration saved successfully');
    }
}

// Initialize admin controls manager
window.adminControlsManager = new AdminControlsManager();

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AdminControlsManager;
}
