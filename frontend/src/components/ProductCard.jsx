import { useState, useEffect } from 'react';
import { useAuth, useToast } from '../hooks/useStore';
import { favoriteAPI, orderAPI, messageAPI } from '../api';

function useCountdown(targetTime, serverTimeOffset) {
  const [timeLeft, setTimeLeft] = useState(null);

  useEffect(() => {
    if (!targetTime) { setTimeLeft(null); return; }

    const calc = () => {
      const serverNow = Date.now() + (serverTimeOffset || 0);
      const diff = new Date(targetTime).getTime() - serverNow;
      return diff > 0 ? diff : 0;
    };

    setTimeLeft(calc());
    const timer = setInterval(() => {
      const left = calc();
      setTimeLeft(left);
      if (left <= 0) clearInterval(timer);
    }, 1000);

    return () => clearInterval(timer);
  }, [targetTime, serverTimeOffset]);

  if (timeLeft === null) return null;

  const h = Math.floor(timeLeft / 3600000);
  const m = Math.floor((timeLeft % 3600000) / 60000);
  const s = Math.floor((timeLeft % 60000) / 1000);
  return { h, m, s, total: timeLeft, display: `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` };
}

export default function ProductCard({ product, onUpdate, onDetail, isSeckill, serverTimeOffset }) {
  const { isLoggedIn } = useAuth();
  const { showToast } = useToast();
  const progress = ((product.sold / (product.sold + product.stock)) * 100).toFixed(0);

  // 上线时长
  const getTimeSince = (launchTime) => {
    if (!launchTime) return null;
    const hours = Math.max(0, (Date.now() - new Date(launchTime).getTime()) / 3600000);
    if (hours < 1) return `${Math.round(hours * 60)}分钟前上新`;
    if (hours < 24) return `${Math.round(hours)}小时前上新`;
    if (hours < 72) return `${Math.round(hours / 24)}天前上新`;
    return null;
  };
  const timeSince = getTimeSince(product.launch_time);

  // 折扣百分比
  const discount = product.original_price > 0
    ? Math.round((1 - product.price / product.original_price) * 100) : 0;

  // 秒杀倒计时
  const serverNow = Date.now() + (serverTimeOffset || 0);
  const seckillStarted = product.seckill_start && serverNow >= new Date(product.seckill_start).getTime();
  const countdownTarget = isSeckill
    ? (seckillStarted ? product.seckill_end : product.seckill_start)
    : null;
  const countdown = useCountdown(countdownTarget, serverTimeOffset);

  const handleFavorite = async (e) => {
    e.stopPropagation();
    if (!isLoggedIn) { showToast('请先登录'); return; }
    try {
      await favoriteAPI.toggle(product.id);
      showToast(product.is_favorited ? '取消收藏' : '❤️ 收藏成功');
      onUpdate?.();
    } catch { showToast('操作失败'); }
  };

  const handleReminder = async (e) => {
    e.stopPropagation();
    if (!isLoggedIn) { showToast('请先登录'); return; }
    try {
      await favoriteAPI.toggleReminder(product.id);
      showToast(product.is_reminded ? '取消预约' : `⏰ 已预约 ${product.name}`);
      onUpdate?.();
    } catch { showToast('操作失败'); }
  };

  const handleBuy = async (e) => {
    e.stopPropagation();
    if (!isLoggedIn) { showToast('请先登录'); return; }
    if (isSeckill && !seckillStarted) { showToast('⏳ 秒杀还未开始，请耐心等待'); return; }
    if (isSeckill && countdown && countdown.total <= 0 && seckillStarted) { showToast('秒杀已结束'); return; }
    if (product.stock <= 0) { showToast('已抢光'); return; }
    try {
      const res = await orderAPI.create(product.id);
      showToast(`🎉 ${res.data.message}`);
      onUpdate?.();
    } catch (err) {
      showToast(err.response?.data?.error || '抢购失败');
    }
  };

  const handleShare = (e) => {
    e.stopPropagation();
    showToast(`📤 已分享 ${product.name} 给好友`);
  };

  const handleCardClick = async () => {
    if (isLoggedIn) {
      try { await messageAPI.recordBrowse(product.id); } catch {}
    }
    onDetail?.(product);
  };

  // 秒杀状态判断
  const seckillEnded = seckillStarted && countdown && countdown.total <= 0;
  const canBuy = isSeckill ? (seckillStarted && !seckillEnded && product.stock > 0) : product.stock > 0;

  return (
    <div className="card" onClick={handleCardClick}>
      {/* 秒杀倒计时横幅 */}
      {isSeckill && countdown && (
        <div style={{
          background: seckillStarted
            ? 'linear-gradient(90deg, #dc2626, #ef4444)'
            : 'linear-gradient(90deg, #f59e0b, #f97316)',
          color: '#fff',
          padding: '10px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '0.85rem',
          fontWeight: 600,
        }}>
          <span>
            {seckillEnded ? '⏰ 秒杀已结束' : seckillStarted ? '🔥 秒杀进行中' : `⏳ ${product.seckill_session || '即将开始'}`}
          </span>
          {!seckillEnded && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <span style={{ fontSize: '0.72rem', marginRight: 4 }}>
                {seckillStarted ? '距结束' : '距开始'}
              </span>
              {countdown.display.split(':').map((unit, i) => (
                <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <span style={{
                    background: 'rgba(0,0,0,0.3)',
                    borderRadius: 4,
                    padding: '2px 6px',
                    fontFamily: 'monospace',
                    fontSize: '0.95rem',
                    fontWeight: 800,
                    minWidth: 28,
                    textAlign: 'center',
                  }}>{unit}</span>
                  {i < 2 && <span style={{ fontWeight: 800 }}>:</span>}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="card-content">
        <div className="title-row">
          <div className="product-title">
            {product.name}
            <span className="badge" style={{ marginLeft: 8 }}>{product.type}</span>
            {product.early_bird_index >= 80 && (
              <span className="badge" style={{ marginLeft: 6, background: 'linear-gradient(135deg, #34d399, #10b981)', color: '#fff' }}>🐣 早鸟发现</span>
            )}
          </div>
          <div className="badge">🔥 {product.score}分</div>
        </div>

        <div className="reason-tags">
          <span className="reason-tag">✨ {product.reason}</span>
          {timeSince && (
            <span className="reason-tag" style={{ background: '#ecfdf5', color: '#059669' }}>🕐 {timeSince}</span>
          )}
          {product.stock < 20 && product.stock > 0 && (
            <span className="reason-tag" style={{ background: '#fef2f2', color: '#dc2626' }}>🔥 即将售罄</span>
          )}
        </div>

        <div className="price-area">
          <span className="current-price">¥{product.price}</span>
          <span className="old-price">¥{product.original_price}</span>
          {discount > 0 && (
            <span style={{
              background: 'linear-gradient(135deg, #dc2626, #ef4444)',
              color: '#fff', fontSize: '0.68rem', fontWeight: 700,
              padding: '2px 8px', borderRadius: 6, marginLeft: 8,
              verticalAlign: 'middle',
            }}>省{discount}%</span>
          )}
          {product.coupon && (
            <span className="coupon-tag" onClick={(e) => { e.stopPropagation(); showToast('🎫 优惠券已领取'); }}>
              🎫 {product.coupon}
            </span>
          )}
        </div>

        <div className="progress-section">
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="stats-row">
            <span>已售 {product.sold}</span>
            <span>剩余 {product.stock}</span>
            <span>{progress}%售罄</span>
          </div>
        </div>

        <div className="social-proof">
          👀 {product.views}浏览 · 🛒 {product.sold}已购
        </div>

        <div className="action-buttons">
          <button className="btn-outline share-btn" onClick={handleShare}>📤</button>
          <button
            className="btn-outline"
            style={{ color: product.is_reminded ? '#ff7b2c' : '#999' }}
            onClick={handleReminder}
          >⏰</button>
          <button
            className="btn-outline"
            style={{ color: product.is_favorited ? '#ff4d6d' : '#999' }}
            onClick={handleFavorite}
          >❤️</button>
          {isSeckill ? (
            <button
              className="btn-primary"
              onClick={handleBuy}
              style={{
                background: canBuy
                  ? 'linear-gradient(90deg, #dc2626, #ef4444)'
                  : '#d1d5db',
                cursor: canBuy ? 'pointer' : 'not-allowed',
              }}
            >
              {seckillEnded ? '已结束' : seckillStarted ? '⚡ 立即秒杀' : '⏳ 等待开始'}
            </button>
          ) : (
            <button className="btn-primary" onClick={handleBuy}>⚡ 抢购</button>
          )}
        </div>
      </div>
    </div>
  );
}
