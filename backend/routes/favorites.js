const express = require('express');
const { getDb } = require('../database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// 获取收藏列表
router.get('/', authMiddleware, (req, res) => {
  const db = getDb();
  const favorites = db.prepare(`
    SELECT p.* FROM favorites f
    JOIN products p ON f.product_id = p.id
    WHERE f.user_id = ?
    ORDER BY f.created_at DESC
  `).all(req.user.id);
  res.json(favorites);
});

// 添加收藏
router.post('/', authMiddleware, (req, res) => {
  const db = getDb();
  const { product_id } = req.body;
  try {
    db.prepare('INSERT OR IGNORE INTO favorites (user_id, product_id) VALUES (?, ?)').run(req.user.id, product_id);
    db.prepare('INSERT INTO messages (user_id, text) VALUES (?, ?)').run(req.user.id, '❤️ 收藏成功');
    res.json({ success: true, action: 'added' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 取消收藏
router.delete('/:productId', authMiddleware, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND product_id = ?').run(req.user.id, req.params.productId);
  res.json({ success: true, action: 'removed' });
});

// 切换收藏状态
router.post('/toggle', authMiddleware, (req, res) => {
  const db = getDb();
  const { product_id } = req.body;
  const exists = db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND product_id = ?').get(req.user.id, product_id);
  if (exists) {
    db.prepare('DELETE FROM favorites WHERE user_id = ? AND product_id = ?').run(req.user.id, product_id);
    res.json({ success: true, action: 'removed', is_favorited: false });
  } else {
    db.prepare('INSERT INTO favorites (user_id, product_id) VALUES (?, ?)').run(req.user.id, product_id);
    res.json({ success: true, action: 'added', is_favorited: true });
  }
});

// 预约提醒
router.get('/reminders', authMiddleware, (req, res) => {
  const db = getDb();
  const reminders = db.prepare(`
    SELECT p.* FROM reminders r
    JOIN products p ON r.product_id = p.id
    WHERE r.user_id = ?
  `).all(req.user.id);
  res.json(reminders);
});

router.post('/reminders/toggle', authMiddleware, (req, res) => {
  const db = getDb();
  const { product_id } = req.body;
  const exists = db.prepare('SELECT 1 FROM reminders WHERE user_id = ? AND product_id = ?').get(req.user.id, product_id);
  if (exists) {
    db.prepare('DELETE FROM reminders WHERE user_id = ? AND product_id = ?').run(req.user.id, product_id);
    res.json({ success: true, action: 'removed', is_reminded: false });
  } else {
    db.prepare('INSERT INTO reminders (user_id, product_id) VALUES (?, ?)').run(req.user.id, product_id);
    res.json({ success: true, action: 'added', is_reminded: true });
  }
});

module.exports = router;
