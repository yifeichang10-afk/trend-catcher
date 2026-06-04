const { getDb, initDatabase } = require('./database');
const bcrypt = require('bcryptjs');

async function seed() {
  await initDatabase();
  const db = getDb();

  // 清空旧数据
  db.exec(`
    DELETE FROM price_history;
    DELETE FROM browse_history;
    DELETE FROM messages;
    DELETE FROM reminders;
    DELETE FROM favorites;
    DELETE FROM orders;
    DELETE FROM products;
    DELETE FROM users;
  `);

  // 创建演示用户
  const hash = bcrypt.hashSync('123456', 10);
  db.prepare(`INSERT INTO users (username, password_hash) VALUES (?, ?)`).run('demo', hash);
  db.prepare(`INSERT INTO users (username, password_hash) VALUES (?, ?)`).run('testuser', hash);

  // 普通商品
  const normalProducts = [
    {
      id: 'sh1', name: '🥟 南翔馒头店·蟹黄汤包', description: '皮薄馅大，南京路必吃',
      category: 'food', price: 58, original_price: 128, discount: '4.5折', score: 96,
      launch_time: '2025-05-26T11:00:00', expiry_hours: 48, stock: 210, sold: 892, views: 4280,
      type: '代金券', reason: '老字号必吃榜', coupon: '满100减10', merchant: '南翔馒头店',
      address: '南京路步行街', hours: '10:00-21:00', rating: '4.8分',
      detail_desc: '百年老店蟹黄汤包，美团独家代金券'
    },
    {
      id: 'sh2', name: '🏰 迪士尼·午后乐园票', description: '15点后入园+餐饮券',
      category: 'ticket', price: 299, original_price: 599, discount: '5折', score: 98,
      launch_time: '2025-05-26T09:00:00', expiry_hours: 36, stock: 124, sold: 1880, views: 9360,
      type: '门票', reason: '官方联名限量', coupon: null, merchant: '上海迪士尼',
      address: '浦东新区川沙', hours: '15:00-21:00', rating: '4.9分',
      detail_desc: '初夏限定午后票，含50元餐饮券'
    },
    {
      id: 'sh3', name: '🏨 外滩W酒店·奇幻套房', description: '江景+双早+酒廊',
      category: 'hotel', price: 2399, original_price: 5680, discount: '4.2折', score: 93,
      launch_time: '2025-05-25T18:00:00', expiry_hours: 72, stock: 38, sold: 410, views: 3120,
      type: '酒店', reason: '奢华精选', coupon: '连住减200', merchant: 'W酒店',
      address: '旅顺路66号', hours: '全天', rating: '4.7分',
      detail_desc: '外滩江景套房含双早'
    },
    {
      id: 'sh4', name: '🦀 蟹尊苑·双人蟹宴', description: '大闸蟹+秃黄油拌饭',
      category: 'food', price: 288, original_price: 688, discount: '4.2折', score: 94,
      launch_time: '2025-05-26T14:00:00', expiry_hours: 48, stock: 86, sold: 410, views: 2760,
      type: '套餐', reason: '美食林一星', coupon: '赠酸梅汤', merchant: '蟹尊苑',
      address: '外滩5号', hours: '11:30-21:30', rating: '4.6分',
      detail_desc: '金秋蟹宴双人套餐'
    },
    {
      id: 'sh5', name: '🎡 欢乐谷·夜场票', description: '17点后+快速通',
      category: 'ticket', price: 129, original_price: 299, discount: '4.3折', score: 90,
      launch_time: '2025-05-26T10:30:00', expiry_hours: 32, stock: 330, sold: 1210, views: 4820,
      type: '夜场票', reason: '景区热销', coupon: null, merchant: '上海欢乐谷',
      address: '松江区林湖路', hours: '17:00-22:00', rating: '4.5分',
      detail_desc: '夜场狂欢+谷木游龙快速通'
    }
  ];

  // 秒杀商品
  const now = new Date();
  const seckillProducts = [
    {
      id: 'sk1', name: '⏰ 限时秒杀·海底捞双人套餐', description: '锅底+肉品+虾滑',
      category: 'food', price: 99, original_price: 298, discount: '3.3折', score: 99,
      stock: 50, sold: 320, views: 8900, type: '秒杀', reason: '整点秒杀',
      merchant: '海底捞火锅', address: '人民广场店', hours: '10:00-次日6点', rating: '4.9分',
      detail_desc: '限量50份，手慢无', is_seckill: 1,
      seckill_start: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 14, 0, 0).toISOString(),
      seckill_end: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 15, 0, 0).toISOString(),
      seckill_session: '14:00场'
    },
    {
      id: 'sk2', name: '⚡ 秒杀·上海野生动物园门票', description: '成人票+游览车',
      category: 'ticket', price: 89, original_price: 199, discount: '4.5折', score: 97,
      stock: 100, sold: 560, views: 6200, type: '秒杀', reason: '整点秒杀',
      merchant: '上海野生动物园', address: '浦东新区南六公路', hours: '9:00-17:00', rating: '4.7分',
      detail_desc: '秒杀票不可退改', is_seckill: 1,
      seckill_start: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20, 0, 0).toISOString(),
      seckill_end: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 21, 0, 0).toISOString(),
      seckill_session: '20:00场'
    }
  ];

  const insertProduct = (p) => {
    const data = {
      launch_time: null, expiry_hours: 48, is_seckill: 0,
      seckill_start: null, seckill_end: null, seckill_session: null,
      coupon: null, ...p
    };
    db.prepare(`
      INSERT INTO products (id, name, description, category, price, original_price, discount, score,
        launch_time, expiry_hours, stock, sold, views, type, reason, coupon, merchant, address,
        hours, rating, detail_desc, is_seckill, seckill_start, seckill_end, seckill_session)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      data.id, data.name, data.description, data.category, data.price, data.original_price,
      data.discount, data.score, data.launch_time, data.expiry_hours, data.stock, data.sold,
      data.views, data.type, data.reason, data.coupon, data.merchant, data.address,
      data.hours, data.rating, data.detail_desc, data.is_seckill ? 1 : 0,
      data.seckill_start, data.seckill_end, data.seckill_session
    );
  };

  const insertMany = db.transaction((products) => {
    for (const p of products) {
      insertProduct(p);
    }
  });

  insertMany([...normalProducts, ...seckillProducts]);

  // 给 demo 用户添加欢迎消息
  db.prepare(`INSERT INTO messages (user_id, text) VALUES (1, '欢迎来到先知·爆款捕手！')`).run();

  // 生成价格历史数据（模拟过去7天的价格波动）
  const insertPrice = db.prepare('INSERT INTO price_history (product_id, price, recorded_at) VALUES (?, ?, ?)');
  const seedPriceHistory = db.transaction(() => {
    for (const p of [...normalProducts, ...seckillProducts]) {
      const basePrice = p.original_price;
      for (let day = 6; day >= 0; day--) {
        const date = new Date();
        date.setDate(date.getDate() - day);
        date.setHours(10, 0, 0, 0);
        // 模拟价格逐步降低的趋势（从原价向现价靠拢）
        const progress = (6 - day) / 6; // 0→1
        const dayPrice = Math.round(basePrice - (basePrice - p.price) * Math.pow(progress, 0.6) + (Math.random() - 0.5) * basePrice * 0.05);
        insertPrice.run(p.id, Math.max(p.price, dayPrice), date.toISOString());
      }
    }
  });
  seedPriceHistory();

  // 保存到磁盘
  db.save();

  console.log('✅ 数据库初始化完成！');
  console.log(`   - 用户: 2 (demo/123456, testuser/123456)`);
  console.log(`   - 普通商品: ${normalProducts.length}`);
  console.log(`   - 秒杀商品: ${seckillProducts.length}`);
  console.log(`   - 价格历史: ${(normalProducts.length + seckillProducts.length) * 7} 条`);
}

seed().catch(err => { console.error('Seed 失败:', err); process.exit(1); });
