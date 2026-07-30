const ACTUATOR_TYPES = {
  irrigation: {
    label: 'Полив',
    icon: 'sprinkler',
    mqttSuffix: 'irrigation',
    defaultState: 'off',
    states: ['on', 'off'],
    description: 'Система капельного полива',
  },
  ventilation: {
    label: 'Вентиляция',
    icon: 'fan',
    mqttSuffix: 'ventilation',
    defaultState: 'off',
    states: ['on', 'off', 'auto'],
    description: 'Приточно-вытяжная вентиляция',
  },
  grow_lights: {
    label: 'Фитолампы',
    icon: 'light',
    mqttSuffix: 'grow_lights',
    defaultState: 'off',
    states: ['on', 'off', 'auto'],
    description: 'LED-освещение для растений',
  },
  heater: {
    label: 'Обогрев',
    icon: 'heat',
    mqttSuffix: 'heater',
    defaultState: 'off',
    states: ['on', 'off', 'auto'],
    description: 'Инфракрасный обогрев',
  },
  co2_injector: {
    label: 'CO₂ подача',
    icon: 'co2',
    mqttSuffix: 'co2_injector',
    defaultState: 'off',
    states: ['on', 'off', 'auto'],
    description: 'Система обогащения CO₂',
  },
  shade_screen: {
    label: 'Затенение',
    icon: 'shade',
    mqttSuffix: 'shade_screen',
    defaultState: 'off',
    states: ['open', 'closed', 'auto'],
    description: 'Система затеняющих штор',
  },
};

function getActuatorsForZone(zoneId) {
  return Object.entries(ACTUATOR_TYPES).map(([type, config]) => ({
    id: `${zoneId}-${type}`,
    zoneId,
    type,
    ...config,
    state: config.defaultState,
  }));
}

function getAllActuatorTypes() {
  return Object.entries(ACTUATOR_TYPES).map(([type, config]) => ({
    type,
    ...config,
  }));
}

module.exports = { ACTUATOR_TYPES, getActuatorsForZone, getAllActuatorTypes };
