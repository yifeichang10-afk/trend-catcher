import { useState, useEffect } from 'react';
import { favoriteAPI, orderAPI } from '../api';
import { useAuth, useToast } from '../hooks/useStore';

export default function PersonCenter({ open, onClose }) {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const [favorites, setFavorites] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({ totalSaved: 0, purchaseCount: 0, hitRate: 0 });

  useEffect(() => {
    if (open) loadData();
  }, [open]);

  const loadData = async () => {
    try {
      const [favRes, remRes, ordRes, statRes] = await Promise.all([
        favoriteAPI.list(),
        favoriteAPI.reminders(),
        orderAPI.list(),
        orderAPI.stats(),
      ]);
      setFavorites(favRes.data);
      setReminders(remRes.data);
      setOrders(ordRes.data);
      setStats(statRes.data);
    } catch {}
  };

  const handleLogout = () => {
    logout();
    showToast('已退出登录');
    onClose();
  };

  return (
    <>
      <div className={`overlay ${open ? 'show' : ''}`} onClick={onClose} />
      <div className={`person-center ${open ? 'open' : ''}`}>
        <button className="close-btn" onClick={onClose}>✕</button>

        <div style={{ marginBottom: 20, paddingTop: 8 }}>
          <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>👤 {user?.username || '用户'}</div>
        </div>

        <h3>❤️ 我的收藏</h3>
        <div style={{ marginBottom: 12 }}>
          {favorites.length === 0 ? (
            <div style={{ color: '#9ca3af', fontSize: '0.85rem' }}>暂无</div>
          ) : (
            favorites.map((p) => (
              <div key={p.id} style={{ padding: '6px 0', fontSize: '0.85rem', borderBottom: '1px solid #f5f5f5' }}>
                {p.name} <span style={{ color: '#e34d1c', fontWeight: 600 }}>¥{p.price}</span>
              </div>
            ))
          )}
        </div>

        <h3>⏰ 我的预约</h3>
        <div style={{ marginBottom: 12 }}>
          {reminders.length === 0 ? (
            <div style={{ color: '#9ca3af', fontSize: '0.85rem' }}>暂无</div>
          ) : (
            reminders.map((p) => (
              <div key={p.id} style={{ padding: '6px 0', fontSize: '0.85rem', borderBottom: '1px solid #f5f5f5' }}>
                {p.name}
              </div>
            ))
          )}
        </div>

        <h3>🛒 我的订单</h3>
        <div style={{ marginBottom: 12 }}>
          {orders.length === 0 ? (
            <div style={{ color: '#9ca3af', fontSize: '0.85rem' }}>暂无</div>
          ) : (
            orders.slice(0, 10).map((o) => (
              <div key={o.id} style={{ padding: '6px 0', fontSize: '0.85rem', borderBottom: '1px solid #f5f5f5', display: 'flex', justifyContent: 'space-between' }}>
                <span>{o.product_name}</span>
                <span style={{ color: '#e34d1c' }}>¥{o.price}</span>
              </div>
            ))
          )}
        </div>

        <h3>📊 个人统计</h3>
        <div style={{ background: '#fafafa', borderRadius: 16, padding: 16, marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: '0.85rem' }}>💰 累计省钱</span>
            <span className="stat-number" style={{ fontSize: '1.1rem' }}>¥{stats.totalSaved}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: '0.85rem' }}>🎯 购买次数</span>
            <span className="stat-number" style={{ fontSize: '1.1rem' }}>{stats.purchaseCount}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.85rem' }}>📊 爆款命中率</span>
            <span className="stat-number" style={{ fontSize: '1.1rem' }}>{stats.hitRate}%</span>
          </div>
        </div>

        <button
          onClick={handleLogout}
          style={{
            width: '100%', padding: 12, border: '1px solid #e5e7eb', borderRadius: 40,
            background: 'white', cursor: 'pointer', fontWeight: 600, color: '#6b7280',
            fontSize: '0.9rem', transition: 'all 0.2s'
          }}
        >
          退出登录
        </button>
      </div>
    </>
  );
}
