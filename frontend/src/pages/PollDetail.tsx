import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { pollsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Poll, PollResult, VoteAnswer, PollVotesDetails } from '../types';
import './PollDetail.css';
const PollDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [poll, setPoll] = useState<Poll | null>(null);
  const [results, setResults] = useState<PollResult | null>(null);
  const [votesDetails, setVotesDetails] = useState<PollVotesDetails | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [votedAnswers, setVotedAnswers] = useState<string[]>([]);
  const [answers, setAnswers] = useState<{ [questionId: string]: VoteAnswer }>({});
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const [error, setError] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [showVotesDetails, setShowVotesDetails] = useState(false);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [shareLink, setShareLink] = useState('');
  const [showShareLink, setShowShareLink] = useState(false);
  const navigate = useNavigate();
  const canViewDetails = user && poll && (
    user.role === 'admin' || 
    poll.created_by === parseInt(user.id)
  );
  useEffect(() => {
    if (id) {
      console.log('📌 Loading poll with ID:', id);
      fetchPoll();
    }
  }, [id]);
  const fetchPoll = async () => {
    try {
      setLoading(true);
      console.log('🔄 Fetching poll:', id);
      const data = await pollsAPI.getById(id!);
      console.log('✅ Poll fetched:', data);
      setPoll(data.poll);
      setHasVoted(data.hasVoted);
      setVotedAnswers(data.votedOptions || []);
      setShowResults(!data.poll.isActive || data.hasVoted);
      if (!data.poll.isActive || data.hasVoted) {
        await fetchResults();
      }
    } catch (err: any) {
      console.error('❌ Error fetching poll:', err);
      setError('Ошибка загрузки опроса');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };
  const fetchResults = async () => {
    try {
      const data = await pollsAPI.getResults(id!);
      setResults(data);
    } catch (err: any) {
      console.error('Ошибка загрузки результатов:', err);
    }
  };
  const handleAnswerChange = (questionId: number, answer: VoteAnswer) => {
    setAnswers(prev => ({
      ...prev,
      [questionId.toString()]: answer
    }));
  };
  const handleVote = async () => {
    const answersArray = Object.values(answers);
    if (answersArray.length === 0) {
      setError('Ответьте хотя бы на один вопрос');
      return;
    }
    const unansweredQuestions = poll?.questions?.filter(q => 
      q.question_type === 'multiple_choice' && !answers[q.id.toString()]
    ) || [];
    if (unansweredQuestions.length > 0) {
      setError('Ответьте на все вопросы с вариантами ответов');
      return;
    }
    setVoting(true);
    setError('');
    try {
      await pollsAPI.vote(id!, { answers: answersArray });
      setShowSuccessMessage(true);
      setTimeout(async () => {
        setShowSuccessMessage(false);
        await fetchPoll();
        setShowResults(true);
      }, 2000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Ошибка голосования');
    } finally {
      setVoting(false);
    }
  };
  const handleShare = () => {
    if (poll?.share_token) {
      const link = `${window.location.origin}/poll/${poll.share_token}`;
      setShareLink(link);
      setShowShareLink(true);
      navigator.clipboard.writeText(link);
    }
  };
  const copyShareLink = () => {
    if (shareLink) {
      navigator.clipboard.writeText(shareLink);
    }
  };
  const handleShowResults = async () => {
    if (!results) {
      await fetchResults();
    }
    setShowResults(true);
    setShowVotesDetails(false);
  };
  const handleShowVotesDetails = async () => {
    if (!votesDetails) {
      try {
        const data = await pollsAPI.getVotesDetails(id!);
        setVotesDetails(data);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Ошибка загрузки детальной информации');
        return;
      }
    }
    setShowResults(false);
    setShowVotesDetails(true);
  };
  const handleTogglePollStatus = async () => {
    try {
      if (!poll) return;
      const newStatus = !poll.isActive;
      const response = await pollsAPI.updateStatus(id!, newStatus);
      setPoll(response.poll);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Ошибка при изменении статуса опроса');
    }
  };
  if (loading) {
    return (
      <div className="poll-detail">
        <div className="poll-loading">Загрузка...</div>
      </div>
    );
  }
  if (error && !poll) {
    return (
      <div className="poll-detail">
        <div className="poll-detail-container">
          <div className="poll-error">{error}</div>
          <button onClick={() => navigate('/polls')} className="btn btn-default">
            ← Вернуться к списку
          </button>
        </div>
      </div>
    );
  }
  if (!poll) return null;
  const totalVotes = results?.poll.totalVotes || 0;
  return (
    <div className="poll-detail">
      <div className="poll-detail-container card">
        <div className="poll-header">
          <button onClick={() => navigate('/polls')} className="btn btn-default btn-sm">
            ← Назад
          </button>
          <div className="poll-header-actions">
            <button onClick={handleShare} className="btn btn-info btn-sm">
              🔗 Поделиться
            </button>
            <button 
              onClick={handleTogglePollStatus} 
              className={`btn btn-sm ${poll.isActive ? 'btn-status-active' : 'btn-status-inactive'}`}
            >
              {poll.isActive ? '⏹️ Завершить' : '▶️ Активировать'}
            </button>
            {poll.isActive ? (
              <span className="badge badge-active">Активен</span>
            ) : (
              <span className="badge">Завершен</span>
            )}
          </div>
        </div>
        <h2 className="poll-title">{poll.title}</h2>
        {poll.description && (
          <p className="poll-description">{poll.description}</p>
        )}
        <div className="poll-info">
          <span>👥 {totalVotes} голосов</span>
          <span>📋 {poll.questions?.length || 0} вопросов</span>
          {poll.isAnonymous && <span>🔒 Анонимный опрос</span>}
          {poll.allowMultipleVotes && <span>✅ Можно отвечать несколько раз</span>}
        </div>
        {error && <div className="poll-error">{error}</div>}
        {showShareLink && shareLink && (
          <div className="share-link-container">
            <div className="share-link">
              <span className="share-link-text">{shareLink}</span>
              <button onClick={copyShareLink} className="btn btn-success btn-sm">
                📋 Копировать
              </button>
            </div>
            <small className="share-hint">Ссылка скопирована в буфер обмена</small>
          </div>
        )}
        {showSuccessMessage && (
          <div className="success-message">
            <div className="success-icon">✓</div>
            <h3 className="success-title">Ваши ответы приняты!</h3>
            <p className="success-text">Спасибо за участие в опросе.</p>
          </div>
        )}
        {/* Голосование */}
        {!showResults && !showSuccessMessage && poll.isActive && (
          <div className="voting-section">
            <h3 className="section-title">Ответьте на вопросы:</h3>
            {poll.questions?.map((question) => (
              <div key={question.id} className="question-block">
                <h4 className="question-text">{question.question_text}</h4>
                {question.question_type === 'multiple_choice' && question.answers && (
                  <div className="answers-group">
                    {question.answers.map((answer) => (
                      <label key={answer.id} className="option-label">
                        <input
                          type="radio"
                          name={`question-${question.id}`}
                          value={answer.id.toString()}
                          checked={answers[question.id.toString()]?.answerId === answer.id.toString()}
                          onChange={(e) => handleAnswerChange(question.id, { 
                            questionId: question.id.toString(),
                            answerId: e.target.value 
                          })}
                        />
                        <span>{answer.answer_text}</span>
                      </label>
                    ))}
                  </div>
                )}
                {question.question_type === 'text' && (
                  <textarea
                    placeholder="Ваш ответ..."
                    value={answers[question.id.toString()]?.textAnswer || ''}
                    onChange={(e) => handleAnswerChange(question.id, { 
                      questionId: question.id.toString(),
                      textAnswer: e.target.value 
                    })}
                    className="text-answer"
                    rows={3}
                  />
                )}
              </div>
            ))}
            <div className="actions">
              <button 
                onClick={handleVote} 
                disabled={voting || Object.keys(answers).length === 0}
                className={`btn btn-primary vote-button ${voting || Object.keys(answers).length === 0 ? 'btn-disabled' : ''}`}
              >
                {voting ? 'Отправка...' : '🗳️ Отправить ответы'}
              </button>
              {!hasVoted && (
                <button onClick={handleShowResults} className="btn btn-default">
                  📊 Посмотреть результаты
                </button>
              )}
            </div>
          </div>
        )}
        {/* Результаты */}
        {showResults && results && (
          <div className="results-section">
            <div className="section-header">
              <h3 className="section-title">Результаты голосования:</h3>
              {canViewDetails && (
                <button onClick={handleShowVotesDetails} className="btn btn-primary btn-sm">
                  👥 Детальная информация
                </button>
              )}
            </div>
            <div className="total-votes">
              Всего голосов: <strong>{results.poll.totalVotes}</strong>
            </div>
            {results.results.map((result) => (
              <div key={result.questionId} className="question-result">
                <h4 className="question-result-title">{result.questionText}</h4>
                {result.questionType === 'text' && result.textAnswers && (
                  <div className="text-answers">
                    <h5>Текстовые ответы:</h5>
                    {result.textAnswers.map((answer, index) => (
                      <div key={index} className="text-answer-item">
                        {answer}
                      </div>
                    ))}
                  </div>
                )}
                {result.questionType === 'multiple_choice' && result.answers && (
                  <div className="answers-results">
                    {result.answers.map((answer) => {
                      const isVoted = votedAnswers.includes(answer.answerId.toString());
                      return (
                        <div key={answer.answerId} className="result-item">
                          <div className="result-header">
                            <span className="result-text">
                              {answer.answerText}
                              {isVoted && <span className="voted-mark"> ✓ Ваш выбор</span>}
                            </span>
                            <span className="result-stats">
                              {answer.votes} ({answer.percentage}%)
                            </span>
                          </div>
                          <div className="progress-bar">
                          <div 
                            className={`progress-fill ${isVoted ? 'voted' : ''}`}
                            style={{width: `${answer.percentage}%`}}
                          />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {/* Детальная информация о голосах */}
        {showVotesDetails && votesDetails && (
          <div className="votes-details-section">
            <div className="section-header">
              <h3 className="section-title">Детальная информация о голосах:</h3>
              <button onClick={handleShowResults} className="btn btn-primary btn-sm">
                📊 Показать результаты
              </button>
            </div>
            <div className="statistics">
              <div className="statistic-item">
                <div className="statistic-value">{votesDetails.statistics.totalVoters}</div>
                <div className="statistic-label">Всего проголосовало</div>
              </div>
              <div className="statistic-item">
                <div className="statistic-value">{votesDetails.statistics.authenticatedVoters}</div>
                <div className="statistic-label">Авторизованных</div>
              </div>
              <div className="statistic-item">
                <div className="statistic-value">{votesDetails.statistics.anonymousVoters}</div>
                <div className="statistic-label">Анонимных</div>
              </div>
            </div>
            <div className="voters-list">
              {votesDetails.voters.map((voter) => (
                <div key={voter.voterId} className="voter-card">
                  <div className="voter-header">
                    <div>
                      <span className="voter-name">
                        {voter.voterType === 'user' ? '👤' : '🔒'}
                        <strong>{voter.username}</strong>
                      </span>
                      {voter.email && <span className="voter-email">({voter.email})</span>}
                    </div>
                    <small className="voter-time">
                      {new Date(voter.votedAt).toLocaleString('ru-RU')}
                    </small>
                  </div>
                  <div className="voter-answers">
                    {voter.answers.map((answer, idx) => (
                      <div key={idx} className="voter-answer">
                        <div className="voter-question-text">{answer.questionText}</div>
                        <div className="voter-answer-text">
                          {answer.textAnswer || answer.answerText || 'Не отвечено'}
                        </div>
                      </div>
                    ))}
                  </div>
                  {!votesDetails.poll.isAnonymous && (
                    <div className="voter-ip">
                      <small>IP: {voter.voterIp}</small>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="poll-meta-footer">
          {poll.creator && <small className="text-secondary">Автор: {poll.creator.username}</small>}
          <small className="text-secondary poll-meta-item">Создан: {new Date(poll.created_at).toLocaleString('ru-RU')}</small>
        </div>
      </div>
    </div>
  );
};
export default PollDetail;
