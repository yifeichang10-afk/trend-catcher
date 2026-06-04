const express = require('express');
const { getDb } = require('../database');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

// 秒杀商品列表
router.get('/', optionalAuth, (req, res) => {
  const db = getDb();
  const products = db.prepare('SELECT * FROM products WHERE is_seckill = 1 ORDER BY score DESC').all();

  let favoriteIds = new Set();
  let reminderIds = new Set();
  if (req.user) {
    const favs = db.prepare('SELECT product_id FROM favorites WHERE user_id = ?').all(req.user.id);
    favoriteIds = new Set(favs.map(f => f.product_id));
    const rems = db.prepare('SELECT product_id FROM reminders WHERE user_id = ?').all(req.user.id);
    reminderIds = new Set(rems.map(r => r.product_id));
  }

  res.json({
    products: products.map(p => ({
      ...p,
      is_favorited: favoriteIds.has(p.id),
      is_reminded: reminderIds.has(p.id)
    })),
    serverTime: Date.now()
  });
});

module.exports = router;
