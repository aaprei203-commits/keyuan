/* ==========================================================================
   应用主入口：路由调度、全局搜索、主题切换、徽标刷新与 PWA 注册
   ========================================================================== */

import { store } from './store.js';
import { hydrateIcons, getFollowupHealth, icon, showToast } from './utils.js';
import { renderTodayView } from './views/today.js';
import { renderClientsView, applyClientsPresetFilter } from './views/clients.js';
import { renderKanbanView } from './views/kanban.js';
import { renderScriptsView } from './views/scripts.js';
import { renderAnalyticsView } from './views/analytics.js';
import { openDrawer, closeDrawer, refreshDrawerIfOpen } from './components/drawer.js';
import {
  openClientFormModal,
  openQuickFollowUpModal,
  openPropertyModal,
  openDealCloseModal,
  openCustomScriptModal,
  openEditFollowUpModal,
  openSyncDataModal,
  openAdvisorSettingsModal,
  closeModal,
} from './components/modals.js';

const VIEW_TITLES = {
  today: '今日跟进',
  clients: '客户名录',
  kanban: '跟进看板',
  scripts: '话术与复盘',
  analytics: '业绩与漏斗',
};

const app = {
  currentView: 'today',
  searchQuery: '',

  navigate(view, preset = null) {
    if (!VIEW_TITLES[view]) view = 'today';
    this.currentView = view;
    if (view === 'clients' && preset) {
      applyClientsPresetFilter(preset);
    }
    try {
      history.replaceState(null, '', `#${view}`);
    } catch {}
    this.updateNavActive();
    this.renderCurrentView();
    window.scrollTo({ top: 0, behavior: 'instant' });
  },

  clearSearch() {
    this.searchQuery = '';
    const desk = document.getElementById('globalSearchInput');
    const mob = document.getElementById('mobileSearchInput');
    if (desk) desk.value = '';
    if (mob) mob.value = '';
    document.getElementById('globalSearchClear')?.classList.add('hidden');
  },

  updateNavActive() {
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === this.currentView);
    });
    const mobTitle = document.getElementById('mobilePageTitle');
    if (mobTitle) mobTitle.textContent = VIEW_TITLES[this.currentView] || '置业澄观';
  },

  updateChromeBadges() {
    const clients = store.getClients();
    const overdueCount = clients.filter(
      (c) => c.stage !== 'closed' && c.stage !== 'lost' && getFollowupHealth(c).status === 'overdue'
    ).length;

    const sideBadge = document.getElementById('badgeOverdueSide');
    const mobDot = document.getElementById('badgeOverdueMobile');
    const countSide = document.getElementById('countClientsSide');

    if (sideBadge) {
      sideBadge.textContent = String(overdueCount);
      sideBadge.classList.toggle('hidden', overdueCount === 0);
    }
    if (mobDot) {
      mobDot.classList.toggle('hidden', overdueCount === 0);
    }
    if (countSide) {
      countSide.textContent = String(clients.length);
    }

    // Demo banner visibility
    const demoBanner = document.getElementById('demoBanner');
    if (demoBanner) {
      const showDemo = store.state.isDemo && !store.state.demoDismissed;
      demoBanner.classList.toggle('hidden', !showDemo);
    }

    // Sync indicator
    const cfg = store.syncConfig;
    const syncSub = document.getElementById('syncStatusSub');
    const dots = [document.getElementById('syncDotSide'), document.getElementById('syncDotTop')];
    const hasCloud = Boolean(cfg.token && cfg.gistId);

    if (syncSub) {
      if (!hasCloud) syncSub.textContent = '本地离线 · 可配云同步';
      else if (cfg.dirty) syncSub.textContent = '有新变动 · 点此同步';
      else syncSub.textContent = 'GitHub 云端已同步';
    }
    dots.forEach((d) => {
      if (!d) return;
      d.classList.remove('synced', 'pending');
      if (hasCloud) d.classList.add(cfg.dirty ? 'pending' : 'synced');
    });

    const mobSub = document.getElementById('mobilePageSub');
    if (mobSub) {
      mobSub.textContent = `${store.state.advisor?.name || '置业顾问'} · 共 ${clients.length} 客`;
    }
  },

  renderCurrentView() {
    const container = document.getElementById('viewContainer');
    if (!container) return;
    if (this.currentView === 'today') renderTodayView(container, this);
    else if (this.currentView === 'clients') renderClientsView(container, this);
    else if (this.currentView === 'kanban') renderKanbanView(container, this);
    else if (this.currentView === 'scripts') renderScriptsView(container, this);
    else if (this.currentView === 'analytics') renderAnalyticsView(container, this);
  },

  openClientDrawer(id, tab = 'timeline') {
    openDrawer(id, tab, this);
  },
  openClientFormModal,
  openQuickFollowUpModal,
  openPropertyModal,
  openDealCloseModal,
  openCustomScriptModal,
  openEditFollowUpModal,
};

function syncThemeUI(theme) {
  const isDark = theme === 'dark';
  const sideIcon = document.getElementById('themeIconSide');
  const topIcon = document.getElementById('themeIconTop');
  const sideLabel = document.getElementById('themeLabelSide');
  if (sideIcon) sideIcon.innerHTML = icon(isDark ? 'sun' : 'moon');
  if (topIcon) topIcon.innerHTML = icon(isDark ? 'sun' : 'moon');
  if (sideLabel) sideLabel.textContent = isDark ? '清透商务' : '暗夜黑金';
}

function toggleTheme() {
  const next = store.getTheme() === 'dark' ? 'light' : 'dark';
  store.setTheme(next);
  syncThemeUI(next);
  showToast(next === 'dark' ? '已切换至暗夜黑金模式' : '已切换至清透商务亮色模式');
}

function init() {
  hydrateIcons(document);

  // Apply persisted theme
  const savedTheme = store.getTheme();
  store.setTheme(savedTheme);
  syncThemeUI(savedTheme);

  // Subscribe to store mutations
  store.subscribe(() => {
    app.updateChromeBadges();
    app.renderCurrentView();
    refreshDrawerIfOpen(app);
  });

  // Navigation buttons (desktop sidebar + mobile bottom tabbar)
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => app.navigate(btn.dataset.view));
  });

  // Global CTA buttons
  ['btnAddClientSidebar', 'btnAddClientTop', 'btnMobileFab'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => openClientFormModal(null));
  });
  document.getElementById('btnQuickLogTop')?.addEventListener('click', () => openQuickFollowUpModal(null));
  ['btnOpenSyncSide', 'btnOpenSyncTop'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', openSyncDataModal);
  });
  ['btnThemeSide', 'btnThemeTop'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', toggleTheme);
  });
  ['btnSettingsSide', 'btnSettingsTop'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', openAdvisorSettingsModal);
  });

  // Demo banner buttons
  document.getElementById('btnClearDemoBanner')?.addEventListener('click', () => {
    if (confirm('清空演示客户后，你可以立即录入自己的真实购房客户（随时可在“导入/同步”中恢复示例）。确认清空？')) {
      store.clearDemoAndStartFresh();
      showToast('已清空演示数据，欢迎开始使用！', 'success');
    }
  });
  document.getElementById('btnDismissDemoBanner')?.addEventListener('click', () => {
    store.dismissDemoBanner();
  });

  // Desktop & Mobile search inputs
  const handleSearch = (val) => {
    app.searchQuery = val;
    document.getElementById('globalSearchClear')?.classList.toggle('hidden', !val);
    if (val && app.currentView !== 'clients' && app.currentView !== 'kanban') {
      app.navigate('clients');
    } else {
      app.renderCurrentView();
    }
  };

  const deskSearch = document.getElementById('globalSearchInput');
  const mobSearch = document.getElementById('mobileSearchInput');
  deskSearch?.addEventListener('input', (e) => handleSearch(e.target.value));
  mobSearch?.addEventListener('input', (e) => handleSearch(e.target.value));

  document.getElementById('globalSearchClear')?.addEventListener('click', () => {
    app.clearSearch();
    app.renderCurrentView();
  });

  document.getElementById('btnMobileSearchToggle')?.addEventListener('click', () => {
    const bar = document.getElementById('mobileSearchBar');
    if (bar) {
      bar.classList.toggle('hidden');
      if (!bar.classList.contains('hidden')) mobSearch?.focus();
    }
  });
  document.getElementById('btnMobileSearchClose')?.addEventListener('click', () => {
    document.getElementById('mobileSearchBar')?.classList.add('hidden');
    app.clearSearch();
    app.renderCurrentView();
  });

  // Backdrop dismissals & ESC key
  document.getElementById('drawerBackdrop')?.addEventListener('click', closeDrawer);
  document.getElementById('modalBackdrop')?.addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      deskSearch?.focus();
    } else if (e.key === 'Escape') {
      if (!document.getElementById('modalHost')?.classList.contains('hidden')) closeModal();
      else closeDrawer();
    }
  });

  // Responsive viewport resize sync (e.g. switching between table/cards cleanly)
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (app.currentView === 'clients') app.renderCurrentView();
    }, 200);
  });

  // Initial Route from hash
  const hashView = (location.hash || '').replace('#', '');
  app.currentView = VIEW_TITLES[hashView] ? hashView : 'today';
  app.updateNavActive();
  app.updateChromeBadges();
  app.renderCurrentView();

  // Register lightweight PWA Service Worker (works on HTTPS / GitHub Pages & localhost)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

init();
