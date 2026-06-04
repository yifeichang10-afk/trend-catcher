const express = require('express');
const { getDb } = require('../database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// 获取消息列表
router.get('/', authMiddleware, (req, res) => {
  const db = getDb();
  const messages = db.prepare(
    'SELECT * FROM messages WHERE user_id = ? ORDER BY created_at DESC LIMIT 20'
  ).all(req.user.id);
  res.json(messages);
});

// 记录浏览历史
router.post('/browse', authMiddleware, (req, res) => {
  const db = getDb();
  const { product_id } = req.body;
  db.prepare('INSERT INTO browse_history (user_id, product_id) VALUES (?, ?)').run(req.user.id, product_id);
  res.json({ success: true });
});

module.exports = router;
