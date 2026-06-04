/**
 * 爆款潜力评分引擎
 * 
 * PotentialScore = 0.25×DiscountScore + 0.25×VelocityScore + 0.20×FreshnessScore
 *               + 0.15×MerchantScore + 0.10×CategoryHeat + 0.05×ScarcityScore
 * 
 * 每个维度归一化到 0-100 分，最终得分范围 0-100
 */

const { getDb } = require('./database');

// ============ 各维度计算函数 ============

/**
 * 折扣力度分 (0-100)
 * 折扣越大越有吸引力
 */
function calcDiscountScore(price, originalPrice) {
  if (!originalPrice || originalPrice <= 0) return 0;
  const discountRate = 1 - price / originalPrice; // 0~1
  // 折扣率映射: 20%折扣=40分, 50%折扣=85分, 70%折扣=100分
  return Math.min(100, Math.round(discountRate * 142));
}

/**
 * 销量加速度分 (0-100)
 * 不看总销量，看近期增速 vs 同品类平均增速
 * 这里用 sold/上线天数 作为日均销量，与同品类对比
 */
function calcVelocityScore(product, categoryAvgVelocity) {
  const hoursSinceLaunch = getHoursSinceLaunch(product.launch_time || product.created_at);
  const daysSinceLaunch = Math.max(hoursSinceLaunch / 24, 0.1); // 至少算0.1天
  const dailyVelocity = product.sold / daysSinceLaunch;
  
  if (categoryAvgVelocity <= 0) return 50; // 无参照数据时给中间分
  
  const ratio = dailyVelocity / categoryAvgVelocity;
  // ratio=1 → 50分(平均水平), ratio=2 → 75分, ratio=4+ → 100分
  return Math.min(100, Math.round(25 * Math.log2(ratio + 1) + 25));
}

/**
 * 新鲜度分 (0-100)
 * 指数衰减函数: FreshnessScore = 100 × e^(-λ × hours)
 * λ=0.03 → 24h后≈49分, 48h后≈24分
 */
function calcFreshnessScore(launchTime) {
  const hours = getHoursSinceLaunch(launchTime);
  const lambda = 0.03;
  return Math.round(100 * Math.exp(-lambda * hours));
}

/**
 * 商户信誉分 (0-100)
 * 基于商户评分(4.0-5.0映射到0-100)
 */
function calcMerchantScore(rating) {
  if (!rating) return 50;
  // 提取数字部分，如 "4.8分" → 4.8
  const num = parseFloat(rating);
  if (isNaN(num)) return 50;
  // 4.0=0分, 4.5=50分, 5.0=100分
  return Math.min(100, Math.max(0, Math.round((num - 4.0) * 100)));
}

/**
 * 品类热度分 (0-100)
 * 当前品类在当前时段的整体搜索/浏览热度
 */
function calcCategoryHeat(category, categoryStats) {
  const stats = categoryStats[category];
  if (!stats || !stats.totalViews) return 50;
  
  // 品类总浏览量在所有品类中的占比
  const totalAllViews = Object.values(categoryStats).reduce((s, c) => s + c.totalViews, 0);
  if (totalAllViews === 0) return 50;
  
  const ratio = stats.totalViews / totalAllViews;
  const categoryCount = Object.keys(categoryStats).length || 1;
  const baseline = 1 / categoryCount; // 平均份额
  
  // 超过平均份额的倍数映射到分数
  const heatRatio = ratio / baseline;
  return Math.min(100, Math.round(heatRatio * 50));
}

/**
 * 稀缺度分 (0-100)
 * 库存越少、售罄越高，分数越高
 */
function calcScarcityScore(stock, sold) {
  const total = stock + sold;
  if (total === 0) return 0;
  const soldRatio = sold / total; // 售罄率 0~1
  
  // 售罄率80%+ → 高稀缺
  let score = Math.round(soldRatio * 80);
  
  // 库存 < 10 额外加分
  if (stock < 10) score += 15;
  else if (stock < 50) score += 5;
  
  return Math.min(100, score);
}

/**
 * 早鸟指数 (附加指标)
 * = 新鲜度 × 销量加速度 / (已曝光量 + 1)
 * 用于发现"刚上线、增长快、但还没被大量用户发现"的商品
 */
function calcEarlyBirdIndex(freshnessScore, velocityScore, views) {
  return Math.round((freshnessScore * velocityScore) / (Math.log10(views + 10) * 25));
}

// ============ 工具函数 ============

function getHoursSinceLaunch(launchTime) {
  if (!launchTime) return 48; // 默认48小时
  const launch = new Date(launchTime);
  const now = new Date();
  return Math.max(0, (now - launch) / (1000 * 60 * 60));
}

// ============ 主计算函数 ============

/**
 * 计算单个商品的潜力分
 */
function calculateProductScore(product, categoryAvgVelocity, categoryStats) {
  const discountScore = calcDiscountScore(product.price, product.original_price);
  const velocityScore = calcVelocityScore(product, categoryAvgVelocity);
  const freshnessScore = calcFreshnessScore(product.launch_time || product.created_at);
  const merchantScore = calcMerchantScore(product.rating);
  const categoryHeat = calcCategoryHeat(product.category, categoryStats);
  const scarcityScore = calcScarcityScore(product.stock, product.sold);
  
  // 加权总分
  const totalScore = Math.round(
    0.25 * discountScore +
    0.25 * velocityScore +
    0.20 * freshnessScore +
    0.15 * merchantScore +
    0.10 * categoryHeat +
    0.05 * scarcityScore
  );

  const earlyBirdIndex = calcEarlyBirdIndex(freshnessScore, velocityScore, product.views);

  return {
    score: Math.min(100, Math.max(0, totalScore)),
    early_bird_index: earlyBirdIndex,
    score_breakdown: {
      discount: discountScore,
      velocity: velocityScore,
      freshness: freshnessScore,
      merchant: merchantScore,
      category_heat: categoryHeat,
      scarcity: scarcityScore,
    }
  };
}

/**
 * 批量刷新所有商品的潜力分
 * 由定时任务调用（每5分钟）
 */
function refreshAllScores() {
  const db = getDb();
  const products = db.prepare('SELECT * FROM products').all();
  
  if (products.length === 0) return;

  // 计算各品类平均日销量速度
  const categoryVelocities = {};
  const categoryStats = {};
  
  for (const p of products) {
    const hours = getHoursSinceLaunch(p.launch_time || p.created_at);
    const days = Math.max(hours / 24, 0.1);
    const dailyVelocity = p.sold / days;
    
    if (!categoryVelocities[p.category]) {
      categoryVelocities[p.category] = { sum: 0, count: 0 };
    }
    categoryVelocities[p.category].sum += dailyVelocity;
    categoryVelocities[p.category].count += 1;
    
    if (!categoryStats[p.category]) {
      categoryStats[p.category] = { totalViews: 0 };
    }
    categoryStats[p.category].totalViews += p.views;
  }

  const categoryAvgVelocityMap = {};
  for (const [cat, data] of Object.entries(categoryVelocities)) {
    categoryAvgVelocityMap[cat] = data.count > 0 ? data.sum / data.count : 0;
  }

  // 批量更新
  const updateStmt = db.prepare('UPDATE products SET score = ? WHERE id = ?');
  const updateAll = db.transaction(() => {
    for (const p of products) {
      const avgVelocity = categoryAvgVelocityMap[p.category] || 0;
      const result = calculateProductScore(p, avgVelocity, categoryStats);
      updateStmt.run(result.score, p.id);
    }
  });
  
  updateAll();
  console.log(`[ScoreEngine] ${new Date().toISOString()} - 已刷新 ${products.length} 个商品的潜力分`);
}

module.exports = {
  calculateProductScore,
  refreshAllScores,
  calcDiscountScore,
  calcVelocityScore,
  calcFreshnessScore,
  calcMerchantScore,
  calcCategoryHeat,
  calcScarcityScore,
  calcEarlyBirdIndex,
};
