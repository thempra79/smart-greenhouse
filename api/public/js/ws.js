const LiveWS = {
  ws: null,
  listeners: {},
  zoneData: {},

  connect() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.ws = new WebSocket(`${protocol}//${location.hostname}:3002/live`);

    this.ws.onopen = () => {
      this._emit('status', true);
      this._setBadge(true);
    };

    this.ws.onclose = () => {
      this._emit('status', false);
      this._setBadge(false);
      setTimeout(() => this.connect(), 3000);
    };

    this.ws.onmessage = (e) => {
      try {
        const { type, payload } = JSON.parse(e.data);
        if (type === 'reading') this._handleReading(payload);
        if (type === 'alert') Components.toast(payload.message, payload.severity);
        this._emit(type, payload);
      } catch (err) {
        console.error('WS parse error:', err);
      }
    };
  },

  on(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  },

  _emit(event, data) {
    (this.listeners[event] || []).forEach((fn) => fn(data));
  },

  _handleReading(reading) {
    if (!this.zoneData[reading.zone]) this.zoneData[reading.zone] = {};
    this.zoneData[reading.zone][reading.metric] = reading;
  },

  _setBadge(connected) {
    const statusEl = document.getElementById('ws-status');
    const dotEl = document.getElementById('pulse-dot');
    if (statusEl) statusEl.textContent = connected ? 'Live-поток активен' : 'Переподключение...';
    if (dotEl) dotEl.className = `pulse-dot ${connected ? 'online' : 'offline'}`;
  },

  getZoneMetrics(zoneId) {
    return this.zoneData[zoneId] || {};
  },
};
