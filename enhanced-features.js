// Sistema de Notificações Melhorado
class NotificationSystem {
    constructor() {
        this.notifications = JSON.parse(localStorage.getItem('notifications') || '[]');
        this.maxNotifications = 50;
        this.init();
    }

    init() {
        this.updateBadge();
        this.setupEventListeners();
    }

    setupEventListeners() {
        // Filtros de notificação
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.filterNotifications(e.target.dataset.filter);
            });
        });
    }

    add(type, title, message, persistent = false) {
        const notification = {
            id: Date.now(),
            type,
            title,
            message,
            timestamp: new Date().toISOString(),
            read: false,
            persistent
        };

        this.notifications.unshift(notification);
        
        // Limitar número de notificações
        if (this.notifications.length > this.maxNotifications) {
            this.notifications = this.notifications.slice(0, this.maxNotifications);
        }

        this.save();
        this.updateBadge();
        this.showToast(notification);
        
        return notification.id;
    }

    showToast(notification) {
        const toast = document.createElement('div');
        toast.className = `notification ${notification.type}`;
        toast.innerHTML = `
            <div class="notification-content">
                <div class="notification-text">
                    <strong>${notification.title}</strong><br>
                    ${notification.message}
                </div>
                <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
            </div>
        `;

        document.body.appendChild(toast);

        // Auto-remover após 5 segundos (exceto persistentes)
        if (!notification.persistent) {
            setTimeout(() => {
                if (toast.parentElement) {
                    toast.remove();
                }
            }, 5000);
        }
    }

    markAsRead(id) {
        const notification = this.notifications.find(n => n.id === id);
        if (notification) {
            notification.read = true;
            this.save();
            this.updateBadge();
        }
    }

    remove(id) {
        this.notifications = this.notifications.filter(n => n.id !== id);
        this.save();
        this.updateBadge();
    }

    clear() {
        this.notifications = [];
        this.save();
        this.updateBadge();
    }

    filterNotifications(filter) {
        const list = document.getElementById('notifications-list');
        const filtered = filter === 'all' 
            ? this.notifications 
            : this.notifications.filter(n => n.type === filter);

        this.renderNotifications(filtered);
    }

    renderNotifications(notifications = this.notifications) {
        const list = document.getElementById('notifications-list');
        
        if (notifications.length === 0) {
            list.innerHTML = '<div class="empty-state">Nenhuma notificação encontrada</div>';
            return;
        }

        list.innerHTML = notifications.map(notification => `
            <div class="notification-item ${notification.type} ${notification.read ? 'read' : 'unread'}">
                <div class="icon">
                    <i class="fas ${this.getIcon(notification.type)}"></i>
                </div>
                <div class="content">
                    <div class="title">${notification.title}</div>
                    <div class="message">${notification.message}</div>
                    <div class="timestamp">${this.formatTimestamp(notification.timestamp)}</div>
                </div>
                <button class="remove-btn" onclick="notificationSystem.remove(${notification.id})">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('');
    }

    getIcon(type) {
        const icons = {
            info: 'fa-info',
            success: 'fa-check',
            warning: 'fa-exclamation-triangle',
            error: 'fa-times'
        };
        return icons[type] || 'fa-info';
    }

    formatTimestamp(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;
        
        if (diff < 60000) return 'Agora mesmo';
        if (diff < 3600000) return `${Math.floor(diff / 60000)}m atrás`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}h atrás`;
        return date.toLocaleDateString('pt-BR');
    }

    updateBadge() {
        const badge = document.getElementById('notification-badge');
        const unreadCount = this.notifications.filter(n => !n.read).length;
        
        if (unreadCount > 0) {
            badge.textContent = unreadCount > 99 ? '99+' : unreadCount;
            badge.style.display = 'block';
        } else {
            badge.style.display = 'none';
        }
    }

    save() {
        localStorage.setItem('notifications', JSON.stringify(this.notifications));
    }
}

// Sistema de Busca Global
class GlobalSearch {
    constructor() {
        this.searchData = [];
        this.isOpen = false;
        this.init();
    }

    init() {
        this.buildSearchIndex();
        this.setupEventListeners();
    }

    setupEventListeners() {
        const input = document.getElementById('global-search-input');
        if (input) {
            input.addEventListener('input', (e) => this.search(e.target.value));
            input.addEventListener('keydown', (e) => this.handleKeydown(e));
        }

        // Atalho Ctrl+K
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'k') {
                e.preventDefault();
                this.open();
            }
            if (e.key === 'Escape' && this.isOpen) {
                this.close();
            }
        });
    }

    buildSearchIndex() {
        this.searchData = [
            { type: 'section', title: 'Upload de Projeto', description: 'Enviar projeto para GitHub', action: () => showSection('upload-section') },
            { type: 'section', title: 'Configurações', description: 'Configurar credenciais do GitHub', action: () => showSection('config-section') },
            { type: 'section', title: 'Repositórios', description: 'Visualizar repositórios do GitHub', action: () => showSection('repos-section') },
            { type: 'section', title: 'Dashboard', description: 'Estatísticas e métricas', action: () => showSection('dashboard-section') },
            { type: 'section', title: 'Logs', description: 'Visualizar logs do sistema', action: () => showSection('logs-section') },
            { type: 'action', title: 'Limpar Dados', description: 'Remover dados salvos localmente', action: () => clearData() },
    
        ];

        // Adicionar repositórios se disponíveis
        if (app.repositories) {
            app.repositories.forEach(repo => {
                this.searchData.push({
                    type: 'repository',
                    title: repo.name,
                    description: repo.description || 'Repositório do GitHub',
                    action: () => window.open(repo.html_url, '_blank')
                });
            });
        }
    }

    search(query) {
        if (!query.trim()) {
            this.hideResults();
            return;
        }

        const results = this.searchData.filter(item => 
            item.title.toLowerCase().includes(query.toLowerCase()) ||
            item.description.toLowerCase().includes(query.toLowerCase())
        ).slice(0, 8);

        this.showResults(results);
    }

    showResults(results) {
        const container = document.getElementById('search-results');
        
        if (results.length === 0) {
            container.innerHTML = '<div class="search-result-item">Nenhum resultado encontrado</div>';
            container.style.display = 'block';
            return;
        }

        container.innerHTML = results.map(result => `
            <div class="search-result-item" onclick="globalSearch.executeAction(${this.searchData.indexOf(result)})">
                <div class="search-result-title">${result.title}</div>
                <div class="search-result-description">${result.description}</div>
            </div>
        `).join('');
        
        container.style.display = 'block';
    }

    hideResults() {
        const container = document.getElementById('search-results');
        container.style.display = 'none';
    }

    executeAction(index) {
        const item = this.searchData[index];
        if (item && item.action) {
            item.action();
            this.close();
        }
    }

    handleKeydown(e) {
        // Implementar navegação por teclado nos resultados
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            // TODO: Implementar navegação por setas
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            // TODO: Executar primeiro resultado
        }
    }

    open() {
        const searchContainer = document.getElementById('global-search');
        const input = document.getElementById('global-search-input');
        
        searchContainer.style.display = 'flex';
        input.focus();
        this.isOpen = true;
        this.buildSearchIndex(); // Atualizar índice
    }

    close() {
        const searchContainer = document.getElementById('global-search');
        const input = document.getElementById('global-search-input');
        
        searchContainer.style.display = 'none';
        input.value = '';
        this.hideResults();
        this.isOpen = false;
    }
}

// Sistema de Favoritos
class FavoritesSystem {
    constructor() {
        this.favorites = JSON.parse(localStorage.getItem('favorites') || '[]');
    }

    toggle(repoId) {
        const index = this.favorites.indexOf(repoId);
        if (index > -1) {
            this.favorites.splice(index, 1);
        } else {
            this.favorites.push(repoId);
        }
        this.save();
        return this.isFavorite(repoId);
    }

    isFavorite(repoId) {
        return this.favorites.includes(repoId);
    }

    getFavorites() {
        return this.favorites;
    }

    save() {
        localStorage.setItem('favorites', JSON.stringify(this.favorites));
    }
}

// Sistema de Auto-save
class AutoSaveSystem {
    constructor() {
        this.saveInterval = 30000; // 30 segundos
        this.init();
    }

    init() {
        this.setupAutoSave();
        this.setupFormWatchers();
    }

    setupAutoSave() {
        setInterval(() => {
            this.saveFormData();
        }, this.saveInterval);

        // Salvar antes de sair da página
        window.addEventListener('beforeunload', () => {
            this.saveFormData();
        });
    }

    setupFormWatchers() {
        // Observar mudanças em formulários
        const forms = document.querySelectorAll('form, input, textarea, select');
        forms.forEach(element => {
            element.addEventListener('input', () => {
                this.scheduleAutoSave();
            });
        });
    }

    scheduleAutoSave() {
        clearTimeout(this.autoSaveTimeout);
        this.autoSaveTimeout = setTimeout(() => {
            this.saveFormData();
            this.showAutoSaveToast();
        }, 2000);
    }

    saveFormData() {
        const formData = {
            repoName: document.getElementById('repo-name')?.value || '',
            repoDescription: document.getElementById('repo-description')?.value || '',
            privateRepo: document.getElementById('private-repo')?.checked || false,
            githubToken: document.getElementById('github-token')?.value || '',
            githubUsername: document.getElementById('github-username')?.value || '',
            timestamp: new Date().toISOString()
        };

        localStorage.setItem('autoSaveData', JSON.stringify(formData));
    }

    loadFormData() {
        const savedData = JSON.parse(localStorage.getItem('autoSaveData') || '{}');
        
        if (savedData.timestamp) {
            const repoName = document.getElementById('repo-name');
            const repoDescription = document.getElementById('repo-description');
            const privateRepo = document.getElementById('private-repo');
            
            if (repoName && savedData.repoName) repoName.value = savedData.repoName;
            if (repoDescription && savedData.repoDescription) repoDescription.value = savedData.repoDescription;
            if (privateRepo && savedData.privateRepo !== undefined) privateRepo.checked = savedData.privateRepo;
        }
    }

    showAutoSaveToast() {
        const toast = document.getElementById('autosave-toast');
        if (toast) {
            toast.style.display = 'flex';
            setTimeout(() => {
                toast.style.display = 'none';
            }, 2000);
        }
    }
}

// Sistema de Atalhos de Teclado
class KeyboardShortcuts {
    constructor() {
        this.shortcuts = {
            'ctrl+h': () => showSection('main-menu'),
            'ctrl+u': () => showSection('upload-section'),
            'ctrl+r': () => showSection('repos-section'),
            'ctrl+d': () => showSection('dashboard-section'),
            'ctrl+s': () => autoSaveSystem.saveFormData(),
    
            '?': () => showKeyboardShortcuts(),
            'escape': () => this.handleEscape()
        };
        
        this.init();
    }

    init() {
        document.addEventListener('keydown', (e) => this.handleKeydown(e));
    }

    handleKeydown(e) {
        const key = this.getKeyString(e);
        const shortcut = this.shortcuts[key];
        
        if (shortcut) {
            e.preventDefault();
            shortcut();
        }
    }

    getKeyString(e) {
        let key = e.key.toLowerCase();
        
        if (e.ctrlKey) key = 'ctrl+' + key;
        if (e.altKey) key = 'alt+' + key;
        if (e.shiftKey && key.length > 1) key = 'shift+' + key;
        
        return key;
    }

    handleEscape() {
        // Fechar modais abertos
        const modals = document.querySelectorAll('.modal[style*="display: block"], .modal[style*="display: flex"]');
        modals.forEach(modal => modal.style.display = 'none');
        
        // Fechar busca global
        if (globalSearch.isOpen) {
            globalSearch.close();
        }
    }
}

// Funções globais para os modais
function showNotificationCenter() {
    const modal = document.getElementById('notification-center-modal');
    modal.style.display = 'block';
    notificationSystem.renderNotifications();
}

function showKeyboardShortcuts() {
    const modal = document.getElementById('shortcuts-modal');
    modal.style.display = 'block';
}

function showBulkActions() {
    const modal = document.getElementById('bulk-actions-modal');
    modal.style.display = 'block';
    updateSelectedCount();
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    modal.style.display = 'none';
}

function clearAllNotifications() {
    notificationSystem.clear();
    notificationSystem.renderNotifications();
}

function openGlobalSearch() {
    globalSearch.open();
}

function closeGlobalSearch() {
    globalSearch.close();
}

function updateSelectedCount() {
    const selected = document.querySelectorAll('.repo-item input[type="checkbox"]:checked');
    const count = document.getElementById('selected-repos-count');
    if (count) {
        count.textContent = `${selected.length} repositórios selecionados`;
    }
}

// Ações em lote
function bulkFavorite() {
    const selected = document.querySelectorAll('.repo-item input[type="checkbox"]:checked');
    selected.forEach(checkbox => {
        const repoId = checkbox.dataset.repoId;
        favoritesSystem.toggle(parseInt(repoId));
    });
    notificationSystem.add('success', 'Favoritos Atualizados', `${selected.length} repositórios adicionados aos favoritos`);
    closeModal('bulk-actions-modal');
}

function bulkDownload() {
    const selected = document.querySelectorAll('.repo-item input[type="checkbox"]:checked');
    notificationSystem.add('info', 'Download Iniciado', `Preparando download de ${selected.length} repositórios`);
    closeModal('bulk-actions-modal');
}

function bulkExport() {
    const selected = document.querySelectorAll('.repo-item input[type="checkbox"]:checked');
    const data = Array.from(selected).map(checkbox => ({
        id: checkbox.dataset.repoId,
        name: checkbox.dataset.repoName
    }));
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'repositorios-selecionados.json';
    a.click();
    
    notificationSystem.add('success', 'Exportação Concluída', `${selected.length} repositórios exportados`);
    closeModal('bulk-actions-modal');
}

function clearBulkSelection() {
    document.querySelectorAll('.repo-item input[type="checkbox"]').forEach(checkbox => {
        checkbox.checked = false;
    });
    updateSelectedCount();
}

// Modo offline
function toggleOfflineMode() {
    const isOffline = localStorage.getItem('offlineMode') === 'true';
    localStorage.setItem('offlineMode', !isOffline);
    
    const indicator = document.getElementById('offline-status');
    const toggle = document.getElementById('offline-toggle');
    
    if (!isOffline) {
        indicator.style.display = 'flex';
        toggle.innerHTML = '<i class="fas fa-wifi-slash"></i>';
        notificationSystem.add('info', 'Modo Offline Ativado', 'Trabalhando com dados locais');
    } else {
        indicator.style.display = 'none';
        toggle.innerHTML = '<i class="fas fa-wifi"></i>';
        notificationSystem.add('success', 'Modo Online Ativado', 'Conectado à internet');
    }
}

// Inicialização dos sistemas
let notificationSystem, globalSearch, favoritesSystem, autoSaveSystem, keyboardShortcuts;

document.addEventListener('DOMContentLoaded', () => {
    // Aguardar um pouco para garantir que o DOM está completamente carregado
    setTimeout(() => {
        notificationSystem = new NotificationSystem();
        globalSearch = new GlobalSearch();
        favoritesSystem = new FavoritesSystem();
        autoSaveSystem = new AutoSaveSystem();
        keyboardShortcuts = new KeyboardShortcuts();
        
        // Carregar dados salvos automaticamente
        autoSaveSystem.loadFormData();
        
        // Notificação de boas-vindas
        notificationSystem.add('info', 'Sistema Carregado', 'Todas as funcionalidades estão disponíveis!');
    }, 1000);
});