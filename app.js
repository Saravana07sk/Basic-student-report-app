/**
 * Student Report System - Application Logic
 * Mocks a backend database using LocalStorage.
 */

const DB_KEY = 'college_complaints_db';

// State Management
const state = {
    currentUser: null, // { email, role: 'student' | 'admin' }
    complaints: [],
    // Complaint Structure: 
    // { id, email, title, department, description, proof, status, createdAt }
};

// Utilities for DB
function loadDB() {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
        state.complaints = JSON.parse(raw);
    } else {
        // Seed some demo data
        const oldDate = new Date();
        oldDate.setDate(oldDate.getDate() - 20); // 20 days ago (Esclated demo)
        
        state.complaints = [
            {
                id: '1001',
                email: 'demo@student.edu',
                title: 'WiFi in Hostel A is down',
                department: 'IT Support',
                description: 'The WiFi router on the 3rd floor has been completely offline since last night.',
                proof: '',
                status: 'Pending',
                createdAt: new Date().toISOString()
            },
            {
                id: '1002',
                email: 'demo@student.edu',
                title: 'Broken window in Lecture Hall 4',
                department: 'Maintenance',
                description: 'There is a shattered window that needs urgent replacement.',
                proof: '',
                status: 'In Progress',
                createdAt: oldDate.toISOString() // This will show as Escalated
            }
        ];
        saveDB();
    }
    recalculateStatuses();
}

function saveDB() {
    localStorage.setItem(DB_KEY, JSON.stringify(state.complaints));
}

// 15-day deadline logic
function recalculateStatuses() {
    let changed = false;
    const now = new Date();
    
    state.complaints.forEach(c => {
        if (c.status !== 'Resolved' && c.status !== 'Escalation Pending') {
            const created = new Date(c.createdAt);
            const diffTime = Math.abs(now - created);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
            
            if (diffDays > 15) {
                c.status = 'Escalation Pending';
                changed = true;
            }
        }
    });

    if (changed) saveDB();
}

function getDaysRemaining(createdAt, status) {
    if (status === 'Resolved') return 'Done';
    const created = new Date(createdAt);
    const now = new Date();
    const diffTime = Math.abs(now - created);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    const remaining = 15 - diffDays;
    if (remaining < 0) return 'Escalated';
    if (remaining === 0) return 'Due Today';
    return `${remaining} days`;
}

// UI Controllers
const app = {
    init() {
        loadDB();
        this.bindEvents();
        
        // Check session
        const session = sessionStorage.getItem('user_session');
        if (session) {
            state.currentUser = JSON.parse(session);
            this.handleLoginSuccess();
        } else {
            this.showView('login');
        }
    },

    bindEvents() {
        // Login
        document.getElementById('login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const role = document.getElementById('role').value;
            
            state.currentUser = { email, role };
            sessionStorage.setItem('user_session', JSON.stringify(state.currentUser));
            
            this.handleLoginSuccess();
            this.showToast(`Logged in successfully as ${role}`);
        });

        // Logout
        document.getElementById('logout-btn').addEventListener('click', () => {
            state.currentUser = null;
            sessionStorage.removeItem('user_session');
            document.getElementById('navbar').classList.add('hidden');
            this.showView('login');
            this.showToast('Logged out');
            document.getElementById('email').value = '';
            document.getElementById('password').value = '';
        });

        // Submit Complaint
        document.getElementById('btn-new-complaint').addEventListener('click', () => {
            this.showView('submit-complaint');
        });

        document.getElementById('complaint-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.createNewComplaint();
        });

        // Modal
        document.getElementById('btn-close-modal').addEventListener('click', this.closeModal);
    },

    handleLoginSuccess() {
        document.getElementById('navbar').classList.remove('hidden');
        document.getElementById('user-greeting').textContent = `Hello, ${state.currentUser.email}`;
        
        if (state.currentUser.role === 'student') {
            this.renderStudentDashboard();
            this.showView('student-dashboard');
        } else {
            this.renderAdminDashboard();
            this.showView('admin-dashboard');
        }
    },

    showView(viewId) {
        document.querySelectorAll('.view').forEach(v => {
            v.classList.add('hidden');
            v.classList.remove('active');
        });
        const view = document.getElementById(`view-${viewId}`);
        view.classList.remove('hidden');
        view.classList.add('active');
        window.scrollTo(0, 0);
    },

    // --- Student Logic ---
    renderStudentDashboard() {
        const myComplaints = state.complaints.filter(c => c.email === state.currentUser.email);
        
        // Update stats
        document.getElementById('stat-total').textContent = myComplaints.length;
        document.getElementById('stat-pending').textContent = myComplaints.filter(c => c.status === 'Pending').length;
        document.getElementById('stat-resolved').textContent = myComplaints.filter(c => c.status === 'Resolved').length;

        const tbody = document.getElementById('student-complaints-tbody');
        const emptyState = document.getElementById('student-empty-state');
        const table = document.querySelector('#view-student-dashboard .table-responsive');
        
        tbody.innerHTML = '';
        
        if (myComplaints.length === 0) {
            emptyState.classList.remove('hidden');
            table.classList.add('hidden');
        } else {
            emptyState.classList.add('hidden');
            table.classList.remove('hidden');
            
            // Sort by newest first
            myComplaints.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).forEach(c => {
                const tr = document.createElement('tr');
                tr.onclick = () => this.openComplaintDetail(c);
                tr.innerHTML = `
                    <td><strong>${this.truncate(c.title, 30)}</strong></td>
                    <td>${c.department}</td>
                    <td>${this.formatDate(c.createdAt)}</td>
                    <td>${this.getBadge(c.status)}</td>
                    <td><strong class="${this.getRemainingClass(c)}">${getDaysRemaining(c.createdAt, c.status)}</strong></td>
                    <td><button class="btn btn-sm btn-secondary" onclick="event.stopPropagation(); app.openComplaintDetail('${c.id}')">View</button></td>
                `;
                tbody.appendChild(tr);
            });
        }
    },

    createNewComplaint() {
        const title = document.getElementById('c-title').value;
        const dept = document.getElementById('c-department').value;
        const desc = document.getElementById('c-desc').value;
        const proof = document.getElementById('c-proof').value;

        const newC = {
            id: 'C' + Math.floor(Math.random() * 100000),
            email: state.currentUser.email,
            title,
            department: dept,
            description: desc,
            proof,
            status: 'Pending',
            createdAt: new Date().toISOString()
        };

        state.complaints.push(newC);
        saveDB();

        // Reset form
        document.getElementById('complaint-form').reset();
        
        this.showToast('Complaint submitted successfully!', 'success');
        this.renderStudentDashboard();
        this.showView('student-dashboard');
    },

    // --- Admin Logic ---
    renderAdminDashboard() {
        // Update stats
        document.getElementById('admin-stat-total').textContent = state.complaints.length;
        document.getElementById('admin-stat-action').textContent = state.complaints.filter(c => c.status === 'Pending' || c.status === 'In Progress').length;
        document.getElementById('admin-stat-escalated').textContent = state.complaints.filter(c => c.status === 'Escalation Pending').length;

        const tbody = document.getElementById('admin-complaints-tbody');
        const emptyState = document.getElementById('admin-empty-state');
        const table = document.querySelector('#view-admin-dashboard .table-responsive');
        
        tbody.innerHTML = '';
        
        if (state.complaints.length === 0) {
            emptyState.classList.remove('hidden');
            table.classList.add('hidden');
        } else {
            emptyState.classList.add('hidden');
            table.classList.remove('hidden');
            
            // Sort to show Escalated and Pending first
            const sorted = [...state.complaints].sort((a,b) => {
                const w = {'Escalation Pending': 1, 'Pending': 2, 'In Progress': 3, 'Resolved': 4};
                return w[a.status] - w[b.status];
            });

            sorted.forEach(c => {
                const tr = document.createElement('tr');
                tr.onclick = () => this.openComplaintDetail(c);
                tr.innerHTML = `
                    <td class="text-muted">#${c.id}</td>
                    <td>${c.email.split('@')[0]}</td>
                    <td><strong>${this.truncate(c.title, 30)}</strong><br><small class="text-muted">${c.department}</small></td>
                    <td>${this.formatDate(c.createdAt)}</td>
                    <td><strong class="${this.getRemainingClass(c)}">${getDaysRemaining(c.createdAt, c.status)}</strong></td>
                    <td>${this.getBadge(c.status)}</td>
                    <td><button class="btn btn-sm btn-primary" onclick="event.stopPropagation(); app.openComplaintDetail('${c.id}')">Manage</button></td>
                `;
                tbody.appendChild(tr);
            });
        }
    },

    // --- Detail Modal ---
    openComplaintDetail(idOrObj) {
        let c = typeof idOrObj === 'string' ? state.complaints.find(x => x.id === idOrObj) : idOrObj;
        if(!c) return;

        const body = document.getElementById('modal-body-content');
        let proofHtml = c.proof ? `<div class="detail-item mt-4"><div class="detail-label">Attached Proof</div><a href="${c.proof}" target="_blank" class="btn-link text-sm">View External Link</a></div>` : '<div class="detail-item mt-4"><div class="detail-label">Attached Proof</div><span class="text-muted text-sm">No proof provided</span></div>';

        body.innerHTML = `
            <div class="detail-grid">
                <div class="split mb-2">
                    <span class="text-muted text-sm">Complaint #${c.id}</span>
                    ${this.getBadge(c.status)}
                </div>
                <h2>${c.title}</h2>
                <div class="detail-item">
                    <div class="detail-label">Submitted By</div>
                    <div class="detail-value">${c.email}</div>
                </div>
                <div class="form-grid" style="gap:1rem;">
                    <div class="detail-item">
                        <div class="detail-label">Department</div>
                        <div class="detail-value">${c.department}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">Date Submitted</div>
                        <div class="detail-value">${this.formatDate(c.createdAt)}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-label">Deadline Status</div>
                        <div class="detail-value"> <strong class="${this.getRemainingClass(c)}">${getDaysRemaining(c.createdAt, c.status)}</strong></div>
                    </div>
                </div>
                <div class="detail-item mt-4">
                    <div class="detail-label">Description</div>
                    <div class="detail-value" style="white-space: pre-wrap; background: #f8fafc; padding: 1rem; border-radius: 6px; border: 1px solid #e2e8f0;">${c.description}</div>
                </div>
                ${proofHtml}
            </div>
        `;

        const footer = document.getElementById('modal-footer-actions');
        footer.innerHTML = '';

        if (state.currentUser.role === 'admin') {
            const select = document.createElement('select');
            select.innerHTML = `
                <option value="Pending" ${c.status === 'Pending' ? 'selected' : ''}>Status: Pending</option>
                <option value="In Progress" ${c.status === 'In Progress' ? 'selected' : ''}>Status: In Progress</option>
                <option value="Resolved" ${c.status === 'Resolved' ? 'selected' : ''}>Status: Resolved</option>
            `;
            const saveBtn = document.createElement('button');
            saveBtn.className = 'btn btn-primary';
            saveBtn.textContent = 'Update Status';
            saveBtn.onclick = () => {
                c.status = select.value;
                recalculateStatuses(); // ensures if it's past 15 days and not resolved, it stays escalated conceptually, though admin can force override.
                if (c.status !== 'Resolved' && getDaysRemaining(c.createdAt, c.status) === 'Escalated') {
                    c.status = 'Escalation Pending';
                }
                saveDB();
                this.closeModal();
                this.renderAdminDashboard();
                this.showToast('Status updated successfully', 'success');
            };

            footer.appendChild(select);
            footer.appendChild(saveBtn);
        } else {
            const closeBtn = document.createElement('button');
            closeBtn.className = 'btn btn-secondary';
            closeBtn.textContent = 'Close';
            closeBtn.onclick = () => this.closeModal();
            footer.appendChild(closeBtn);
        }

        document.getElementById('detail-modal').classList.remove('hidden');
    },

    closeModal() {
        document.getElementById('detail-modal').classList.add('hidden');
    },

    // --- Utils ---
    getBadge(status) {
        const smap = {
            'Pending': 'badge-pending',
            'In Progress': 'badge-progress',
            'Resolved': 'badge-resolved',
            'Escalation Pending': 'badge-escalated'
        };
        return `<span class="badge ${smap[status]}">${status}</span>`;
    },

    getRemainingClass(c) {
        if(c.status === 'Resolved') return 'text-success';
        const rem = getDaysRemaining(c.createdAt, c.status);
        if(rem === 'Escalated') return 'text-danger';
        if(rem === 'Due Today' || rem.startsWith('1 ') || rem.startsWith('2 ')) return 'text-warning';
        return 'text-main';
    },

    formatDate(iso) {
        const d = new Date(iso);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    },

    truncate(str, n) {
        return (str.length > n) ? str.substr(0, n-1) + '&hellip;' : str;
    },

    showToast(message, type = 'success') {
        const t = document.createElement('div');
        t.className = `toast ${type}`;
        t.innerHTML = `
            <span>${type === 'success' ? '✓' : '⚠️'}</span>
            <span>${message}</span>
        `;
        document.getElementById('toast-container').appendChild(t);
        setTimeout(() => {
            t.style.animation = 'slideInRight 0.3s ease reverse forwards';
            setTimeout(() => t.remove(), 300);
        }, 3000);
    }
};

// Start
document.addEventListener('DOMContentLoaded', () => app.init());
