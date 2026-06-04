import { useState, useEffect } from 'react';
import { productAPI } from '../api';

export default function RankBar() {
  const [trending, setTrending] = useState([]);

  useEffect(() => {
    loadTrending();
    const timer = setInterval(loadTrending, 30000); // 30s刷新
    return () => clearInterval(timer);
  }, []);

  const loadTrending = async () => {
    try {
      const res = await productAPI.trending();
      setTrending(res.data);
    } catch {}
  };

  if (trending.length === 0) return null;

  return (
    <div className="rank-bar">
      <div className="rank-title">📈 实时飙升榜</div>
      <div className="rank-items">
        {trending.map((p) => (
          <div key={p.id} className="rank-item">
            🔥 {p.name.split('·')[0]}
          </div>
        ))}
      </div>
    </div>
  );
}
