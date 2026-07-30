const { WebSocketServer } = require('ws');

let wss = null;
const clients = new Set();

function initWebSocket(port) {
  wss = new WebSocketServer({ port });
  console.log(`WebSocket server listening on port ${port}`);

  wss.on('connection', (ws) => {
    clients.add(ws);
    ws.on('close', () => clients.delete(ws));
    ws.send(JSON.stringify({ type: 'connected', payload: { message: 'GreenhousePulse live stream' } }));
  });

  return wss;
}

function broadcast(type, payload) {
  if (!wss) return;
  const message = JSON.stringify({ type, payload, timestamp: new Date().toISOString() });
  for (const client of clients) {
    if (client.readyState === 1) client.send(message);
  }
}

function broadcastReading(reading) { broadcast('reading', reading); }
function broadcastAlert(alert) { broadcast('alert', alert); }
function broadcastActuator(data) { broadcast('actuator', data); }
function broadcastAutomation(data) { broadcast('automation', data); }

function getClientCount() {
  return clients.size;
}

module.exports = {
  initWebSocket,
  broadcastReading,
  broadcastAlert,
  broadcastActuator,
  broadcastAutomation,
  getClientCount,
};
