import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { pollsAPI } from '../services/api';
import type { Poll, PollResult } from '../types';
import './PublicPoll.css';
type LocalAnswer = string | number | number[];
const PublicPoll: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [poll, setPoll] = useState<Poll | null>(null);
  const [results, setResults] = useState<PollResult | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [votedAnswers, setVotedAnswers] = useState<string[]>([]);
  const [answers, setAnswers] = useState<{ [questionId: string]: LocalAnswer }>({});
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const [error, setError] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  useEffect(() => {
    if (token) {
      fetchPoll();
    }
  }, [token]);
  const fetchPoll = async () => {
    try {
      setLoading(true);
      const data = await pollsAPI.getByShareToken(token!);
      setPoll(data.poll);
      setHasVoted(data.hasVoted);
      setVotedAnswers(data.votedAnswers || []);
      setShowResults(!data.poll.isActive || data.hasVoted);
      if (!data.poll.isActive || data.hasVoted) {
        await fetchResults();
      }
    } catch (err: any) {
      setError('Ошибка загрузки опроса');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };
  const fetchResults = async () => {
    try {
      const data = await pollsAPI.getResultsByShareToken(token!);
      setResults(data);
    } catch (err: any) {
      console.error('Ошибка загрузки результатов:', err);
    }
  };
  const handleAnswerChange = (questionId: number, answer: LocalAnswer) => {
    setAnswers(prev => ({
      ...prev,
      [questionId.toString()]: answer
    }));
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVoting(true);
    setError('');
    try {
      const answersArray: any[] = [];
      Object.entries(answers).forEach(([questionId, answer]) => {
        if (typeof answer === 'string' && answer.trim()) {
          answersArray.push({
            questionId,
            textAnswer: answer
          });
        } else if (Array.isArray(answer)) {
          answer.forEach(answerId => {
            answersArray.push({
              questionId,
              answerId: answerId.toString()
            });
          });
        } else if (typeof answer === 'number') {
          answersArray.push({
            questionId,
            answerId: answer.toString()
          });
        }
      });
      await pollsAPI.voteByShareToken(token!, { answers: answersArray });
      setHasVoted(true);
      setShowSuccessMessage(true);
      setTimeout(() => {
        setShowSuccessMessage(false);
        setShowResults(true);
        fetchResults();
      }, 2000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Ошибка при голосовании');
      console.error(err);
    } finally {
      setVoting(false);
    }
  };
  const handleShowResults = async () => {
    if (!results) {
      await fetchResults();
    }
    setShowResults(true);
  };
  if (loading) {
    return (
      <div className="public-poll">
        <div className="public-poll-loading">Загрузка...</div>
      </div>
    );
  }
  if (!poll) {
    return (
      <div className="public-poll">
        <div className="public-poll-error">Опрос не найден</div>
      </div>
    );
  }
  return (
    <div className="public-poll">
      <div className="public-poll-header">
        <h1 className="public-poll-title">{poll.title}</h1>
        {poll.description && (
          <p className="public-poll-description">{poll.description}</p>
        )}
        <div className="public-poll-meta">
          <span className="public-poll-meta-item">
            Статус: <strong className={poll.isActive ? 'public-poll-status-active' : 'public-poll-status-inactive'}>
              {poll.isActive ? 'Активен' : 'Завершен'}
            </strong>
          </span>
        </div>
      </div>
      {error && (
        <div className="public-poll-error-message">
          {error}
        </div>
      )}
      {showSuccessMessage && (
        <div className="public-poll-success-message">
          <div className="public-poll-success-icon">✓</div>
          <h3 className="public-poll-success-title">Ваши ответы приняты!</h3>
          <p className="public-poll-success-text">Спасибо за участие в опросе.</p>
        </div>
      )}
      {!showResults && !showSuccessMessage && poll.isActive && !hasVoted && (
        <form onSubmit={handleSubmit} className="public-poll-form">
          <h3 className="public-poll-section-title">Ответьте на вопросы:</h3>
          {poll.questions?.map((question) => (
            <div key={question.id} className="public-poll-question-card">
              <h4 className="public-poll-question-text">
                {question.question_text}
              </h4>
              {question.question_type === 'text' ? (
                <textarea
                  className="public-poll-textarea"
                  value={answers[question.id.toString()] as string || ''}
                  onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                  placeholder="Введите ваш ответ"
                />
              ) : question.question_type === 'multiple_choice' ? (
                <div className="public-poll-options-group">
                  {question.answers?.map((answer) => (
                    <label key={answer.id} className="public-poll-option-label">
                      <input
                        type="checkbox"
                        checked={Array.isArray(answers[question.id.toString()]) && 
                                (answers[question.id.toString()] as number[]).includes(answer.id)}
                        onChange={(e) => {
                          const currentAnswers = (answers[question.id.toString()] as number[]) || [];
                          if (e.target.checked) {
                            handleAnswerChange(question.id, [...currentAnswers, answer.id]);
                          } else {
                            handleAnswerChange(question.id, currentAnswers.filter(id => id !== answer.id));
                          }
                        }}
                      />
                      <span>{answer.answer_text}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="public-poll-options-group">
                  {question.answers?.map((answer) => (
                    <label key={answer.id} className="public-poll-option-label">
                      <input
                        type="radio"
                        name={`question-${question.id}`}
                        checked={answers[question.id.toString()] === answer.id}
                        onChange={() => handleAnswerChange(question.id, answer.id)}
                      />
                      <span>{answer.answer_text}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          ))}
          <button 
            type="submit" 
            disabled={voting}
            className="public-poll-submit"
          >
            {voting ? 'Отправка...' : 'Отправить ответы'}
          </button>
        </form>
      )}
      {(hasVoted || !poll.isActive) && (
        <div className="public-poll-voted-message">
          <p>✓ {hasVoted ? 'Вы уже проголосовали в этом опросе.' : 'Опрос завершен.'}</p>
          {!showResults && (
            <button onClick={handleShowResults} className="public-poll-show-results-button">
              Показать результаты
            </button>
          )}
        </div>
      )}
      {showResults && results && (
        <div className="public-poll-results-section">
          <h3 className="public-poll-section-title">Результаты голосования:</h3>
          <div className="public-poll-total-votes">
            Всего голосов: <strong>{results.poll.totalVotes}</strong>
          </div>
          {results.results.map((result) => (
            <div key={result.questionId} className="public-poll-question-result">
              <h4 className="public-poll-question-result-title">{result.questionText}</h4>
              {result.questionType === 'text' && result.textAnswers && (
                <div className="public-poll-text-answers">
                  <h5>Текстовые ответы:</h5>
                  {result.textAnswers.map((answer, index) => (
                    <div key={index} className="public-poll-text-answer-item">
                      {answer}
                    </div>
                  ))}
                </div>
              )}
              {result.questionType === 'multiple_choice' && result.answers && (
                <div className="public-poll-answers-results">
                  {result.answers.map((answer) => {
                    const isVoted = votedAnswers.includes(answer.answerId.toString());
                    return (
                      <div key={answer.answerId} className="public-poll-result-item">
                        <div className="public-poll-result-header">
                          <span className="public-poll-result-text">
                            {answer.answerText}
                            {isVoted && <span className="public-poll-voted-mark"> ✓ Ваш выбор</span>}
                          </span>
                          <span className="public-poll-result-stats">
                            {answer.votes} ({answer.percentage}%)
                          </span>
                        </div>
                        <div className="public-poll-progress-bar">
                          <div 
                            className={`public-poll-progress-fill ${isVoted ? 'voted' : ''}`}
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
    </div>
  );
};
export default PublicPoll;
