const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb } = require('../database');
const { generateToken, authMiddleware } = require('../middleware/auth');

const router = express.Router();

// 注册
router.post('/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: '用户名和密码不能为空' });
  if (password.length < 4) return res.status(400).json({ error: '密码至少4位' });

  const db = getDb();
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) return res.status(409).json({ error: '用户名已存在' });

  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(username, hash);
  const user = { id: result.lastInsertRowid, username };

  // 添加欢迎消息
  db.prepare('INSERT INTO messages (user_id, text) VALUES (?, ?)').run(user.id, '欢迎来到先知·爆款捕手！');

  res.json({ token: generateToken(user), user: { id: user.id, username } });
});

// 登录
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: '用户名和密码不能为空' });

  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }

  res.json({
    token: generateToken(user),
    user: {
      id: user.id,
      username: user.username,
      prefs: { food: !!user.pref_food, ticket: !!user.pref_ticket, hotel: !!user.pref_hotel }
    }
  });
});

// 获取当前用户信息
router.get('/me', authMiddleware, (req, res) => {
  const db = getDb();
  const user = db.prepare('SELECT id, username, pref_food, pref_ticket, pref_hotel FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  res.json({
    id: user.id,
    username: user.username,
    prefs: { food: !!user.pref_food, ticket: !!user.pref_ticket, hotel: !!user.pref_hotel }
  });
});

// 更新偏好
router.put('/prefs', authMiddleware, (req, res) => {
  const { food, ticket, hotel } = req.body;
  const db = getDb();
  db.prepare('UPDATE users SET pref_food = ?, pref_ticket = ?, pref_hotel = ? WHERE id = ?')
    .run(food ? 1 : 0, ticket ? 1 : 0, hotel ? 1 : 0, req.user.id);
  res.json({ success: true, prefs: { food: !!food, ticket: !!ticket, hotel: !!hotel } });
});

module.exports = router;
