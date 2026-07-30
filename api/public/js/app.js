const App = {
  currentPage: 'dashboard',
  currentParam: null,
  pages: {
    dashboard: DashboardPage,
    zones: ZonesPage,
    'zones-manage': ZonesManagePage,
    scenarios: ScenariosPage,
    actuators: ActuatorsPage,
    automation: AutomationPage,
    alerts: AlertsPage,
    statistics: StatisticsPage,
    reports: ReportsPage,
    devices: DevicesPage,
    settings: SettingsPage,
    system: SystemPage,
  },
  titles: {
    dashboard: ['Дашборд', 'Обзор теплицы в реальном времени'],
    zones: ['Зоны', 'Мониторинг зон выращивания'],
    'zones-manage': ['Грядки', 'Создание грядок и индивидуальных порогов'],
    scenarios: ['Сценарии', 'Демо: перегрев, засуха, заморозки'],
    actuators: ['Актуаторы', 'Ручное управление: полив, вентиляция, освещение'],
    automation: ['Автоматизация', 'Правила и сценарии'],
    alerts: ['Алерты', 'Уведомления о нарушениях порогов'],
    statistics: ['Статистика', 'Аналитика показаний'],
    reports: ['Отчёты', 'Дневные и недельные отчёты'],
    devices: ['Устройства', 'Реестр IoT-оборудования'],
    settings: ['Настройки', 'Пороговые значения датчиков'],
    system: ['Система', 'Статус сервисов и инфраструктуры'],
  },

  init() {
    LiveWS.connect();
    LiveWS.on('reading', () => {
      if (this.currentPage === 'dashboard') DashboardPage.onReading();
    });
    LiveWS.on('alert', () => {
      if (this.currentPage === 'alerts') this.navigate('alerts');
    });

    window.addEventListener('hashchange', () => this.handleRoute());
    document.querySelectorAll('.nav-link').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        location.hash = link.dataset.page;
      });
    });

    this.updateClock();
    setInterval(() => this.updateClock(), 1000);
    GlobalSearch.init();
    this.handleRoute();
  },

  handleRoute() {
    const hash = location.hash.slice(1) || 'dashboard';
    let page = hash;
    let param = null;

    if (hash === 'zones/manage') {
      page = 'zones-manage';
    } else if (hash.startsWith('zones/')) {
      page = 'zones';
      param = hash.split('/')[1];
    }

    this.navigate(page, param);
  },

  navigate(page, param) {
    this.currentPage = page;
    this.currentParam = param || null;

    document.querySelectorAll('.nav-link').forEach((l) => {
      l.classList.toggle('active', l.dataset.page === page);
    });

    const [title, subtitle] = this.titles[page] || [page, ''];
    document.getElementById('page-title').textContent = title;
    const subEl = document.getElementById('page-subtitle');
    if (subEl) subEl.textContent = subtitle;

    const container = document.getElementById('app-page');
    const pageModule = this.pages[page];

    if (pageModule) {
      pageModule.render(container, param);
    } else {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🔍</div>Страница не найдена</div>';
    }
  },

  updateClock() {
    const el = document.getElementById('current-time');
    if (el) {
      el.textContent = new Date().toLocaleTimeString('ru-RU', {
        hour: '2-digit', minute: '2-digit', second: '2-digit',
      });
    }
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
