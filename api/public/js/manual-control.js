const ManualControl = {
  _refreshPage: 'actuators',
  _refreshParam: null,

  setRefresh(page, param) {
    this._refreshPage = page;
    this._refreshParam = param || null;
  },

  async setState(zoneId, type, state) {
    try {
      await API.setActuator(zoneId, type, state, 'manual');
      Components.toast(`${Components.actuatorIcon(type)} ${type} → ${Components.actuatorStateLabel(state)}`, 'info');
      App.navigate(this._refreshPage, this._refreshParam);
    } catch (err) {
      Components.toast('Ошибка: ' + err.message, 'critical');
    }
  },

  async setMode(zoneId, type, mode) {
    try {
      await API.setActuatorMode(zoneId, type, mode);
      Components.toast(`Режим: ${mode === 'manual' ? 'ручной' : 'авто'}`, 'info');
      App.navigate(this._refreshPage, this._refreshParam);
    } catch (err) {
      Components.toast('Ошибка: ' + err.message, 'critical');
    }
  },

  async bulk(action, zoneId) {
    const labels = {
      all_off: '⛔ Всё выключено',
      irrigation_on: '💧 Полив включён',
      ventilation_on: '🌀 Вентиляция включена',
      all_auto: '🤖 Авто-режим для всех',
    };
    try {
      const result = await API.bulkActuators(action, zoneId);
      Components.toast(`${labels[action] || action} (${result.count})`, 'info');
      App.navigate(this._refreshPage, this._refreshParam);
    } catch (err) {
      Components.toast('Ошибка: ' + err.message, 'critical');
    }
  },

  quickPanelHTML(zoneId) {
    const z = zoneId ? `,'${zoneId}'` : '';
    return `<div class="quick-control-grid">
      <button type="button" class="btn btn-outline quick-btn" onclick="ManualControl.bulk('irrigation_on'${z})">💧 Полив</button>
      <button type="button" class="btn btn-outline quick-btn" onclick="ManualControl.bulk('ventilation_on'${z})">🌀 Вентиляция</button>
      <button type="button" class="btn btn-outline quick-btn" onclick="ManualControl.bulk('all_auto'${z})">🤖 В авто</button>
      <button type="button" class="btn quick-btn quick-btn-danger" onclick="ManualControl.bulk('all_off'${z})">⛔ Стоп всё</button>
    </div>`;
  },
};
