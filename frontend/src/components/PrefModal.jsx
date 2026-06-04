import { useState, useEffect } from 'react';
import { authAPI } from '../api';
import { useToast } from '../hooks/useStore';

export default function PrefModal({ open, onClose, initialPrefs, onSave }) {
  const [prefs, setPrefs] = useState({ food: true, ticket: true, hotel: true });
  const { showToast } = useToast();

  useEffect(() => {
    if (initialPrefs) setPrefs({ ...initialPrefs });
  }, [initialPrefs, open]);

  const handleSave = async () => {
    try {
      await authAPI.updatePrefs(prefs);
      showToast('✅ 偏好已保存');
      onSave?.(prefs);
      onClose();
    } catch {
      showToast('保存失败');
    }
  };

  return (
    <div className={`modal ${open ? 'show' : ''}`} onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: 16 }}>⚙️ 偏好设置</div>

        <div className="pref-option">
          <span>🍜 餐饮</span>
          <input
            type="checkbox"
            checked={prefs.food}
            onChange={(e) => setPrefs({ ...prefs, food: e.target.checked })}
          />
        </div>
        <div className="pref-option">
          <span>🎫 门票</span>
          <input
            type="checkbox"
            checked={prefs.ticket}
            onChange={(e) => setPrefs({ ...prefs, ticket: e.target.checked })}
          />
        </div>
        <div className="pref-option">
          <span>🏨 酒店</span>
          <input
            type="checkbox"
            checked={prefs.hotel}
            onChange={(e) => setPrefs({ ...prefs, hotel: e.target.checked })}
          />
        </div>

        <button
          onClick={handleSave}
          style={{
            marginTop: 16, width: '100%', padding: 10, border: 'none', borderRadius: 40,
            background: '#ff7b2c', color: 'white', fontWeight: 600, cursor: 'pointer',
          }}
        >
          保存
        </button>
      </div>
    </div>
  );
}
