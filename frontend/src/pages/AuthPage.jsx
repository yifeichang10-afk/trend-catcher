import { useState } from 'react';
import { authAPI } from '../api';
import { useAuth, useToast } from '../hooks/useStore';

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { showToast } = useToast();

  const handleSubmit = async () => {
    if (!username || !password) {
      setError('请输入用户名和密码');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = isLogin
        ? await authAPI.login(username, password)
        : await authAPI.register(username, password);
      login(res.data.user, res.data.token);
      showToast(isLogin ? '🎉 登录成功！' : '🎉 注册成功！');
    } catch (err) {
      setError(err.response?.data?.error || '操作失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h2>先知🔥 {isLogin ? '登录' : '注册'}</h2>
        {error && <div className="auth-error">{error}</div>}
        <input
          type="text"
          placeholder="用户名"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
        />
        <input
          type="password"
          placeholder="密码"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
        />
        <button className="auth-btn" onClick={handleSubmit} disabled={loading}>
          {loading ? '处理中...' : isLogin ? '登录' : '注册'}
        </button>
        <div className="switch-link">
          {isLogin ? '没有账号？' : '已有账号？'}
          <span onClick={() => { setIsLogin(!isLogin); setError(''); }}>
            {isLogin ? '立即注册' : '去登录'}
          </span>
        </div>
        {isLogin && (
          <div style={{ marginTop: 12, textAlign: 'center', fontSize: '0.75rem', color: '#9ca3af' }}>
            演示账号: demo / 123456
          </div>
        )}
      </div>
    </div>
  );
}
