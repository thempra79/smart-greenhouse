const { ZONES } = require('./zones');
const { ACTUATOR_TYPES } = require('./metrics');

function createActuatorState() {
  const state = {};
  for (const zone of ZONES) {
    state[zone.id] = {};
    for (const type of ACTUATOR_TYPES) {
      state[zone.id][type] = {
        state: type === 'shade_screen' ? 'open' : 'off',
        mode: 'auto',
        lastChanged: new Date().toISOString(),
      };
    }
  }
  return state;
}

function getDefaultOffState(type) {
  return type === 'shade_screen' ? 'open' : 'off';
}

module.exports = { createActuatorState, getDefaultOffState, ACTUATOR_TYPES };
