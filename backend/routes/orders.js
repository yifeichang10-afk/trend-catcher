const express = require('express');
const { getDb } = require('../database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// 下单
router.post('/', authMiddleware, (req, res) => {
  const db = getDb();
  const { product_id } = req.body;

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(product_id);
  if (!product) return res.status(404).json({ error: '商品不存在' });
  if (product.stock <= 0) return res.status(400).json({ error: '库存不足' });

  const saved = product.original_price - product.price;

  // 使用事务确保库存安全
  const createOrder = db.transaction(() => {
    // 再次检查库存（乐观锁思路）
    const current = db.prepare('SELECT stock FROM products WHERE id = ?').get(product_id);
    if (current.stock <= 0) throw new Error('库存不足');

    db.prepare('UPDATE products SET stock = stock - 1, sold = sold + 1 WHERE id = ?').run(product_id);
    const result = db.prepare(
      'INSERT INTO orders (user_id, product_id, product_name, price, saved) VALUES (?, ?, ?, ?, ?)'
    ).run(req.user.id, product_id, product.name, product.price, saved);

    // 添加消息
    db.prepare('INSERT INTO messages (user_id, text) VALUES (?, ?)')
      .run(req.user.id, `🎉 抢购成功！${product.name}，省了¥${saved}`);

    return result.lastInsertRowid;
  });

  try {
    const orderId = createOrder();

    // SSE 广播库存变动
    const broadcast = req.app.get('broadcast');
    if (broadcast) {
      const updated = db.prepare('SELECT id, stock, sold FROM products WHERE id = ?').get(product_id);
      broadcast('stock_update', { product_id, stock: updated.stock, sold: updated.sold });
    }

    res.json({
      success: true,
      order_id: orderId,
      saved,
      message: `抢购成功！省了¥${saved}`
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 我的订单
router.get('/', authMiddleware, (req, res) => {
  const db = getDb();
  const orders = db.prepare(`
    SELECT o.*, p.category, p.type FROM orders o
    LEFT JOIN products p ON o.product_id = p.id
    WHERE o.user_id = ?
    ORDER BY o.created_at DESC
    LIMIT 50
  `).all(req.user.id);
  res.json(orders);
});

// 个人统计
router.get('/stats', authMiddleware, (req, res) => {
  const db = getDb();
  const userId = req.user.id;

  const totalSaved = db.prepare('SELECT COALESCE(SUM(saved), 0) as total FROM orders WHERE user_id = ?').get(userId).total;
  const purchaseCount = db.prepare('SELECT COUNT(*) as count FROM orders WHERE user_id = ?').get(userId).count;

  // 爆款命中率：浏览过的商品中 score >= 90 的比例
  const browseTotal = db.prepare('SELECT COUNT(DISTINCT product_id) as count FROM browse_history WHERE user_id = ?').get(userId).count;
  const browseHit = db.prepare(`
    SELECT COUNT(DISTINCT bh.product_id) as count FROM browse_history bh
    JOIN products p ON bh.product_id = p.id
    WHERE bh.user_id = ? AND p.score >= 90
  `).get(userId).count;
  const hitRate = browseTotal > 0 ? Math.round((browseHit / browseTotal) * 100) : 0;

  res.json({ totalSaved, purchaseCount, hitRate });
});

module.exports = router;
