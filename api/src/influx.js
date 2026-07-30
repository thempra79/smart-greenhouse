const { InfluxDB, Point } = require('@influxdata/influxdb-client');

const url = process.env.INFLUXDB_URL || 'http://localhost:8086';
const token = process.env.INFLUXDB_TOKEN || 'greenhouse-dev-token-change-in-production';
const org = process.env.INFLUXDB_ORG || 'greenhouse';
const bucket = process.env.INFLUXDB_BUCKET || 'sensors';

const influxDB = new InfluxDB({ url, token });
const writeApi = influxDB.getWriteApi(org, bucket, 'ns');
const queryApi = influxDB.getQueryApi(org);

writeApi.useDefaultTags({ app: 'greenhouse-pulse' });

function writeSensorReading(reading) {
  const point = new Point('sensor_readings')
    .tag('zone', reading.zone)
    .tag('metric', reading.metric)
    .floatField('value', reading.value);

  if (reading.zoneName) point.tag('zone_name', reading.zoneName);
  if (reading.crop) point.tag('crop', reading.crop);

  writeApi.writePoint(point);
}

function writeAlert(alert) {
  const point = new Point('alerts')
    .tag('zone', alert.zone)
    .tag('metric', alert.metric)
    .tag('severity', alert.severity)
    .stringField('message', alert.message)
    .floatField('value', alert.value);

  writeApi.writePoint(point);
}

function writeActuatorEvent(event) {
  const point = new Point('actuator_events')
    .tag('zone', event.zoneId)
    .tag('actuator', event.type)
    .tag('state', event.state)
    .tag('mode', event.mode || 'manual')
    .stringField('action', `${event.type}:${event.state}`);

  writeApi.writePoint(point);
}

async function flushWrites() {
  await writeApi.flush();
}

function runFluxQuery(flux, mapper) {
  const rows = [];
  return new Promise((resolve, reject) => {
    queryApi.queryRows(flux, {
      next(row, tableMeta) {
        rows.push(mapper ? mapper(tableMeta.toObject(row)) : tableMeta.toObject(row));
      },
      error: reject,
      complete: () => resolve(rows),
    });
  });
}

async function queryHistory(zone, metric, from, to) {
  const start = from || '-1h';
  const stop = to || 'now()';

  const flux = `
    from(bucket: "${bucket}")
      |> range(start: ${start}, stop: ${stop})
      |> filter(fn: (r) => r._measurement == "sensor_readings")
      |> filter(fn: (r) => r._field == "value")
      |> filter(fn: (r) => r.zone == "${zone}")
      |> filter(fn: (r) => r.metric == "${metric}")
      |> sort(columns: ["_time"])
  `;

  return runFluxQuery(flux, (row) => ({
    time: row._time,
    value: row._value,
  }));
}

async function queryMetricStats(zone, metric, period = '-24h') {
  const flux = `
    from(bucket: "${bucket}")
      |> range(start: ${period})
      |> filter(fn: (r) => r._measurement == "sensor_readings")
      |> filter(fn: (r) => r._field == "value")
      |> filter(fn: (r) => r.zone == "${zone}")
      |> filter(fn: (r) => r.metric == "${metric}")
  `;

  const data = await runFluxQuery(flux);
  if (data.length === 0) {
    return { min: null, max: null, avg: null, count: 0, latest: null };
  }

  const values = data.map((r) => r._value);
  const sum = values.reduce((a, b) => a + b, 0);

  return {
    min: Math.min(...values),
    max: Math.max(...values),
    avg: Number((sum / values.length).toFixed(2)),
    count: values.length,
    latest: values[values.length - 1],
  };
}

async function queryHourlyAverages(zone, metric, period = '-24h') {
  const flux = `
    from(bucket: "${bucket}")
      |> range(start: ${period})
      |> filter(fn: (r) => r._measurement == "sensor_readings")
      |> filter(fn: (r) => r._field == "value")
      |> filter(fn: (r) => r.zone == "${zone}")
      |> filter(fn: (r) => r.metric == "${metric}")
      |> aggregateWindow(every: 1h, fn: mean, createEmpty: false)
      |> sort(columns: ["_time"])
  `;

  return runFluxQuery(flux, (row) => ({
    time: row._time,
    value: Number(row._value.toFixed(2)),
  }));
}

async function queryMultiMetricHistory(zone, metrics, from = '-6h') {
  const results = {};
  for (const metric of metrics) {
    results[metric] = await queryHistory(zone, metric, from);
  }
  return results;
}

async function queryRecentAlerts(limit = 20) {
  const flux = `
    from(bucket: "${bucket}")
      |> range(start: -24h)
      |> filter(fn: (r) => r._measurement == "alerts")
      |> pivot(rowKey: ["_time"], columnKey: ["_field"], valueColumn: "_value")
      |> sort(columns: ["_time"], desc: true)
      |> limit(n: ${limit})
  `;

  const rows = await runFluxQuery(flux);
  return rows.map((row) => ({
    time: row._time,
    zone: row.zone,
    metric: row.metric,
    severity: row.severity,
    message: row.message,
    value: row.value,
    timestamp: row._time,
  }));
}

async function queryAlertCount(period = '-24h') {
  const flux = `
    from(bucket: "${bucket}")
      |> range(start: ${period})
      |> filter(fn: (r) => r._measurement == "alerts")
      |> filter(fn: (r) => r._field == "value")
      |> group(columns: ["severity"])
      |> count()
  `;

  const rows = await runFluxQuery(flux);
  const counts = { critical: 0, warning: 0, total: 0 };
  for (const row of rows) {
    counts[row.severity] = row._value;
    counts.total += row._value;
  }
  return counts;
}

async function checkConnection() {
  try {
    const flux = `from(bucket: "${bucket}") |> range(start: -1m) |> limit(n: 1)`;
    await runFluxQuery(flux);
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  writeSensorReading,
  writeAlert,
  writeActuatorEvent,
  flushWrites,
  queryHistory,
  queryMetricStats,
  queryHourlyAverages,
  queryMultiMetricHistory,
  queryRecentAlerts,
  queryAlertCount,
  checkConnection,
};
