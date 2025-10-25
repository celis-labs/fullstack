import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { pollsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Poll } from '../types';
import './PollsList.css';
const PollsList: React.FC = () => {
  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('active');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    fetchPolls();
  }, [filter]);
  const fetchPolls = async () => {
    try {
      setLoading(true);
      const status = filter === 'all' ? undefined : filter;
      const data = await pollsAPI.getAll(status);
      setPolls(data.polls);
      setError('');
    } catch (err: any) {
      setError('Ошибка загрузки опросов');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };
  const handleDelete = async (id: string) => {
    if (!window.confirm('Удалить этот опрос?')) return;
    try {
      await pollsAPI.delete(id);
      fetchPolls();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Ошибка удаления опроса');
    }
  };
  const handleLogout = () => {
    logout();
    navigate('/login');
  };
  const handleShare = (poll: Poll) => {
    const link = `${window.location.origin}/poll/${poll.share_token}`;
    navigator.clipboard.writeText(link);
    setCopiedId(poll.id);
    setTimeout(() => setCopiedId(null), 2000);
  };
  return (
    <div className="polls-list-container">
      <header className="polls-list-header">
        <h1 className="polls-list-header-title">📊 Система опросов</h1>
        <div className="polls-list-header-right">
          <span className="polls-list-username">👤 {user?.username}</span>
          <button onClick={handleLogout} className="polls-list-logout-button">Выйти</button>
        </div>
      </header>
      <div className="polls-list-content">
        <div className="polls-list-toolbar">
          <div className="polls-list-filters">
            <button 
              onClick={() => setFilter('all')}
              className={`polls-list-filter-button ${filter === 'all' ? 'active' : ''}`}
            >
              Все
            </button>
            <button 
              onClick={() => setFilter('active')}
              className={`polls-list-filter-button ${filter === 'active' ? 'active' : ''}`}
            >
              Активные
            </button>
            <button 
              onClick={() => setFilter('inactive')}
              className={`polls-list-filter-button ${filter === 'inactive' ? 'active' : ''}`}
            >
              Завершенные
            </button>
          </div>
          <Link to="/polls/create" className="polls-list-create-button">
            ➕ Создать опрос
          </Link>
        </div>
        {loading && <div className="polls-list-loading">Загрузка...</div>}
        {error && <div className="polls-list-error">{error}</div>}
        {!loading && polls.length === 0 && (
          <div className="polls-list-empty">
            <p>Опросы не найдены</p>
            <Link to="/polls/create" className="polls-list-create-first-button">
              Создать первый опрос
            </Link>
          </div>
        )}
        <div className="polls-list-grid">
          {polls.map((poll) => (
            <div key={poll.id} className="polls-list-card" onClick={() => navigate(`/polls/${poll.id}`)}>
              <div className="polls-list-card-header">
                <h3 className="polls-list-card-title">{poll.title}</h3>
                {poll.isActive ? (
                  <span className="polls-list-badge-active">Активен</span>
                ) : (
                  <span className="polls-list-badge-inactive">Завершен</span>
                )}
              </div>
              {poll.description && (
                <p className="polls-list-card-description">{poll.description}</p>
              )}
              <div className="polls-list-card-info">
                <span>👥 0 голосов</span>
                <span>📋 {poll.questions?.length || 0} вопросов</span>
                {poll.isAnonymous && <span>🔒 Анонимный</span>}
              </div>
              <div className="polls-list-card-footer">
                {poll.creator && <small className="polls-list-card-author">
                  Автор: {poll.creator.username}
                </small>}
                <small className="polls-list-card-date">
                  {new Date(poll.created_at).toLocaleDateString('ru-RU')}
                </small>
              </div>
              <div className="polls-list-card-actions" onClick={(e) => e.stopPropagation()}>
                <button 
                  onClick={() => handleShare(poll)}
                  className={`polls-list-share-button ${copiedId === poll.id ? 'copied' : ''}`}
                  title="Скопировать публичную ссылку"
                >
                  {copiedId === poll.id ? '✓ Скопировано' : '🔗 Поделиться'}
                </button>
                {(parseInt(user?.id || '0') === poll.created_by || user?.role === 'admin') && (
                  <button 
                    onClick={() => handleDelete(poll.id.toString())}
                    className="polls-list-delete-button"
                  >
                    🗑️ Удалить
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
export default PollsList;
