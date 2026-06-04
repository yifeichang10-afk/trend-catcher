import { useState, useEffect } from 'react';
import { messageAPI } from '../api';

export default function MessageModal({ open, onClose }) {
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    if (open) loadMessages();
  }, [open]);

  const loadMessages = async () => {
    try {
      const res = await messageAPI.list();
      setMessages(res.data);
    } catch {}
  };

  return (
    <div className={`modal ${open ? 'show' : ''}`} onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <strong>📢 消息中心</strong>
          <span style={{ cursor: 'pointer', fontSize: 18, color: '#6b7280' }} onClick={onClose}>✕</span>
        </div>
        <div style={{ maxHeight: 300, overflowY: 'auto', textAlign: 'left' }}>
          {messages.length === 0 ? (
            <div style={{ color: '#9ca3af', textAlign: 'center', padding: 20 }}>暂无消息</div>
          ) : (
            messages.map((m) => (
              <div key={m.id} style={{ padding: '8px 0', borderBottom: '1px solid #f5f5f5', fontSize: '0.8rem' }}>
                <div style={{ color: '#9ca3af', fontSize: '0.7rem', marginBottom: 2 }}>
                  {new Date(m.created_at).toLocaleString('zh-CN')}
                </div>
                <div>{m.text}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
