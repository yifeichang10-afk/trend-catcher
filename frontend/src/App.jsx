import { useState, useEffect, useCallback } from 'react';
import { AuthProvider, ToastProvider, useAuth, useToast } from './hooks/useStore';
import { productAPI, seckillAPI } from './api';

import AuthPage from './pages/AuthPage';
import Banner from './components/Banner';
import SearchSection from './components/SearchSection';
import RankBar from './components/RankBar';
import ProductCard from './components/ProductCard';
import DetailDrawer from './components/DetailDrawer';
import PersonCenter from './components/PersonCenter';
import MessageModal from './components/MessageModal';
import PrefModal from './components/PrefModal';
import CityMenu from './components/CityMenu';
import Dashboard from './components/Dashboard';
import SkeletonCards from './components/SkeletonCards';

function MainApp() {
  const { isLoggedIn, user } = useAuth();
  const { showToast } = useToast();

  // 核心状态
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentTab, setCurrentTab] = useState('normal'); // normal | seckill | recommend
  const [currentSort, setCurrentSort] = useState('score');
  const [keyword, setKeyword] = useState('');
  const [priceRange, setPriceRange] = useState({ min: 0, max: 3000 });
  const [city, setCity] = useState('上海');

  // 弹窗状态
  const [detailProduct, setDetailProduct] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [personOpen, setPersonOpen] = useState(false);
  const [messageOpen, setMessageOpen] = useState(false);
  const [prefOpen, setPrefOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);

  // 关于先知弹窗
  const [aboutOpen, setAboutOpen] = useState(false);

  // 数据大盘弹窗
  const [dashOpen, setDashOpen] = useState(false);

  // 服务器时间偏移（毫秒）
  const [serverTimeOffset, setServerTimeOffset] = useState(0);

  // 热门商品（推荐为空时的兜底）
  const [hotProducts, setHotProducts] = useState([]);

  // 用户偏好
  const [prefs, setPrefs] = useState({ food: true, ticket: true, hotel: true });

  // 如果未登录，显示登录页
  if (!isLoggedIn) return <AuthPage />;

  // 加载商品数据
  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      if (currentTab === 'normal') {
        const res = await productAPI.list({
          sort: currentSort,
          keyword: keyword || undefined,
          min_price: priceRange.min || undefined,
          max_price: priceRange.max || undefined,
        });
        setProducts(res.data.products || []);
      } else if (currentTab === 'seckill') {
        const res = await seckillAPI.list();
        setProducts(res.data.products || []);
        // 计算服务器时间与本地时间的偏移
        if (res.data.serverTime) {
          setServerTimeOffset(res.data.serverTime - Date.now());
        }
      } else if (currentTab === 'recommend') {
        try {
          const res = await productAPI.recommend();
          const items = res.data || [];
          setProducts(items);
          // 如果推荐为空，加载热门商品作为兜底
          if (items.length === 0) {
            const hotRes = await productAPI.list({ sort: 'score', limit: 4 });
            setHotProducts(hotRes.data.products || []);
          } else {
            setHotProducts([]);
          }
        } catch {
          setProducts([]);
          const hotRes = await productAPI.list({ sort: 'score', limit: 4 });
          setHotProducts(hotRes.data.products || []);
        }
      }
    } catch (err) {
      console.error('加载失败:', err);
    } finally {
      setLoading(false);
    }
  }, [currentTab, currentSort, keyword, priceRange]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // 加载用户偏好
  useEffect(() => {
    if (user?.prefs) setPrefs(user.prefs);
  }, [user]);

  const handleSearch = useCallback((kw) => {
    setKeyword(kw);
  }, []);

  const handleSortChange = useCallback((sort) => {
    setCurrentSort(sort);
  }, []);

  const handlePriceFilter = useCallback((min, max) => {
    setPriceRange({ min, max });
  }, []);

  const handleTabChange = (tab) => {
    setCurrentTab(tab);
  };

  const handleOpenDetail = (product) => {
    setDetailProduct(product);
    setDetailOpen(true);
  };

  const handlePrefSave = (newPrefs) => {
    setPrefs(newPrefs);
    loadProducts();
  };

  const tabs = [
    { key: 'normal', label: '🔥 热门商品' },
    { key: 'seckill', label: '⚡ 秒杀专场' },
    { key: 'recommend', label: '🎯 猜你喜欢' },
  ];

  return (
    <>
      {/* 顶部导航栏 */}
      <div className="app-bar">
        <div className="logo" onClick={() => setAboutOpen(true)} style={{ cursor: 'pointer' }}>先知🔥</div>
        <div className="nav-icons">
          <span onClick={() => setDashOpen(true)} title="数据洞察">📊</span>
          <span onClick={() => setPersonOpen(true)}>👤</span>
          <span onClick={() => setMessageOpen(true)}>💬</span>
        </div>
      </div>

      <div className="container">
        {/* 城市 & 偏好栏 */}
        <div className="info-bar">
          <div className="city-chip" onClick={() => setCityOpen(true)}>
            📍 {city} ▼
          </div>
          <div className="pref-chip" onClick={() => setPrefOpen(true)}>
            ⚙️ 兴趣偏好
          </div>
        </div>

        {/* Banner 轮播 */}
        <Banner />

        {/* 搜索 & 排序 & 价格筛选 */}
        <SearchSection
          onSearch={handleSearch}
          onSortChange={handleSortChange}
          onPriceFilter={handlePriceFilter}
          currentSort={currentSort}
        />

        {/* Tabs */}
        <div className="tabs">
          {tabs.map((tab) => (
            <div
              key={tab.key}
              className={`tab ${currentTab === tab.key ? 'active' : ''}`}
              onClick={() => handleTabChange(tab.key)}
            >
              {tab.label}
            </div>
          ))}
        </div>

        {/* 实时飙升榜 */}
        <RankBar />

        {/* 商品列表 */}
        {loading ? (
          <SkeletonCards count={3} />
        ) : products.length === 0 ? (
          <div>
            {/* 引导性空状态 */}
            <div style={{
              textAlign: 'center', padding: '32px 16px',
              background: '#fff', borderRadius: 24, marginBottom: 16,
            }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>
                {currentTab === 'recommend' ? '🎯' : '🔍'}
              </div>
              <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#1f2937', marginBottom: 8 }}>
                {currentTab === 'recommend' ? '还没有足够的数据为你推荐' : '暂无商品'}
              </div>
              <div style={{ fontSize: '0.85rem', color: '#9ca3af', lineHeight: 1.6 }}>
                {currentTab === 'recommend'
                  ? '先去逛逛，收藏几个感兴趣的商品吧'
                  : '试试调整筛选条件'}
              </div>
              {currentTab === 'recommend' && (
                <button
                  onClick={() => handleTabChange('normal')}
                  style={{
                    marginTop: 16, background: 'linear-gradient(135deg, #ff7b2c, #ff4d6d)',
                    color: '#fff', border: 'none', borderRadius: 40,
                    padding: '10px 28px', fontWeight: 600, fontSize: '0.9rem',
                    cursor: 'pointer',
                  }}
                >🔥 去逛逛热门商品</button>
              )}
            </div>

            {/* 推荐Tab下：展示热门商品兜底 */}
            {currentTab === 'recommend' && hotProducts.length > 0 && (
              <div>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  marginBottom: 12, padding: '0 4px',
                }}>
                  <span style={{ fontSize: '1.1rem' }}>🔥</span>
                  <span style={{ fontWeight: 700, fontSize: '1rem', color: '#1f2937' }}>看看大家最感兴趣的商品</span>
                </div>
                {hotProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    onUpdate={loadProducts}
                    onDetail={handleOpenDetail}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          products.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onUpdate={loadProducts}
              onDetail={handleOpenDetail}
              isSeckill={currentTab === 'seckill'}
              serverTimeOffset={serverTimeOffset}
            />
          ))
        )}
      </div>

      {/* 商品详情抽屉 */}
      <DetailDrawer
        product={detailProduct}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        onUpdate={loadProducts}
      />

      {/* 个人中心 */}
      <PersonCenter open={personOpen} onClose={() => setPersonOpen(false)} />

      {/* 消息中心 */}
      <MessageModal open={messageOpen} onClose={() => setMessageOpen(false)} />

      {/* 偏好设置 */}
      <PrefModal
        open={prefOpen}
        onClose={() => setPrefOpen(false)}
        initialPrefs={prefs}
        onSave={handlePrefSave}
      />

      {/* 城市切换 */}
      <CityMenu
        open={cityOpen}
        onClose={() => setCityOpen(false)}
        currentCity={city}
        onSelect={setCity}
      />

      {/* 数据洞察大盘 */}
      <Dashboard open={dashOpen} onClose={() => setDashOpen(false)} />

      {/* 关于先知 */}
      {aboutOpen && (
        <>
          <div className="overlay show" onClick={() => setAboutOpen(false)} />
          <div style={{
            position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            background: '#fff', borderRadius: 24, width: '90%', maxWidth: 400, maxHeight: '85vh',
            overflowY: 'auto', zIndex: 1001, padding: '0',
            boxShadow: '0 24px 80px rgba(0,0,0,0.25)',
          }}>
            {/* 头部渐变 */}
            <div style={{
              background: 'linear-gradient(135deg, #ff6b35, #ff4d6d)',
              padding: '32px 24px 24px', borderRadius: '24px 24px 0 0', textAlign: 'center', color: '#fff',
            }}>
              <div style={{ fontSize: 48, marginBottom: 8 }}>🔥</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, marginBottom: 4 }}>先知·爆款捕手</div>
              <div style={{ fontSize: '0.82rem', opacity: 0.85 }}>在信息差中抢占先机</div>
            </div>

            <div style={{ padding: '20px 24px 28px' }}>
              {/* 产品理念 */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 8, color: '#1f2937' }}>💡 产品理念</div>
                <div style={{ fontSize: '0.84rem', color: '#4b5563', lineHeight: 1.7 }}>
                  本地生活平台每天上架大量新商品，真正有价值的优惠往往被少数人率先发现。
                  先知通过<b>爆款潜力评分算法</b>实时分析每个商品的爆火概率，让你在别人还没发现之前就抢到好Deal。
                </div>
              </div>

              {/* 核心算法 */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 8, color: '#1f2937' }}>🧠 核心算法</div>
                <div style={{
                  background: '#fff7ed', borderRadius: 12, padding: '12px 14px',
                  fontSize: '0.78rem', fontFamily: 'monospace', color: '#e8590c', lineHeight: 1.8, marginBottom: 10,
                }}>
                  Score = 0.25×折扣 + 0.25×销速<br/>
                  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;+ 0.20×新鲜度 + 0.15×商户<br/>
                  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;+ 0.10×品类热度 + 0.05×稀缺度
                </div>
                {[
                  { icon: '💰', name: '折扣力度', desc: '折扣越大吸引力越强' },
                  { icon: '📈', name: '销量加速度', desc: '不看总量看增速，捕捉正在爆发的商品' },
                  { icon: '🆕', name: '新鲜度', desc: '指数衰减，24h内是黄金窗口' },
                  { icon: '🐣', name: '早鸟指数', desc: '新品×高增速÷低曝光 = 信息差' },
                ].map((d, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontSize: '1rem' }}>{d.icon}</span>
                    <span style={{ fontWeight: 600, fontSize: '0.82rem', color: '#374151', minWidth: 72 }}>{d.name}</span>
                    <span style={{ fontSize: '0.78rem', color: '#6b7280' }}>{d.desc}</span>
                  </div>
                ))}
              </div>

              {/* 技术架构 */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 8, color: '#1f2937' }}>🏗️ 技术架构</div>
                <div style={{
                  display: 'flex', gap: 6, flexWrap: 'wrap',
                }}>
                  {['React 18', 'Vite 5', 'Node.js', 'Express', 'SQLite', 'JWT', 'SSE推送'].map(t => (
                    <span key={t} style={{
                      padding: '4px 12px', borderRadius: 20, fontSize: '0.72rem', fontWeight: 500,
                      background: '#f3f4f6', color: '#4b5563',
                    }}>{t}</span>
                  ))}
                </div>
              </div>

              {/* 功能亮点 */}
              <div style={{ marginBottom: 24 }}>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 8, color: '#1f2937' }}>✨ 功能亮点</div>
                <div style={{ fontSize: '0.82rem', color: '#4b5563', lineHeight: 2 }}>
                  🔥 六维度动态潜力分（每5分钟刷新）<br/>
                  ⚡ 秒杀倒计时（服务端时间校准）<br/>
                  📈 真实7天价格走势图<br/>
                  🎯 个性化推荐 + 冷启动兜底<br/>
                  📡 SSE实时推送（库存变动广播）<br/>
                  🐣 早鸟指数（核心创新点）
                </div>
              </div>

              <button onClick={() => setAboutOpen(false)} style={{
                width: '100%', padding: '12px 0', border: 'none', borderRadius: 40,
                background: 'linear-gradient(135deg, #ff6b35, #ff4d6d)',
                color: '#fff', fontWeight: 700, fontSize: '0.95rem', cursor: 'pointer',
              }}>了解了，去发现爆款 →</button>
            </div>
          </div>
        </>
      )}

      {/* 移动端底部导航栏 */}
      <nav className="bottom-nav">
        {[
          { key: 'normal', icon: '🔥', label: '发现' },
          { key: 'seckill', icon: '⚡', label: '秒杀' },
          { key: 'recommend', icon: '🎯', label: '推荐' },
          { key: 'dashboard', icon: '📊', label: '洞察' },
          { key: 'person', icon: '👤', label: '我的' },
        ].map(nav => (
          <button
            key={nav.key}
            className={`bottom-nav-item ${currentTab === nav.key ? 'active' : ''}`}
            onClick={() => {
              if (nav.key === 'dashboard') { setDashOpen(true); }
              else if (nav.key === 'person') { setPersonOpen(true); }
              else { handleTabChange(nav.key); }
            }}
          >
            <span className="nav-icon">{nav.icon}</span>
            <span className="nav-label">{nav.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <MainApp />
      </ToastProvider>
    </AuthProvider>
  );
}
