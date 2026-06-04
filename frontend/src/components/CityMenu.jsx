import { useToast } from '../hooks/useStore';

const cities = ['上海', '北京', '广州', '深圳', '杭州', '成都', '南京', '武汉'];

export default function CityMenu({ open, onClose, currentCity, onSelect }) {
  const { showToast } = useToast();

  const handleSelect = (city) => {
    onSelect(city);
    showToast(`📍 已切换到 ${city}`);
    onClose();
  };

  return (
    <>
      <div className={`overlay ${open ? 'show' : ''}`} onClick={onClose} />
      <div className={`city-menu ${open ? 'open' : ''}`}>
        <div style={{ textAlign: 'center', fontWeight: 700, marginBottom: 12, fontSize: '1rem' }}>
          🏙️ 切换城市
        </div>
        {cities.map((city) => (
          <div
            key={city}
            className="city-item"
            onClick={() => handleSelect(city)}
            style={{
              fontWeight: city === currentCity ? 700 : 400,
              color: city === currentCity ? '#ff7b2c' : '#1f2937'
            }}
          >
            {city} {city === currentCity && '✓'}
          </div>
        ))}
        <div className="city-item" onClick={onClose} style={{ color: '#9ca3af' }}>
          取消
        </div>
      </div>
    </>
  );
}
