(() => {
    'use strict';

    const STATUSES = ['Applied', 'Phone Screen', 'Interview', 'Offer', 'Rejected'];
    const STORAGE_KEY = 'jobApplications';

    let applications = [];
    let editingId = null;

    // DOM Elements
    const addBtn = document.getElementById('addBtn');
    const modalOverlay = document.getElementById('modalOverlay');
    const modalClose = document.getElementById('modalClose');
    const modalTitle = document.getElementById('modalTitle');
    const appForm = document.getElementById('appForm');
    const cancelBtn = document.getElementById('cancelBtn');
    const searchInput = document.getElementById('searchInput');

    // Form fields
    const fields = {
        company: document.getElementById('company'),
        role: document.getElementById('role'),
        dateApplied: document.getElementById('dateApplied'),
        status: document.getElementById('status'),
        salary: document.getElementById('salary'),
        url: document.getElementById('url'),
        notes: document.getElementById('notes')
    };

    // Load data
    function loadApplications() {
        try {
            const data = localStorage.getItem(STORAGE_KEY);
            applications = data ? JSON.parse(data) : [];
        } catch {
            applications = [];
        }
    }

    function saveApplications() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(applications));
    }

    // Generate unique ID
    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    }

    // Stats
    function updateStats() {
        const total = applications.length;
        const responded = applications.filter(a => a.status !== 'Applied').length;
        const interviews = applications.filter(a => a.status === 'Interview').length;
        const offers = applications.filter(a => a.status === 'Offer').length;
        const responseRate = total > 0 ? Math.round((responded / total) * 100) : 0;

        document.getElementById('statTotal').textContent = total;
        document.getElementById('statResponse').textContent = responseRate + '%';
        document.getElementById('statInterviews').textContent = interviews;
        document.getElementById('statOffers').textContent = offers;
    }

    // Render
    function render() {
        const query = searchInput.value.toLowerCase().trim();

        const columnIds = {
            'Applied': 'colApplied',
            'Phone Screen': 'colPhoneScreen',
            'Interview': 'colInterview',
            'Offer': 'colOffer',
            'Rejected': 'colRejected'
        };

        const countIds = {
            'Applied': 'countApplied',
            'Phone Screen': 'countPhoneScreen',
            'Interview': 'countInterview',
            'Offer': 'countOffer',
            'Rejected': 'countRejected'
        };

        // Clear columns
        STATUSES.forEach(s => {
            document.getElementById(columnIds[s]).innerHTML = '';
        });

        // Filter and group
        const counts = {};
        STATUSES.forEach(s => counts[s] = 0);

        const filtered = applications.filter(app => {
            if (!query) return true;
            return app.company.toLowerCase().includes(query) ||
                   app.role.toLowerCase().includes(query);
        });

        // Sort by date (newest first)
        filtered.sort((a, b) => {
            if (!a.dateApplied) return 1;
            if (!b.dateApplied) return -1;
            return new Date(b.dateApplied) - new Date(a.dateApplied);
        });

        filtered.forEach(app => {
            counts[app.status] = (counts[app.status] || 0) + 1;
            const card = createCard(app);
            document.getElementById(columnIds[app.status]).appendChild(card);
        });

        STATUSES.forEach(s => {
            document.getElementById(countIds[s]).textContent = counts[s];
        });

        updateStats();
    }

    function createCard(app) {
        const card = document.createElement('div');
        card.className = 'app-card';
        card.draggable = true;
        card.dataset.id = app.id;

        let html = '';

        // Company name + link
        html += '<div class="card-company">';
        html += `<span>${escapeHtml(app.company)}</span>`;
        if (app.url) {
            html += `<a href="${escapeHtml(app.url)}" target="_blank" rel="noopener">View</a>`;
        }
        html += '</div>';

        // Role
        html += `<div class="card-role">${escapeHtml(app.role)}</div>`;

        // Meta (date + salary)
        html += '<div class="card-meta">';
        html += `<span>${app.dateApplied || 'No date'}</span>`;
        if (app.salary) {
            html += `<span class="card-salary">${escapeHtml(app.salary)}</span>`;
        }
        html += '</div>';

        // Notes
        if (app.notes) {
            html += `<div class="card-notes">${escapeHtml(app.notes)}</div>`;
        }

        // Status buttons
        html += '<div class="card-status-btns">';
        STATUSES.forEach(s => {
            const active = s === app.status ? ' active' : '';
            html += `<button data-move="${s}" class="${active}">${s}</button>`;
        });
        html += '</div>';

        // Actions
        html += '<div class="card-actions">';
        html += `<button class="btn btn-sm btn-secondary edit-btn">Edit</button>`;
        html += `<button class="btn btn-sm btn-danger delete-btn">Delete</button>`;
        html += '</div>';

        card.innerHTML = html;

        // Status change buttons
        card.querySelectorAll('[data-move]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const newStatus = btn.dataset.move;
                if (newStatus !== app.status) {
                    app.status = newStatus;
                    saveApplications();
                    render();
                }
            });
        });

        // Edit
        card.querySelector('.edit-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            openEditModal(app);
        });

        // Delete
        card.querySelector('.delete-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            if (confirm(`Delete application for ${app.role} at ${app.company}?`)) {
                applications = applications.filter(a => a.id !== app.id);
                saveApplications();
                render();
            }
        });

        // Drag events
        card.addEventListener('dragstart', (e) => {
            card.classList.add('dragging');
            e.dataTransfer.setData('text/plain', app.id);
            e.dataTransfer.effectAllowed = 'move';
        });

        card.addEventListener('dragend', () => {
            card.classList.remove('dragging');
        });

        return card;
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // Drag & Drop on columns
    function setupDragDrop() {
        document.querySelectorAll('.kanban-column').forEach(col => {
            const cardsArea = col.querySelector('.column-cards');

            cardsArea.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                col.classList.add('drag-over');
            });

            cardsArea.addEventListener('dragleave', () => {
                col.classList.remove('drag-over');
            });

            cardsArea.addEventListener('drop', (e) => {
                e.preventDefault();
                col.classList.remove('drag-over');
                const id = e.dataTransfer.getData('text/plain');
                const newStatus = col.dataset.status;
                const app = applications.find(a => a.id === id);
                if (app && app.status !== newStatus) {
                    app.status = newStatus;
                    saveApplications();
                    render();
                }
            });
        });
    }

    // Modal
    function openModal() {
        modalOverlay.classList.add('active');
        fields.company.focus();
    }

    function closeModal() {
        modalOverlay.classList.remove('active');
        appForm.reset();
        editingId = null;
        modalTitle.textContent = 'Add Application';
    }

    function openEditModal(app) {
        editingId = app.id;
        modalTitle.textContent = 'Edit Application';
        fields.company.value = app.company;
        fields.role.value = app.role;
        fields.dateApplied.value = app.dateApplied || '';
        fields.status.value = app.status;
        fields.salary.value = app.salary || '';
        fields.url.value = app.url || '';
        fields.notes.value = app.notes || '';
        openModal();
    }

    // Form submit
    appForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const data = {
            company: fields.company.value.trim(),
            role: fields.role.value.trim(),
            dateApplied: fields.dateApplied.value,
            status: fields.status.value,
            salary: fields.salary.value.trim(),
            url: fields.url.value.trim(),
            notes: fields.notes.value.trim()
        };

        if (!data.company || !data.role) return;

        if (editingId) {
            const app = applications.find(a => a.id === editingId);
            if (app) {
                Object.assign(app, data);
            }
        } else {
            data.id = generateId();
            if (!data.dateApplied) {
                data.dateApplied = new Date().toISOString().split('T')[0];
            }
            applications.push(data);
        }

        saveApplications();
        closeModal();
        render();
    });

    // Events
    addBtn.addEventListener('click', () => {
        editingId = null;
        modalTitle.textContent = 'Add Application';
        fields.dateApplied.value = new Date().toISOString().split('T')[0];
        openModal();
    });

    modalClose.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);

    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeModal();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });

    searchInput.addEventListener('input', render);

    // Init
    loadApplications();
    setupDragDrop();
    render();
})();
