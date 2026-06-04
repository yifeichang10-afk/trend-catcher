import { useRef, useEffect, useState } from 'react';
import { useAuth, useToast } from '../hooks/useStore';
import { orderAPI, productAPI, favoriteAPI } from '../api';

// 模拟用户评价数据
const mockReviews = [
  { user: '小红薯🍓', time: '2小时前', text: '性价比超高！已经回购第三次了，强烈推荐～', rating: 5 },
  { user: '吃货达人', time: '5小时前', text: '朋友推荐来的，果然没让我失望，下次还来', rating: 5 },
  { user: '精打细算王', time: '1天前', text: '这个价格真的太香了，比直接去便宜一半', rating: 4 },
];

// 商品分类对应的渐变色和图标
const categoryThemes = {
  food: { gradient: 'linear-gradient(135deg, #ff9a56, #ff6b35)', icon: '🍽️', label: '美食' },
  ticket: { gradient: 'linear-gradient(135deg, #667eea, #764ba2)', icon: '🎡', label: '门票' },
  hotel: { gradient: 'linear-gradient(135deg, #f093fb, #f5576c)', icon: '🏨', label: '酒店' },
};

export default function DetailDrawer({ product, open, onClose, onUpdate }) {
  const { isLoggedIn } = useAuth();
  const { showToast } = useToast();
  const canvasRef = useRef(null);
  const [scoreData, setScoreData] = useState(null);
  const [showChart, setShowChart] = useState(false);
  const [isFav, setIsFav] = useState(false);
  const [activeSection, setActiveSection] = useState('info'); // info | score | reviews

  useEffect(() => {
    if (open && product) {
      setScoreData(null);
      setShowChart(false);
      setIsFav(product.is_favorited || false);
      setActiveSection('info');
      productAPI.scoreBreakdown(product.id)
        .then(res => setScoreData(res.data))
        .catch(() => {});
    }
  }, [open, product?.id]);

  const handleBuy = async () => {
    if (!isLoggedIn) { showToast('请先登录'); return; }
    if (!product || product.stock <= 0) { showToast('库存不足'); return; }
    try {
      const res = await orderAPI.create(product.id);
      showToast(`🎉 ${res.data.message}`);
      onUpdate?.();
      onClose();
    } catch (err) {
      showToast(err.response?.data?.error || '抢购失败');
    }
  };

  const handleFav = async () => {
    if (!isLoggedIn) { showToast('请先登录'); return; }
    try {
      await favoriteAPI.toggle(product.id);
      setIsFav(!isFav);
      showToast(isFav ? '取消收藏' : '❤️ 收藏成功');
    } catch { showToast('操作失败'); }
  };

  const loadPriceChart = async () => {
    setShowChart(true);
    try {
      const res = await productAPI.priceHistory(product.id);
      const history = res.data;
      const canvas = canvasRef.current;
      if (!canvas || history.length === 0) return;

      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = 300 * dpr;
      canvas.height = 160 * dpr;
      canvas.style.width = '300px';
      canvas.style.height = '160px';
      ctx.scale(dpr, dpr);
      const cw = 300, ch = 160;

      ctx.clearRect(0, 0, cw, ch);

      const prices = history.map(item => item.price);
      const maxP = Math.max(...prices);
      const minP = Math.min(...prices);
      const range = maxP - minP || 1;

      // 渐变填充区域
      const step = (cw - 50) / Math.max(prices.length - 1, 1);
      const gradient = ctx.createLinearGradient(0, 20, 0, ch - 20);
      gradient.addColorStop(0, 'rgba(255,123,44,0.15)');
      gradient.addColorStop(1, 'rgba(255,123,44,0)');

      ctx.beginPath();
      ctx.moveTo(30, ch - 25);
      prices.forEach((p, i) => {
        const x = 30 + i * step;
        const y = ch - 30 - ((p - minP) / range) * (ch - 60);
        ctx.lineTo(x, y);
      });
      ctx.lineTo(30 + (prices.length - 1) * step, ch - 25);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();

      // 价格曲线
      ctx.beginPath();
      prices.forEach((p, i) => {
        const x = 30 + i * step;
        const y = ch - 30 - ((p - minP) / range) * (ch - 60);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#ff7b2c';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // 数据点
      prices.forEach((p, i) => {
        const x = 30 + i * step;
        const y = ch - 30 - ((p - minP) / range) * (ch - 60);
        ctx.beginPath();
        ctx.arc(x, y, i === prices.length - 1 ? 5 : 3, 0, Math.PI * 2);
        ctx.fillStyle = i === prices.length - 1 ? '#dc2626' : '#ff7b2c';
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // 当前价标注
      const lastX = 30 + (prices.length - 1) * step;
      const lastY = ch - 30 - ((prices[prices.length - 1] - minP) / range) * (ch - 60);
      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`¥${prices[prices.length - 1]}`, lastX - 25, lastY - 12);

      // X轴标签
      ctx.fillStyle = '#9ca3af';
      ctx.font = '10px sans-serif';
      history.forEach((item, i) => {
        if (i === 0 || i === Math.floor(history.length / 2) || i === history.length - 1) {
          const label = i === history.length - 1 ? '今天' : i === 0 ? '7天前' : '3天前';
          ctx.fillText(label, 30 + i * step - 12, ch - 5);
        }
      });
    } catch {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 300, 160);
      ctx.fillStyle = '#999';
      ctx.font = '12px sans-serif';
      ctx.fillText('暂无价格历史数据', 90, 80);
    }
  };

  if (!product) return null;

  const theme = categoryThemes[product.category] || categoryThemes.food;
  const discount = product.original_price > 0
    ? Math.round((1 - product.price / product.original_price) * 100) : 0;
  const progress = ((product.sold / (product.sold + product.stock)) * 100).toFixed(0);

  const dimensionLabels = {
    discount: { label: '折扣力度', icon: '💰' },
    velocity: { label: '销量增速', icon: '📈' },
    freshness: { label: '新鲜度', icon: '🆕' },
    merchant: { label: '商户信誉', icon: '⭐' },
    category_heat: { label: '品类热度', icon: '🔥' },
    scarcity: { label: '稀缺度', icon: '⏳' },
  };

  const sectionTabs = [
    { key: 'info', label: '商品详情' },
    { key: 'score', label: '潜力分析' },
    { key: 'reviews', label: `用户评价(${mockReviews.length})` },
  ];

  return (
    <>
      <div className={`overlay ${open ? 'show' : ''}`} onClick={onClose} />
      <div className={`detail-drawer ${open ? 'open' : ''}`}>

        {/* ====== 头图区域 ====== */}
        <div style={{
          background: theme.gradient,
          margin: '-20px -20px 0 -20px',
          padding: '20px 20px 24px',
          borderRadius: '28px 28px 0 0',
          position: 'relative',
        }}>
          <button onClick={onClose} style={{
            position: 'absolute', top: 12, right: 16,
            background: 'rgba(255,255,255,0.25)', border: 'none',
            borderRadius: '50%', width: 32, height: 32,
            fontSize: 16, color: '#fff', cursor: 'pointer',
            backdropFilter: 'blur(4px)',
          }}>✕</button>

          <div style={{ fontSize: 48, marginBottom: 8 }}>{theme.icon}</div>
          <h3 style={{ color: '#fff', fontSize: '1.2rem', marginBottom: 4 }}>{product.name}</h3>
          <div style={{ color: 'rgba(255,255,255,0.85)', fontSize: '0.82rem' }}>
            {product.description}
          </div>

          {/* 价格区 */}
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 12 }}>
            <span style={{ fontSize: '2rem', fontWeight: 800, color: '#fff' }}>¥{product.price}</span>
            <span style={{ textDecoration: 'line-through', color: 'rgba(255,255,255,0.6)', fontSize: '0.9rem' }}>¥{product.original_price}</span>
            <span style={{
              background: 'rgba(255,255,255,0.25)', color: '#fff',
              padding: '2px 10px', borderRadius: 20, fontSize: '0.75rem', fontWeight: 600,
              backdropFilter: 'blur(4px)',
            }}>省{discount}%</span>
          </div>

          {/* 标签行 */}
          <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
            <span style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', padding: '3px 10px', borderRadius: 20, fontSize: '0.7rem' }}>
              {theme.label}
            </span>
            <span style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', padding: '3px 10px', borderRadius: 20, fontSize: '0.7rem' }}>
              🔥 {product.score}分
            </span>
            {product.coupon && (
              <span style={{ background: 'rgba(255,255,0,0.2)', color: '#fff', padding: '3px 10px', borderRadius: 20, fontSize: '0.7rem' }}>
                🎫 {product.coupon}
              </span>
            )}
            {scoreData && scoreData.early_bird_index >= 80 && (
              <span style={{ background: 'rgba(52,211,153,0.3)', color: '#fff', padding: '3px 10px', borderRadius: 20, fontSize: '0.7rem' }}>
                🐣 早鸟发现
              </span>
            )}
          </div>
        </div>

        {/* ====== 商户信息卡片 ====== */}
        <div style={{
          background: '#f9fafb', borderRadius: 16, padding: '14px 16px',
          margin: '16px 0', display: 'flex', gap: 12, alignItems: 'center',
        }}>
          <div style={{
            width: 48, height: 48, borderRadius: 12,
            background: theme.gradient,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 22, flexShrink: 0,
          }}>{theme.icon}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 2 }}>{product.merchant}</div>
            <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>
              📍 {product.address} · ⭐ {product.rating}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#9ca3af' }}>🕒 {product.hours}</div>
          </div>
        </div>

        {/* ====== 销售进度 ====== */}
        <div style={{ margin: '0 0 12px', padding: '0 4px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#6b7280', marginBottom: 4 }}>
            <span>已售 {product.sold}</span>
            <span>剩余 {product.stock}</span>
          </div>
          <div style={{ background: '#f0f0f0', borderRadius: 20, height: 8, overflow: 'hidden' }}>
            <div style={{
              background: 'linear-gradient(90deg, #ff7b2c, #ff4d6d)',
              height: '100%', borderRadius: 20, width: `${progress}%`, transition: 'width 0.5s',
            }} />
          </div>
          <div style={{ textAlign: 'right', fontSize: '0.7rem', color: '#9ca3af', marginTop: 2 }}>{progress}% 售罄</div>
        </div>

        {/* ====== Tab 切换 ====== */}
        <div style={{ display: 'flex', borderBottom: '1px solid #f0f0f0', marginBottom: 12 }}>
          {sectionTabs.map(tab => (
            <div key={tab.key} onClick={() => setActiveSection(tab.key)} style={{
              flex: 1, textAlign: 'center', padding: '10px 0', fontSize: '0.82rem',
              fontWeight: activeSection === tab.key ? 700 : 400,
              color: activeSection === tab.key ? '#e8590c' : '#6b7280',
              borderBottom: activeSection === tab.key ? '2px solid #e8590c' : '2px solid transparent',
              cursor: 'pointer', transition: 'all 0.2s',
            }}>{tab.label}</div>
          ))}
        </div>

        {/* ====== 商品详情 ====== */}
        {activeSection === 'info' && (
          <div style={{ fontSize: '0.88rem', color: '#374151', lineHeight: 1.8 }}>
            <p style={{ marginBottom: 12 }}>📖 {product.detail_desc || product.description}</p>

            <div style={{ background: '#fff7ed', borderRadius: 12, padding: '12px 14px', marginBottom: 12 }}>
              <div style={{ fontWeight: 600, fontSize: '0.82rem', color: '#e8590c', marginBottom: 8 }}>📋 套餐详情</div>
              <div style={{ fontSize: '0.8rem', color: '#4b5563', lineHeight: 2 }}>
                <div>✅ {product.name.replace(/^[^\s]*\s/, '')}</div>
                <div>✅ 有效期至活动结束</div>
                <div>✅ 不可与其他优惠叠加</div>
                {product.coupon && <div>✅ 下单赠送：{product.coupon}</div>}
              </div>
            </div>

            {/* 价格走势 */}
            <div style={{ marginBottom: 12 }}>
              <div onClick={loadPriceChart} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                cursor: 'pointer', padding: '8px 0',
              }}>
                <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>📈 价格走势（近7天）</span>
                <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{showChart ? '收起' : '展开'}</span>
              </div>
              {showChart && (
                <canvas ref={canvasRef} width={300} height={160} style={{
                  display: 'block', margin: '0 auto', width: '100%', maxWidth: 300,
                  background: '#fafafa', borderRadius: 12,
                }} />
              )}
            </div>
          </div>
        )}

        {/* ====== 潜力分析 ====== */}
        {activeSection === 'score' && scoreData && (
          <div>
            <div style={{
              textAlign: 'center', padding: '16px 0', marginBottom: 12,
            }}>
              <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#e8590c' }}>
                {scoreData.score}<span style={{ fontSize: '0.9rem', fontWeight: 400, color: '#9ca3af' }}>/100</span>
              </div>
              <div style={{ fontSize: '0.82rem', color: '#6b7280', marginTop: 4 }}>
                {scoreData.score >= 80 ? '🔥 高爆款潜力' : scoreData.score >= 50 ? '📈 有一定潜力' : '📊 潜力一般'}
              </div>
              {scoreData.early_bird_index >= 80 && (
                <div style={{
                  display: 'inline-block', marginTop: 8,
                  background: 'linear-gradient(135deg, #34d399, #10b981)',
                  color: '#fff', padding: '4px 14px', borderRadius: 20,
                  fontSize: '0.78rem', fontWeight: 600,
                }}>🐣 早鸟指数 {scoreData.early_bird_index} — 快人一步发现</div>
              )}
            </div>

            {Object.entries(scoreData.score_breakdown).map(([key, val]) => (
              <div key={key} style={{ display: 'flex', alignItems: 'center', marginBottom: 8, padding: '0 4px' }}>
                <span style={{ width: 24, fontSize: '0.9rem' }}>{dimensionLabels[key]?.icon}</span>
                <span style={{ width: 60, fontSize: '0.78rem', color: '#6b7280' }}>{dimensionLabels[key]?.label}</span>
                <div style={{ flex: 1, height: 8, background: '#f3f4f6', borderRadius: 4, marginRight: 10 }}>
                  <div style={{
                    height: '100%', borderRadius: 4, width: `${val}%`,
                    background: val >= 80 ? 'linear-gradient(90deg, #34d399, #10b981)' :
                      val >= 50 ? 'linear-gradient(90deg, #fbbf24, #f59e0b)' :
                      'linear-gradient(90deg, #f87171, #ef4444)',
                    transition: 'width 0.6s ease',
                  }} />
                </div>
                <span style={{ width: 32, textAlign: 'right', fontWeight: 700, fontSize: '0.85rem',
                  color: val >= 80 ? '#10b981' : val >= 50 ? '#f59e0b' : '#ef4444',
                }}>{val}</span>
              </div>
            ))}

            <div style={{
              background: '#f0fdf4', borderRadius: 12, padding: '10px 14px',
              fontSize: '0.78rem', color: '#166534', marginTop: 12, lineHeight: 1.7,
            }}>
              💡 <b>评分说明：</b>潜力分基于折扣力度、销量增速、新鲜度、商户信誉、品类热度、稀缺度六个维度实时计算，每5分钟自动更新。
            </div>
          </div>
        )}
        {activeSection === 'score' && !scoreData && (
          <div style={{ textAlign: 'center', padding: 32, color: '#9ca3af' }}>加载评分数据中...</div>
        )}

        {/* ====== 用户评价 ====== */}
        {activeSection === 'reviews' && (
          <div>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '8px 0 16px', borderBottom: '1px solid #f3f4f6', marginBottom: 12,
            }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#e8590c' }}>4.8</div>
                <div style={{ fontSize: '0.7rem', color: '#9ca3af' }}>综合评分</div>
              </div>
              <div style={{ flex: 1 }}>
                {[5,4,3].map(star => (
                  <div key={star} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                    <span style={{ fontSize: '0.7rem', width: 30 }}>{star}星</span>
                    <div style={{ flex: 1, height: 4, background: '#f3f4f6', borderRadius: 2 }}>
                      <div style={{
                        height: '100%', borderRadius: 2,
                        background: '#fbbf24',
                        width: star === 5 ? '80%' : star === 4 ? '15%' : '5%',
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {mockReviews.map((r, i) => (
              <div key={i} style={{
                padding: '12px 0',
                borderBottom: i < mockReviews.length - 1 ? '1px solid #f3f4f6' : 'none',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{
                      width: 28, height: 28, borderRadius: '50%',
                      background: `hsl(${i * 120}, 60%, 85%)`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.7rem', fontWeight: 600,
                    }}>{r.user[0]}</div>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{r.user}</span>
                  </div>
                  <span style={{ fontSize: '0.7rem', color: '#9ca3af' }}>{r.time}</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#fbbf24', marginBottom: 4 }}>
                  {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}
                </div>
                <div style={{ fontSize: '0.82rem', color: '#4b5563', lineHeight: 1.6 }}>{r.text}</div>
              </div>
            ))}
          </div>
        )}

        {/* ====== 底部操作栏 ====== */}
        <div style={{
          display: 'flex', gap: 8, marginTop: 16, padding: '12px 0 8px',
          borderTop: '1px solid #f0f0f0', position: 'sticky', bottom: 0,
          background: '#fff',
        }}>
          <button onClick={handleFav} style={{
            background: isFav ? '#fff0f3' : '#f3f4f6',
            border: 'none', borderRadius: 40, width: 52, height: 44,
            fontSize: '1.2rem', cursor: 'pointer', transition: 'all 0.2s',
            color: isFav ? '#ff4d6d' : '#9ca3af',
          }}>{isFav ? '❤️' : '🤍'}</button>
          <button onClick={() => showToast('📤 已分享给好友')} style={{
            background: '#f3f4f6', border: 'none', borderRadius: 40,
            width: 52, height: 44, fontSize: '1.2rem', cursor: 'pointer',
          }}>📤</button>
          <button onClick={handleBuy} style={{
            flex: 1, background: product.stock > 0
              ? 'linear-gradient(135deg, #ff7b2c, #ff4d6d)' : '#d1d5db',
            color: '#fff', border: 'none', borderRadius: 40, height: 44,
            fontWeight: 700, fontSize: '1rem', cursor: product.stock > 0 ? 'pointer' : 'not-allowed',
          }}>
            {product.stock > 0 ? `⚡ 立即抢购 · ¥${product.price}` : '已售罄'}
          </button>
        </div>

      </div>
    </>
  );
}
