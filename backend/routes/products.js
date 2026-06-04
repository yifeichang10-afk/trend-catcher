const express = require('express');
const { getDb } = require('../database');
const { optionalAuth, authMiddleware } = require('../middleware/auth');
const { calculateProductScore, refreshAllScores } = require('../scoring');

const router = express.Router();

// ========== 数据洞察大盘 ==========
router.get('/dashboard/stats', (req, res) => {
  const db = getDb();

  // 品类分布
  const categoryDist = db.prepare(
    `SELECT category, COUNT(*) as count, SUM(sold) as total_sold, SUM(views) as total_views
     FROM products GROUP BY category`
  ).all();

  // Top5商品（按潜力分）
  const top5 = db.prepare(
    'SELECT id, name, score, sold, views, price, category FROM products WHERE is_seckill = 0 ORDER BY score DESC LIMIT 5'
  ).all();

  // 评分分布（0-20, 20-40, 40-60, 60-80, 80-100）
  const scoreDist = db.prepare(`
    SELECT
      CASE
        WHEN score < 20 THEN '0-20'
        WHEN score < 40 THEN '20-40'
        WHEN score < 60 THEN '40-60'
        WHEN score < 80 THEN '60-80'
        ELSE '80-100'
      END as range,
      COUNT(*) as count
    FROM products GROUP BY range ORDER BY range
  `).all();

  // 总体统计
  const overall = db.prepare(`
    SELECT COUNT(*) as total_products, SUM(sold) as total_sold,
           SUM(views) as total_views, AVG(score) as avg_score,
           SUM(sold * price) as total_gmv
    FROM products WHERE is_seckill = 0
  `).get();

  // 秒杀统计
  const seckillStats = db.prepare(`
    SELECT COUNT(*) as count, SUM(sold) as sold FROM products WHERE is_seckill = 1
  `).get();

  // 价格历史趋势（所有商品最近7天每天平均价格）
  const priceTrend = db.prepare(`
    SELECT DATE(recorded_at) as date, ROUND(AVG(price), 0) as avg_price
    FROM price_history
    GROUP BY DATE(recorded_at)
    ORDER BY date ASC
    LIMIT 7
  `).all();

  // 用户数量
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();

  // 订单统计
  const orderStats = db.prepare(`
    SELECT COUNT(*) as count, COALESCE(SUM(saved), 0) as total_saved FROM orders
  `).get();

  res.json({
    categoryDist,
    top5,
    scoreDist,
    overall,
    seckillStats,
    priceTrend,
    userCount: userCount.count,
    orderStats,
  });
});

// 实时飙升榜 (Top 3 by views) — 放在 /:id 之前避免路由冲突
router.get('/rank/trending', (req, res) => {
  const db = getDb();
  const top = db.prepare('SELECT id, name, views, score FROM products WHERE is_seckill = 0 ORDER BY views DESC LIMIT 3').all();
  res.json(top);
});

// 个性化推荐
router.get('/recommend/list', authMiddleware, (req, res) => {
  const db = getDb();
  const userId = req.user.id;

  const favCategories = db.prepare(`
    SELECT DISTINCT p.category FROM favorites f
    JOIN products p ON f.product_id = p.id
    WHERE f.user_id = ?
  `).all(userId).map(r => r.category);

  const orderCategories = db.prepare(`
    SELECT DISTINCT p.category FROM orders o
    JOIN products p ON o.product_id = p.id
    WHERE o.user_id = ?
  `).all(userId).map(r => r.category);

  let categories = [...new Set([...favCategories, ...orderCategories])];
  if (categories.length === 0) categories = ['food'];

  const favIds = db.prepare('SELECT product_id FROM favorites WHERE user_id = ?').all(userId).map(r => r.product_id);
  const orderIds = db.prepare('SELECT DISTINCT product_id FROM orders WHERE user_id = ?').all(userId).map(r => r.product_id);
  const excludeIds = [...new Set([...favIds, ...orderIds])];

  let query = `SELECT * FROM products WHERE category IN (${categories.map(() => '?').join(',')})`;
  let params = [...categories];

  if (excludeIds.length > 0) {
    query += ` AND id NOT IN (${excludeIds.map(() => '?').join(',')})`;
    params.push(...excludeIds);
  }

  query += ' ORDER BY score DESC LIMIT 4';
  const products = db.prepare(query).all(...params);
  res.json(products);
});

// 商品评分详情（分维度展示）
router.get('/score/:id', (req, res) => {
  const db = getDb();
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: '商品不存在' });

  // 计算品类统计数据
  const products = db.prepare('SELECT * FROM products').all();
  const categoryVelocities = {};
  const categoryStats = {};

  for (const p of products) {
    const hours = Math.max(0, (Date.now() - new Date(p.launch_time || p.created_at)) / 3600000);
    const days = Math.max(hours / 24, 0.1);
    const dailyVelocity = p.sold / days;
    if (!categoryVelocities[p.category]) categoryVelocities[p.category] = { sum: 0, count: 0 };
    categoryVelocities[p.category].sum += dailyVelocity;
    categoryVelocities[p.category].count += 1;
    if (!categoryStats[p.category]) categoryStats[p.category] = { totalViews: 0 };
    categoryStats[p.category].totalViews += p.views;
  }

  const avgVelocity = categoryVelocities[product.category]
    ? categoryVelocities[product.category].sum / categoryVelocities[product.category].count : 0;

  const result = calculateProductScore(product, avgVelocity, categoryStats);
  res.json(result);
});

// 价格历史
router.get('/price-history/:id', (req, res) => {
  const db = getDb();
  const history = db.prepare(
    'SELECT price, recorded_at FROM price_history WHERE product_id = ? ORDER BY recorded_at ASC'
  ).all(req.params.id);
  res.json(history);
});

// 商品列表（支持搜索、排序、筛选、分页）
router.get('/', optionalAuth, (req, res) => {
  const db = getDb();
  const { sort, category, keyword, min_price, max_price, page = 1, limit = 20 } = req.query;

  let conditions = ['is_seckill = 0'];
  let params = [];

  // 偏好筛选
  if (req.user) {
    const user = db.prepare('SELECT pref_food, pref_ticket, pref_hotel FROM users WHERE id = ?').get(req.user.id);
    if (user) {
      const allowedCategories = [];
      if (user.pref_food) allowedCategories.push('food');
      if (user.pref_ticket) allowedCategories.push('ticket');
      if (user.pref_hotel) allowedCategories.push('hotel');
      if (allowedCategories.length > 0 && allowedCategories.length < 3) {
        conditions.push(`category IN (${allowedCategories.map(() => '?').join(',')})`);
        params.push(...allowedCategories);
      }
    }
  }

  if (category) {
    conditions.push('category = ?');
    params.push(category);
  }
  if (keyword) {
    conditions.push('(name LIKE ? OR merchant LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  if (min_price) {
    conditions.push('price >= ?');
    params.push(Number(min_price));
  }
  if (max_price) {
    conditions.push('price <= ?');
    params.push(Number(max_price));
  }

  let orderBy = 'score DESC';
  switch (sort) {
    case 'price_asc': orderBy = 'price ASC'; break;
    case 'price_desc': orderBy = 'price DESC'; break;
    case 'sales': orderBy = 'sold DESC'; break;
    case 'new': orderBy = 'launch_time DESC'; break;
    case 'early_bird': orderBy = 'score DESC'; break; // 早鸟排序
    case 'score': default: orderBy = 'score DESC';
  }

  const offset = (Number(page) - 1) * Number(limit);
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const total = db.prepare(`SELECT COUNT(*) as count FROM products ${where}`).get(...params).count;
  const products = db.prepare(`SELECT * FROM products ${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
    .all(...params, Number(limit), offset);

  // 计算早鸟指数
  const allProducts = db.prepare('SELECT * FROM products').all();
  const categoryStats = {};
  const categoryVelocities = {};
  for (const p of allProducts) {
    const hours = Math.max(0, (Date.now() - new Date(p.launch_time || p.created_at)) / 3600000);
    const days = Math.max(hours / 24, 0.1);
    if (!categoryVelocities[p.category]) categoryVelocities[p.category] = { sum: 0, count: 0 };
    categoryVelocities[p.category].sum += p.sold / days;
    categoryVelocities[p.category].count += 1;
    if (!categoryStats[p.category]) categoryStats[p.category] = { totalViews: 0 };
    categoryStats[p.category].totalViews += p.views;
  }

  // 如果已登录，附加收藏和预约状态
  let favoriteIds = new Set();
  let reminderIds = new Set();
  if (req.user) {
    const favs = db.prepare('SELECT product_id FROM favorites WHERE user_id = ?').all(req.user.id);
    favoriteIds = new Set(favs.map(f => f.product_id));
    const rems = db.prepare('SELECT product_id FROM reminders WHERE user_id = ?').all(req.user.id);
    reminderIds = new Set(rems.map(r => r.product_id));
  }

  res.json({
    products: products.map(p => {
      const avgV = categoryVelocities[p.category] ? categoryVelocities[p.category].sum / categoryVelocities[p.category].count : 0;
      const result = calculateProductScore(p, avgV, categoryStats);
      return {
        ...p,
        early_bird_index: result.early_bird_index,
        is_favorited: favoriteIds.has(p.id),
        is_reminded: reminderIds.has(p.id)
      };
    }),
    total,
    page: Number(page),
    totalPages: Math.ceil(total / Number(limit))
  });
});

// 商品详情
router.get('/:id', optionalAuth, (req, res) => {
  const db = getDb();
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: '商品不存在' });

  // 增加浏览量
  db.prepare('UPDATE products SET views = views + 1 WHERE id = ?').run(req.params.id);

  let is_favorited = false, is_reminded = false;
  if (req.user) {
    is_favorited = !!db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND product_id = ?').get(req.user.id, req.params.id);
    is_reminded = !!db.prepare('SELECT 1 FROM reminders WHERE user_id = ? AND product_id = ?').get(req.user.id, req.params.id);
  }

  res.json({ ...product, views: product.views + 1, is_favorited, is_reminded });
});

module.exports = router;
