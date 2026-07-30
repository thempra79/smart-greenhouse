const zones = require('./zones');
const metrics = require('./metrics');
const actuators = require('./actuators');

module.exports = {
  ...zones,
  ...metrics,
  ...actuators,
  APP_NAME: 'GreenhousePulse',
  APP_VERSION: '2.0.0',
  MQTT_TOPIC_PREFIX: 'greenhouse',
};
