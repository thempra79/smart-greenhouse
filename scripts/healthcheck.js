const http = require('http');

const endpoints = [
  '/api/health',
  '/api/zones/overview',
  '/api/devices/stats',
  '/api/automation',
  '/api/statistics/greenhouse',
];

const host = process.argv[2] || 'localhost';
const port = process.argv[3] || 3000;

async function check(path) {
  return new Promise((resolve) => {
    http.get(`http://${host}:${port}${path}`, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        const ok = res.statusCode === 200;
        console.log(`${ok ? '✓' : '✗'} ${path} (${res.statusCode})`);
        resolve(ok);
      });
    }).on('error', (err) => {
      console.log(`✗ ${path} (${err.message})`);
      resolve(false);
    });
  });
}

(async () => {
  console.log(`Healthcheck: http://${host}:${port}\n`);
  const results = await Promise.all(endpoints.map(check));
  const passed = results.filter(Boolean).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})();
