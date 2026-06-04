const express = require('express');
const cors = require('cors');
const path = require('path');
const http = require('http');

const { initDatabase } = require('./database');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3001;

// ============ SSE 客户端管理 ============
const sseClients = new Set();

// ============ 中间件 ============
app.use(cors());
app.use(express.json());

function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    client.write(msg);
  }
}
app.set('broadcast', broadcast);

// ============ 启动函数 ============
async function start() {
  // 先初始化数据库（sql.js 是异步加载 WASM）
  await initDatabase();
  console.log('✅ 数据库初始化完成');

  // 数据库就绪后再加载路由（路由模块会调用 getDb）
  const usersRouter = require('./routes/users');
  const productsRouter = require('./routes/products');
  const seckillRouter = require('./routes/seckill');
  const ordersRouter = require('./routes/orders');
  const favoritesRouter = require('./routes/favorites');
  const messagesRouter = require('./routes/messages');
  const { refreshAllScores } = require('./scoring');

  // ============ API 路由 ============
  app.use('/api/auth', usersRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/seckill', seckillRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/favorites', favoritesRouter);
  app.use('/api/reminders', favoritesRouter);
  app.use('/api/messages', messagesRouter);

  // 健康检查 + 服务器时间同步
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  app.get('/api/server-time', (req, res) => {
    res.json({ serverTime: Date.now() });
  });

  // ============ SSE 实时推送通道 ============
  app.get('/api/events', (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write('data: {"type":"connected"}\n\n');
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
  });

  // ============ 定时任务：刷新潜力分 ============
  try { refreshAllScores(); } catch (e) { console.error('[ScoreEngine] 初始刷新失败:', e.message); }
  setInterval(() => {
    try {
      refreshAllScores();
      broadcast('score_refresh', { time: new Date().toISOString() });
    } catch (e) { console.error('[ScoreEngine] 定时刷新失败:', e.message); }
  }, 5 * 60 * 1000);

  // ============ 静态文件服务 ============
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(__dirname, '../frontend/dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
    });
  }

  server.listen(PORT, () => {
    console.log(`🔥 先知·爆款捕手 API 服务启动: http://localhost:${PORT}`);
    console.log(`   环境: ${process.env.NODE_ENV || 'development'}`);
  });
}

start().catch(err => {
  console.error('启动失败:', err);
  process.exit(1);
});
