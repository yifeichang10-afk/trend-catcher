import { useState, useEffect } from 'react';

const banners = [
  { bg: '#ff7b2c', text: '🔥 限时秒杀 整点开抢' },
  { bg: '#ff4d6d', text: '🎁 新人专享 首单立减20' },
  { bg: '#4a90e2', text: '🏨 度假酒店 5折起' },
];

export default function Banner() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % banners.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="banner">
      <div
        className="banner-slide"
        style={{ background: banners[index].bg }}
      >
        {banners[index].text}
      </div>
      <div className="banner-dots">
        {banners.map((_, i) => (
          <div
            key={i}
            className={`dot ${i === index ? 'active' : ''}`}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
    </div>
  );
}
