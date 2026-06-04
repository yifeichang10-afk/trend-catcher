import { useState, useEffect, useRef, useCallback } from 'react';
import { productAPI } from '../api';

const COLORS = ['#ff6b35', '#ff4d6d', '#667eea', '#34d399', '#fbbf24', '#60a5fa'];
const CAT_LABELS = { food: '餐饮', ticket: '门票', hotel: '酒店' };
const CAT_ICONS = { food: '🍽️', ticket: '🎡', hotel: '🏨' };

function useDpr(canvasRef, w, h) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
  }, [canvasRef, w, h]);
}

// ========== 饼图：品类销量分布 ==========
function PieChart({ data }) {
  const ref = useRef(null);
  const W = 260, H = 180;
  useDpr(ref, W, H);

  useEffect(() => {
    if (!ref.current || !data || data.length === 0) return;
    const ctx = ref.current.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    const total = data.reduce((s, d) => s + (d.total_sold || 0), 0) || 1;
    const cx = 90, cy = 90, r = 65;
    let startAngle = -Math.PI / 2;

    data.forEach((d, i) => {
      const sliceAngle = (d.total_sold / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fill();

      // 标签线
      const midAngle = startAngle + sliceAngle / 2;
      const lx = cx + Math.cos(midAngle) * (r + 12);
      const ly = cy + Math.sin(midAngle) * (r + 12);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(midAngle) * r, cy + Math.sin(midAngle) * r);
      ctx.lineTo(lx, ly);
      ctx.strokeStyle = COLORS[i % COLORS.length];
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const pct = Math.round(d.total_sold / total * 100);
      ctx.fillStyle = '#374151';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`${pct}%`, lx + (Math.cos(midAngle) > 0 ? 4 : -28), ly + 4);

      startAngle += sliceAngle;
    });

    // 中心挖空
    ctx.beginPath();
    ctx.arc(cx, cy, 35, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(total, cx, cy + 2);
    ctx.fillStyle = '#9ca3af';
    ctx.font = '10px sans-serif';
    ctx.fillText('总销量', cx, cy + 16);
    ctx.textAlign = 'start';

    // 图例
    data.forEach((d, i) => {
      const lx = 185, ly = 40 + i * 44;
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.beginPath();
      ctx.roundRect(lx, ly, 10, 10, 3);
      ctx.fill();
      ctx.fillStyle = '#374151';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(CAT_LABELS[d.category] || d.category, lx + 16, ly + 10);
      ctx.fillStyle = '#9ca3af';
      ctx.font = '10px sans-serif';
      ctx.fillText(`${d.total_sold}单 / ${d.total_views}浏览`, lx + 16, ly + 24);
    });
  }, [data]);

  return <canvas ref={ref} style={{ display: 'block', margin: '0 auto' }} />;
}

// ========== 柱状图：评分分布 ==========
function BarChart({ data }) {
  const ref = useRef(null);
  const W = 280, H = 150;
  useDpr(ref, W, H);

  useEffect(() => {
    if (!ref.current || !data || data.length === 0) return;
    const ctx = ref.current.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    const maxVal = Math.max(...data.map(d => d.count), 1);
    const barW = 36, gap = 14, startX = 30;
    const bottomY = H - 28;

    data.forEach((d, i) => {
      const x = startX + i * (barW + gap);
      const barH = (d.count / maxVal) * (bottomY - 20);

      // 渐变柱子
      const grad = ctx.createLinearGradient(x, bottomY - barH, x, bottomY);
      grad.addColorStop(0, COLORS[i % COLORS.length]);
      grad.addColorStop(1, COLORS[i % COLORS.length] + '66');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, bottomY - barH, barW, barH, [6, 6, 0, 0]);
      ctx.fill();

      // 数值
      ctx.fillStyle = '#374151';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.count, x + barW / 2, bottomY - barH - 6);

      // X轴标签
      ctx.fillStyle = '#9ca3af';
      ctx.font = '9px sans-serif';
      ctx.fillText(d.range, x + barW / 2, bottomY + 14);
    });
    ctx.textAlign = 'start';
  }, [data]);

  return <canvas ref={ref} style={{ display: 'block', margin: '0 auto' }} />;
}

// ========== 折线图：价格趋势 ==========
function LineChart({ data }) {
  const ref = useRef(null);
  const W = 280, H = 140;
  useDpr(ref, W, H);

  useEffect(() => {
    if (!ref.current || !data || data.length === 0) return;
    const ctx = ref.current.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    const prices = data.map(d => d.avg_price);
    const maxP = Math.max(...prices);
    const minP = Math.min(...prices);
    const range = maxP - minP || 1;

    const padL = 36, padR = 10, padT = 16, padB = 28;
    const cw = W - padL - padR, ch = H - padT - padB;
    const step = cw / Math.max(prices.length - 1, 1);

    // 网格
    ctx.strokeStyle = '#f3f4f6';
    ctx.lineWidth = 0.5;
    for (let i = 0; i < 4; i++) {
      const y = padT + i * (ch / 3);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    }

    // 渐变填充
    const gradient = ctx.createLinearGradient(0, padT, 0, H - padB);
    gradient.addColorStop(0, 'rgba(255,107,53,0.12)');
    gradient.addColorStop(1, 'rgba(255,107,53,0)');
    ctx.beginPath();
    ctx.moveTo(padL, H - padB);
    prices.forEach((p, i) => {
      const x = padL + i * step;
      const y = padT + ch - ((p - minP) / range) * ch;
      ctx.lineTo(x, y);
    });
    ctx.lineTo(padL + (prices.length - 1) * step, H - padB);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // 曲线
    ctx.beginPath();
    prices.forEach((p, i) => {
      const x = padL + i * step;
      const y = padT + ch - ((p - minP) / range) * ch;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#ff6b35';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 数据点
    prices.forEach((p, i) => {
      const x = padL + i * step;
      const y = padT + ch - ((p - minP) / range) * ch;
      ctx.beginPath();
      ctx.arc(x, y, i === prices.length - 1 ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = i === prices.length - 1 ? '#dc2626' : '#ff6b35';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // X轴标签
    ctx.fillStyle = '#9ca3af';
    ctx.font = '9px sans-serif';
    ctx.textAlign = 'center';
    data.forEach((d, i) => {
      if (i === 0 || i === data.length - 1 || i === Math.floor(data.length / 2)) {
        const label = d.date ? d.date.slice(5) : '';
        ctx.fillText(label, padL + i * step, H - 6);
      }
    });

    // Y轴标签
    ctx.textAlign = 'right';
    ctx.fillText(`¥${maxP}`, padL - 4, padT + 4);
    ctx.fillText(`¥${minP}`, padL - 4, H - padB + 4);
    ctx.textAlign = 'start';
  }, [data]);

  return <canvas ref={ref} style={{ display: 'block', margin: '0 auto' }} />;
}

// ========== 主组件 ==========
export default function Dashboard({ open, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    productAPI.dashboard()
      .then(res => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  const o = data?.overall || {};
  const gmv = o.total_gmv ? (o.total_gmv >= 10000 ? `${(o.total_gmv / 10000).toFixed(1)}万` : o.total_gmv.toFixed(0)) : '0';

  return (
    <>
      <div className="overlay show" onClick={onClose} />
      <div style={{
        position: 'fixed', top: 0, right: 0, width: '100%', maxWidth: 420, height: '100%',
        background: '#f5f5f7', zIndex: 1001, overflowY: 'auto',
        animation: 'slideLeft 0.3s ease',
      }}>
        <style>{`@keyframes slideLeft { from { transform: translateX(100%); } to { transform: translateX(0); } }`}</style>

        {/* 头部 */}
        <div style={{
          background: 'linear-gradient(135deg, #1f2937, #374151)',
          padding: '20px 20px 24px', color: '#fff',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div style={{ fontWeight: 800, fontSize: '1.2rem' }}>📊 数据洞察</div>
            <button onClick={onClose} style={{
              background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: '50%',
              width: 32, height: 32, color: '#fff', fontSize: 16, cursor: 'pointer',
            }}>✕</button>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 20, color: '#9ca3af' }}>加载中...</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 8 }}>
              {[
                { label: '商品数', value: o.total_products || 0, icon: '📦' },
                { label: '总销量', value: o.total_sold || 0, icon: '🛒' },
                { label: '总浏览', value: o.total_views || 0, icon: '👀' },
                { label: 'GMV', value: `¥${gmv}`, icon: '💰' },
              ].map((s, i) => (
                <div key={i} style={{
                  background: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: '12px 8px',
                  textAlign: 'center',
                }}>
                  <div style={{ fontSize: '1.2rem', marginBottom: 4 }}>{s.icon}</div>
                  <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{s.value}</div>
                  <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.6)', marginTop: 2 }}>{s.label}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {!loading && data && (
          <div style={{ padding: '16px 16px 32px' }}>

            {/* 更多统计卡片 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 20 }}>
              <div style={{ background: '#fff', borderRadius: 16, padding: '14px 16px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginBottom: 4 }}>平均潜力分</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#ff6b35' }}>{Math.round(o.avg_score || 0)}<span style={{ fontSize: '0.8rem', color: '#9ca3af' }}>/100</span></div>
              </div>
              <div style={{ background: '#fff', borderRadius: 16, padding: '14px 16px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginBottom: 4 }}>秒杀商品</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#dc2626' }}>{data.seckillStats?.count || 0}<span style={{ fontSize: '0.8rem', color: '#9ca3af' }}>件</span></div>
              </div>
              <div style={{ background: '#fff', borderRadius: 16, padding: '14px 16px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginBottom: 4 }}>注册用户</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#667eea' }}>{data.userCount}</div>
              </div>
              <div style={{ background: '#fff', borderRadius: 16, padding: '14px 16px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <div style={{ fontSize: '0.75rem', color: '#9ca3af', marginBottom: 4 }}>累计省钱</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#34d399' }}>¥{data.orderStats?.total_saved || 0}</div>
              </div>
            </div>

            {/* 品类销量分布 */}
            <div style={{ background: '#fff', borderRadius: 20, padding: '18px 16px', marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 12 }}>🍕 品类销量分布</div>
              <PieChart data={data.categoryDist} />
            </div>

            {/* 评分分布 */}
            <div style={{ background: '#fff', borderRadius: 20, padding: '18px 16px', marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 12 }}>📊 潜力分分布</div>
              <BarChart data={data.scoreDist} />
            </div>

            {/* 价格趋势 */}
            <div style={{ background: '#fff', borderRadius: 20, padding: '18px 16px', marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 12 }}>📈 平台均价趋势（近7天）</div>
              <LineChart data={data.priceTrend} />
            </div>

            {/* Top5 排行 */}
            <div style={{ background: '#fff', borderRadius: 20, padding: '18px 16px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 12 }}>🏆 潜力分 Top5</div>
              {(data.top5 || []).map((p, i) => (
                <div key={p.id} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '10px 0',
                  borderBottom: i < (data.top5.length - 1) ? '1px solid #f3f4f6' : 'none',
                }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: 8,
                    background: i === 0 ? 'linear-gradient(135deg, #fbbf24, #f59e0b)' :
                      i === 1 ? 'linear-gradient(135deg, #d1d5db, #9ca3af)' :
                      i === 2 ? 'linear-gradient(135deg, #f59e0b, #b45309)' : '#f3f4f6',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 800, fontSize: '0.82rem', color: i < 3 ? '#fff' : '#6b7280',
                    flexShrink: 0,
                  }}>{i + 1}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {CAT_ICONS[p.category] || ''} {p.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#9ca3af' }}>
                      {p.sold}单 · {p.views}浏览 · ¥{p.price}
                    </div>
                  </div>
                  <div style={{
                    background: p.score >= 80 ? '#ecfdf5' : p.score >= 50 ? '#fff7ed' : '#fef2f2',
                    color: p.score >= 80 ? '#059669' : p.score >= 50 ? '#d97706' : '#dc2626',
                    fontWeight: 800, fontSize: '0.85rem',
                    padding: '4px 10px', borderRadius: 8,
                  }}>{p.score}分</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
