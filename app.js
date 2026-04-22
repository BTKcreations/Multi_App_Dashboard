/* ─── App Icons (SVG strings) ─── */
const APP_ICONS = {
  pdf: '📄',
  notes: '📝',
  math: '🧮',
  ai: '🤖',
  castle: '🏰',
  runner: '🏃',
  bounce: '⚽',
  dots: '🔵'
};

const CATEGORY_ICONS = {
  'All': '⚡',
  'Productivity': '💼',
  'Education': '📚',
  'AI': '🧠',
  'Games': '🎮',
  'Career': '🚀',
  'Engineering': '⚙️'
};

const CATEGORY_COLORS = {
  'Productivity': { bg: 'rgba(245, 158, 11, 0.12)', accent: '#f59e0b' },
  'Education': { bg: 'rgba(59, 130, 246, 0.12)', accent: '#3b82f6' },
  'AI': { bg: 'rgba(139, 92, 246, 0.12)', accent: '#8b5cf6' },
  'Games': { bg: 'rgba(16, 185, 129, 0.12)', accent: '#10b981' },
  'Career': { bg: 'rgba(99, 102, 241, 0.12)', accent: '#6366f1' },
  'Engineering': { bg: 'rgba(6, 182, 212, 0.12)', accent: '#06b6d4' }
};

/* ─── State ─── */
let apps = [];
let activeCategory = 'All';
let searchQuery = '';
let currentApp = null;

/* ─── DOM ─── */
const $ = (id) => document.getElementById(id);
const menuToggle = $('menuToggle');
const sidebar = $('sidebar');
const sidebarOverlay = $('sidebarOverlay');
const sidebarNav = $('sidebarNav');
const searchInput = $('searchInput');
const categoryFilter = $('categoryFilter');
const appGrid = $('appGrid');
const dashboardView = $('dashboardView');
const appView = $('appView');
const appIframe = $('appIframe');
const appLoading = $('appLoading');
const backBtn = $('backBtn');
const fullscreenBtn = $('fullscreenBtn');
const themeToggle = $('themeToggle');
const mainContent = $('mainContent');
const logoBtn = $('logoBtn');
const recentSection = $('recentSection');
const recentList = $('recentList');
const pwaBanner = $('pwaBanner');
const pwaInstallBtn = $('pwaInstallBtn');
const pwaDismissBtn = $('pwaDismissBtn');

/* ─── Theme Manager ─── */
const ThemeManager = {
  init() {
    const saved = localStorage.getItem('appdash-theme') || 'dark';
    this.set(saved);
    themeToggle.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      this.set(next);
    });
  },
  set(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('appdash-theme', theme);
    const sun = themeToggle.querySelector('.icon-sun');
    const moon = themeToggle.querySelector('.icon-moon');
    if (theme === 'dark') {
      sun.style.display = 'block'; moon.style.display = 'none';
    } else {
      sun.style.display = 'none'; moon.style.display = 'block';
    }
    // Propagate to iframe
    if (appIframe.contentWindow) {
      appIframe.contentWindow.postMessage({ type: 'theme-change', theme }, '*');
    }
  }
};

/* ─── Sidebar Manager ─── */
const SidebarManager = {
  init() {
    menuToggle.addEventListener('click', () => this.toggle());
    sidebarOverlay.addEventListener('click', () => this.close());
    logoBtn.addEventListener('click', (e) => { e.preventDefault(); AppLauncher.backToDashboard(); });
  },
  toggle() {
    const isMobile = window.innerWidth <= 1024;
    if (isMobile) {
      sidebar.classList.toggle('open');
      sidebarOverlay.classList.toggle('active');
    } else {
      sidebar.classList.toggle('collapsed');
      mainContent.classList.toggle('expanded');
    }
  },
  close() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('active');
  },
  render(appList) {
    const categories = {};
    appList.forEach(app => {
      if (!categories[app.category]) categories[app.category] = [];
      categories[app.category].push(app);
    });

    let html = '';
    Object.entries(categories).forEach(([cat, catApps]) => {
      const catColor = CATEGORY_COLORS[cat] || { bg: 'rgba(99,102,241,0.12)', accent: '#6366f1' };
      html += `<div class="nav-category"><div class="nav-category-title">${CATEGORY_ICONS[cat] || '📁'} ${cat}</div>`;
      catApps.forEach(app => {
        html += `
          <div class="nav-item" data-app-id="${app.id}" onclick="AppLauncher.launch('${app.id}')">
            <div class="nav-item-icon" style="background:${catColor.bg}; color:${catColor.accent}">${APP_ICONS[app.icon] || '📱'}</div>
            <span class="nav-item-text">${app.name}</span>
          </div>`;
      });
      html += `</div>`;
    });
    sidebarNav.innerHTML = html;
  }
};

/* ─── Search Engine ─── */
const SearchEngine = {
  init() {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      this.apply();
    });
  },
  apply() {
    const filtered = apps.filter(app => {
      const matchCat = activeCategory === 'All' || app.category === activeCategory;
      const matchSearch = !searchQuery ||
        app.name.toLowerCase().includes(searchQuery) ||
        app.description.toLowerCase().includes(searchQuery) ||
        app.tags.some(t => t.includes(searchQuery));
      return matchCat && matchSearch;
    });
    renderAppGrid(filtered);
  }
};

/* ─── Category Filter ─── */
function renderCategoryFilter() {
  const cats = ['All', ...new Set(apps.map(a => a.category))];
  categoryFilter.innerHTML = cats.map(c =>
    `<button class="filter-chip ${c === activeCategory ? 'active' : ''}" onclick="setCategory('${c}')">${CATEGORY_ICONS[c] || '📁'} ${c}</button>`
  ).join('');
}

function setCategory(cat) {
  activeCategory = cat;
  renderCategoryFilter();
  SearchEngine.apply();
}

/* ─── App Grid Renderer ─── */
function renderAppGrid(list) {
  if (list.length === 0) {
    appGrid.innerHTML = `
      <div class="no-results">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <h3>No apps found</h3>
        <p>Try a different search or category</p>
      </div>`;
    return;
  }

  appGrid.innerHTML = list.map(app => {
    const catColor = CATEGORY_COLORS[app.category] || { bg: 'rgba(99,102,241,0.12)', accent: '#6366f1' };
    return `
      <div class="app-card" style="--card-accent: ${app.color}; --icon-bg: ${catColor.bg}" onclick="AppLauncher.launch('${app.id}')" id="card-${app.id}">
        <div class="app-card-icon" style="background:${catColor.bg}">${APP_ICONS[app.icon] || '📱'}</div>
        <div class="app-card-badge">${app.category}</div>
        <div class="app-card-title">${app.name}</div>
        <div class="app-card-desc">${app.description}</div>
      </div>`;
  }).join('');
}

/* ─── App Launcher ─── */
const AppLauncher = {
  launch(id) {
    const app = apps.find(a => a.id === id);
    if (!app) return;
    currentApp = app;

    // Log activity
    ActivityLogger.log(app);

    // Update sidebar active state
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.appId === id);
    });

    // Show app view
    dashboardView.style.display = 'none';
    appView.classList.add('active');
    appLoading.style.display = 'flex';
    backBtn.style.display = 'flex';
    fullscreenBtn.style.display = 'flex';

    // Load iframe
    appIframe.onload = () => {
      appLoading.style.display = 'none';
      // Send theme
      const theme = document.documentElement.getAttribute('data-theme');
      setTimeout(() => {
        appIframe.contentWindow.postMessage({ type: 'theme-change', theme }, '*');
      }, 100);
    };
    appIframe.src = app.path;

    // Close mobile sidebar
    SidebarManager.close();
  },
  backToDashboard() {
    currentApp = null;
    dashboardView.style.display = 'block';
    appView.classList.remove('active');
    appIframe.src = 'about:blank';
    backBtn.style.display = 'none';
    fullscreenBtn.style.display = 'none';

    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

    // Exit fullscreen if active
    if (document.fullscreenElement) document.exitFullscreen();

    // Refresh recent
    ActivityLogger.render();
  }
};

/* ─── Fullscreen ─── */
fullscreenBtn.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    appView.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen();
  }
});

backBtn.addEventListener('click', () => AppLauncher.backToDashboard());

/* ─── Activity Logger ─── */
const ActivityLogger = {
  KEY: 'appdash-activity',
  log(app) {
    const history = this.get();
    // Remove existing entry for this app
    const filtered = history.filter(h => h.id !== app.id);
    filtered.unshift({ id: app.id, name: app.name, icon: app.icon, category: app.category, time: Date.now() });
    // Keep last 20
    localStorage.setItem(this.KEY, JSON.stringify(filtered.slice(0, 20)));
  },
  get() {
    try { return JSON.parse(localStorage.getItem(this.KEY)) || []; } catch { return []; }
  },
  render() {
    const history = this.get();
    if (history.length === 0) { recentSection.style.display = 'none'; return; }
    recentSection.style.display = 'block';
    recentList.innerHTML = history.slice(0, 5).map(h => {
      const catColor = CATEGORY_COLORS[h.category] || { bg: 'rgba(99,102,241,0.12)', accent: '#6366f1' };
      const ago = timeAgo(h.time);
      return `
        <div class="recent-item" onclick="AppLauncher.launch('${h.id}')">
          <div class="recent-item-icon" style="background:${catColor.bg}">${APP_ICONS[h.icon] || '📱'}</div>
          <div class="recent-item-info">
            <div class="recent-item-name">${h.name}</div>
            <div class="recent-item-time">${ago}</div>
          </div>
        </div>`;
    }).join('');
  }
};

function timeAgo(ts) {
  const d = Date.now() - ts;
  if (d < 60000) return 'Just now';
  if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
  if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
  return `${Math.floor(d / 86400000)}d ago`;
}

/* ─── PWA Manager ─── */
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  pwaBanner.classList.add('show');
});
pwaInstallBtn.addEventListener('click', async () => {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
  }
  pwaBanner.classList.remove('show');
});
pwaDismissBtn.addEventListener('click', () => pwaBanner.classList.remove('show'));

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

/* ─── Init ─── */
async function init() {
  ThemeManager.init();
  SidebarManager.init();
  SearchEngine.init();

  try {
    const resp = await fetch('apps.json');
    apps = await resp.json();
  } catch {
    apps = [];
  }

  renderCategoryFilter();
  renderAppGrid(apps);
  SidebarManager.render(apps);
  ActivityLogger.render();
}

init();
