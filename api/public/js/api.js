const API = {
  async get(path) {
    const res = await fetch(`/api${path}`);
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return res.json();
  },

  async put(path, body) {
    const res = await fetch(`/api${path}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return res.json();
  },

  async post(path, body) {
    const res = await fetch(`/api${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return res.json();
  },

  async delete(path) {
    const res = await fetch(`/api${path}`, { method: 'DELETE' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `API error: ${res.status}`);
    }
    return res.json();
  },

  health: () => API.get('/health'),
  overview: () => API.get('/zones/overview'),
  zones: () => API.get('/zones'),
  zone: (id) => API.get(`/zones/${id}`),
  createZone: (data) => API.post('/zones', data),
  updateZone: (id, data) => API.put(`/zones/${id}`, data),
  deleteZone: (id) => API.delete(`/zones/${id}`),
  resetZones: () => API.post('/zones/reset'),
  crops: () => API.get('/zones/crops'),
  zoneThresholds: (id) => API.get(`/zones/${id}/thresholds`),
  setZoneThresholds: (id, t) => API.put(`/zones/${id}/thresholds`, { thresholds: t }),
  resetZoneThresholds: (id) => API.post(`/zones/${id}/thresholds/reset`),
  zoneControl: (id) => API.get(`/zones/${id}/control`),
  setZoneControl: (id, body) => API.put(`/zones/${id}/control`, body),
  zoneManual: (id) => API.get(`/zones/${id}/manual`),
  setZoneManual: (id, body) => API.put(`/zones/${id}/manual`, body),
  disableZoneManual: (id) => API.post(`/zones/${id}/manual/disable`),
  fillZoneManualDefaults: (id) => API.post(`/zones/${id}/manual/defaults`),
  zoneHistory: (id, metric, from) => API.get(`/zones/${id}/history?metric=${metric}&from=${from || '-6h'}`),
  metrics: () => API.get('/zones/metrics'),
  alerts: (limit) => API.get(`/alerts?limit=${limit || 50}`),
  alertStats: () => API.get('/alerts/stats'),
  acknowledgeAlert: (id) => API.post(`/alerts/${id}/acknowledge`),
  thresholds: () => API.get('/thresholds'),
  setThresholds: (t) => API.put('/thresholds', { thresholds: t }),
  resetThresholds: () => API.post('/thresholds/reset'),
  actuators: () => API.get('/actuators'),
  zoneActuators: (zoneId) => API.get(`/actuators/zone/${zoneId}`),
  setActuator: (zoneId, type, state, mode) => API.put(`/actuators/zone/${zoneId}/${type}`, { state, mode }),
  setActuatorMode: (zoneId, type, mode) => API.put(`/actuators/zone/${zoneId}/${type}`, { mode }),
  bulkActuators: (action, zoneId) => API.post('/actuators/bulk', { action, zoneId: zoneId || '*' }),
  actuatorLog: () => API.get('/actuators/log'),
  automation: () => API.get('/automation'),
  toggleRule: (id) => API.post(`/automation/${id}/toggle`),
  automationHistory: () => API.get('/automation/history'),
  statistics: (period) => API.get(`/statistics/greenhouse?period=${period || '-24h'}`),
  zoneStats: (zone, period) => API.get(`/statistics/${zone}?period=${period || '-24h'}`),
  compareMetric: (metric, period) => API.get(`/statistics/compare/${metric}?period=${period || '-24h'}`),
  hourlyStats: (zone, metric) => API.get(`/statistics/${zone}/${metric}/hourly`),
  dailyReport: () => API.get('/reports/daily'),
  weeklyReport: () => API.get('/reports/weekly'),
  devices: () => API.get('/devices'),
  systemInfo: () => API.get('/system/info'),
  scenarios: () => API.get('/scenarios'),
  activeScenarios: () => API.get('/scenarios/active'),
  triggerScenario: (id, zoneId) => API.post(`/scenarios/${id}/trigger`, { zoneId: zoneId || '*' }),
  stopScenarios: () => API.post('/scenarios/stop-all'),
  search: (q, limit) => API.get(`/search?q=${encodeURIComponent(q)}&limit=${limit || 20}`),
  filterZones: (params) => API.get('/search/zones?' + new URLSearchParams(params)),
  filterAlerts: (params) => API.get('/search/alerts?' + new URLSearchParams(params)),
  filterDevices: (params) => API.get('/search/devices?' + new URLSearchParams(params)),
};
