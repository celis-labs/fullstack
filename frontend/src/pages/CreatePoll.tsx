import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { pollsAPI } from '../services/api';
import { CreateQuestionData } from '../types';
import './CreatePoll.css';
const CreatePoll: React.FC = () => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [questions, setQuestions] = useState<CreateQuestionData[]>([
    { question_text: '', question_type: 'multiple_choice', answers: ['', ''] }
  ]);
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [allowMultipleVotes, setAllowMultipleVotes] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const addQuestion = () => {
    setQuestions([...questions, { question_text: '', question_type: 'multiple_choice', answers: ['', ''] }]);
  };
  const removeQuestion = (index: number) => {
    if (questions.length <= 1) {
      setError('Опрос должен содержать минимум один вопрос');
      return;
    }
    setQuestions(questions.filter((_, i) => i !== index));
  };
  const updateQuestion = (index: number, field: keyof CreateQuestionData, value: any) => {
    const newQuestions = [...questions];
    newQuestions[index] = { ...newQuestions[index], [field]: value };
    setQuestions(newQuestions);
  };
  const addAnswer = (questionIndex: number) => {
    const newQuestions = [...questions];
    if (!newQuestions[questionIndex].answers) {
      newQuestions[questionIndex].answers = [];
    }
    newQuestions[questionIndex].answers!.push('');
    setQuestions(newQuestions);
  };
  const removeAnswer = (questionIndex: number, answerIndex: number) => {
    const newQuestions = [...questions];
    if (newQuestions[questionIndex].answers && newQuestions[questionIndex].answers!.length > 2) {
      newQuestions[questionIndex].answers!.splice(answerIndex, 1);
      setQuestions(newQuestions);
    } else {
      setError('Вопрос должен иметь минимум 2 варианта ответа');
    }
  };
  const updateAnswer = (questionIndex: number, answerIndex: number, value: string) => {
    const newQuestions = [...questions];
    if (newQuestions[questionIndex].answers) {
      newQuestions[questionIndex].answers![answerIndex] = value;
    }
    setQuestions(newQuestions);
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Введите название опроса');
      return;
    }
    if (questions.length === 0) {
      setError('Добавьте минимум один вопрос');
      return;
    }
    for (let i = 0; i < questions.length; i++) {
      const question = questions[i];
      if (!question.question_text.trim()) {
        setError(`Вопрос ${i + 1}: введите текст вопроса`);
        return;
      }
      if (question.question_type === 'multiple_choice') {
        if (!question.answers || question.answers.filter(a => a.trim()).length < 2) {
          setError(`Вопрос ${i + 1}: добавьте минимум 2 варианта ответа`);
          return;
        }
      }
    }
    setLoading(true);
    try {
      await pollsAPI.create({
        title: title.trim(),
        description: description.trim(),
        questions: questions.map(q => ({
          ...q,
          answers: q.question_type === 'multiple_choice' ? q.answers?.filter(a => a.trim()) : undefined
        })),
        isAnonymous,
        allowMultipleVotes,
      });
      navigate('/polls');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Ошибка создания опроса');
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="create-poll-container">
      <div className="create-poll-wrapper">
        <div className="create-poll-card">
          <div className="create-poll-header">
            <h2 className="create-poll-title">Создать новый опрос</h2>
            <button onClick={() => navigate('/polls')} className="create-poll-back-button">
              ← Назад
            </button>
          </div>
          {error && <div className="create-poll-error">{error}</div>}
          <form onSubmit={handleSubmit} className="create-poll-form">
            <div className="create-poll-form-group">
              <label className="create-poll-label">Название опроса *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={200}
                className="create-poll-input"
                placeholder="Например: Какой язык программирования вы предпочитаете?"
              />
            </div>
            <div className="create-poll-form-group">
              <label className="create-poll-label">Описание (необязательно)</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
                className="create-poll-textarea"
                placeholder="Дополнительная информация об опросе..."
                rows={3}
              />
            </div>
            <div className="create-poll-form-group">
              <label className="create-poll-label">Вопросы *</label>
              <div className="create-poll-questions">
                {questions.map((question, questionIndex) => (
                  <div key={questionIndex} className="create-poll-question-card">
                    <div className="create-poll-question-header">
                      <span className="create-poll-question-label">Вопрос {questionIndex + 1}</span>
                      {questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeQuestion(questionIndex)}
                          className="create-poll-remove-button"
                        >
                          ✕ Удалить вопрос
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={question.question_text}
                      onChange={(e) => updateQuestion(questionIndex, 'question_text', e.target.value)}
                      required
                      className="create-poll-input"
                      placeholder="Текст вопроса"
                    />
                    <div className="create-poll-question-type-group">
                      <label className="create-poll-checkbox">
                        <input
                          type="radio"
                          name={`questionType-${questionIndex}`}
                          checked={question.question_type === 'multiple_choice'}
                          onChange={() => updateQuestion(questionIndex, 'question_type', 'multiple_choice')}
                        />
                        <span>Варианты ответа</span>
                      </label>
                      <label className="create-poll-checkbox">
                        <input
                          type="radio"
                          name={`questionType-${questionIndex}`}
                          checked={question.question_type === 'text'}
                          onChange={() => updateQuestion(questionIndex, 'question_type', 'text')}
                        />
                        <span>Текстовый ответ</span>
                      </label>
                    </div>
                    {question.question_type === 'multiple_choice' && question.answers && (
                      <div className="create-poll-answers">
                        <label className="create-poll-answer-label">Варианты ответа:</label>
                        {question.answers.map((answer, answerIndex) => (
                          <div key={answerIndex} className="create-poll-answer-item">
                            <input
                              type="text"
                              value={answer}
                              onChange={(e) => updateAnswer(questionIndex, answerIndex, e.target.value)}
                              required
                              className="create-poll-answer-input"
                              placeholder={`Вариант ${answerIndex + 1}`}
                            />
                            {question.answers!.length > 2 && (
                              <button
                                type="button"
                                onClick={() => removeAnswer(questionIndex, answerIndex)}
                                className="create-poll-remove-button"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        ))}
                        <button type="button" onClick={() => addAnswer(questionIndex)} className="create-poll-add-button">
                          ➕ Добавить вариант
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <button type="button" onClick={addQuestion} className="create-poll-add-button create-poll-add-button-spacing">
                ➕ Добавить вопрос
              </button>
            </div>
            <div className="create-poll-options-group">
              <label className="create-poll-checkbox-label">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="create-poll-checkbox"
                />
                <span>Анонимное голосование (результаты не показывают, кто голосовал)</span>
              </label>
              <label className="create-poll-checkbox-label">
                <input
                  type="checkbox"
                  checked={allowMultipleVotes}
                  onChange={(e) => setAllowMultipleVotes(e.target.checked)}
                  className="create-poll-checkbox"
                />
                <span>Разрешить несколько голосов (пользователь может выбрать несколько вариантов)</span>
              </label>
            </div>
            <div className="create-poll-actions">
              <button 
                type="submit" 
                disabled={loading} 
                className={`create-poll-submit-button ${loading ? 'disabled' : ''}`}
              >
                {loading ? 'Создание...' : '✅ Создать опрос'}
              </button>
              <button 
                type="button"
                onClick={() => navigate('/polls')}
                className="create-poll-cancel-button"
              >
                Отмена
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
export default CreatePoll;
