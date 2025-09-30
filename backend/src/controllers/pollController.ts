import { Response } from 'express';
import Poll from '../models/Poll';
import Vote, { IVote } from '../models/Vote';
import { AuthRequest } from '../middleware/auth';
import pool from '../config/database';
import crypto from 'crypto';
const generateSessionId = (): string => {
  return crypto.randomBytes(32).toString('hex');
};
const getClientIp = (req: any): string => {
  return req.headers['x-forwarded-for']?.split(',')[0] ||
         req.headers['x-real-ip'] ||
         req.connection.remoteAddress ||
         req.socket.remoteAddress ||
         'unknown';
};
export const createPoll = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { title, description, questions, isAnonymous, allowMultipleVotes, endDate } = req.body;
    const userId = parseInt(req.user!.id);
    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      res.status(400).json({ message: 'Опрос должен содержать минимум один вопрос' });
      return;
    }
    for (const question of questions) {
      if (!question.question_text || question.question_text.trim() === '') {
        res.status(400).json({ message: 'Все вопросы должны иметь текст' });
        return;
      }
      if (question.question_type !== 'text' && (!question.answers || !Array.isArray(question.answers) || question.answers.length === 0)) {
        res.status(400).json({ message: 'Вопросы с вариантами ответов должны иметь минимум один вариант' });
        return;
      }
    }
    const poll = await Poll.create({
      title,
      description,
      created_by: userId,
      is_anonymous: isAnonymous !== undefined ? isAnonymous : true,
      allow_multiple_votes: allowMultipleVotes || false,
      end_date: endDate ? new Date(endDate) : undefined,
      questions: questions
    });
    res.status(201).json({
      message: 'Опрос создан успешно',
      poll
    });
  } catch (error: any) {
    console.error('Ошибка создания опроса:', error);
    res.status(500).json({
      message: 'Ошибка создания опроса',
      error: error.message
    });
  }
};
export const getAllPolls = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status } = req.query;
    let filter: { is_active?: boolean } = {};
    if (status === 'active') {
      filter.is_active = true;
    } else if (status === 'inactive') {
      filter.is_active = false;
    }
    const polls = await Poll.findAll(filter);
    res.status(200).json({
      count: polls.length,
      polls
    });
  } catch (error: any) {
    console.error('Ошибка получения опросов:', error);
    res.status(500).json({
      message: 'Ошибка получения опросов',
      error: error.message
    });
  }
};
export const getPollById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = parseInt(req.user!.id);
    const poll = await Poll.findById(parseInt(id));
    if (!poll) {
      res.status(404).json({ message: 'Опрос не найден' });
      return;
    }
    const userVotes = await Vote.findAllByPollAndUser(parseInt(id), userId);
    const hasVoted = userVotes.length > 0;
    const votedAnswers = userVotes.map(v => v.answer_id?.toString()).filter(Boolean);
    res.status(200).json({
      poll,
      hasVoted,
      votedAnswers
    });
  } catch (error: any) {
    console.error('Ошибка получения опроса:', error);
    res.status(500).json({
      message: 'Ошибка получения опроса',
      error: error.message
    });
  }
};
export const getPollByShareToken = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { token } = req.params;
    const sessionId = req.headers['x-session-id'] as string;
    const poll = await Poll.findByShareToken(token);
    if (!poll) {
      res.status(404).json({ message: 'Опрос не найден' });
      return;
    }
    let hasVoted = false;
    let votedAnswers: string[] = [];
    if (sessionId) {
      const userVotes = await Vote.findAllByPollAndSession(poll.id, sessionId);
      hasVoted = userVotes.length > 0;
      votedAnswers = userVotes.map(v => v.answer_id?.toString()).filter(Boolean) as string[];
    }
    res.status(200).json({
      poll,
      hasVoted,
      votedAnswers
    });
  } catch (error: any) {
    console.error('Ошибка получения опроса:', error);
    res.status(500).json({
      message: 'Ошибка получения опроса',
      error: error.message
    });
  }
};
export const vote = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { pollId, token } = req.params;
    const { answers } = req.body;
    const isAuthenticated = !!req.user;
    const userId = isAuthenticated ? parseInt(req.user!.id) : undefined;
    let sessionId = req.headers['x-session-id'] as string;
    if (!isAuthenticated && !sessionId) {
      sessionId = generateSessionId();
    }
    const voterIp = getClientIp(req);
    let poll;
    let pollIdNum: number;
    if (token) {
      poll = await Poll.findByShareToken(token);
      if (!poll) {
        res.status(404).json({ message: 'Опрос не найден' });
        return;
      }
      pollIdNum = poll.id;
    } else if (pollId) {
      pollIdNum = parseInt(pollId);
      poll = await Poll.findById(pollIdNum);
      if (!poll) {
        res.status(404).json({ message: 'Опрос не найден' });
        return;
      }
    } else {
      res.status(400).json({ message: 'Не указан опрос' });
      return;
    }
    if (!answers || !Array.isArray(answers) || answers.length === 0) {
      res.status(400).json({ message: 'Необходимо предоставить ответы' });
      return;
    }
    if (!poll.isActive) {
      res.status(400).json({ message: 'Опрос неактивен' });
      return;
    }
    if (poll.end_date && new Date() > new Date(poll.end_date)) {
      res.status(400).json({ message: 'Опрос завершен' });
      return;
    }
    if (!poll.allowMultipleVotes) {
      let existingVote;
      if (userId) {
        existingVote = await Vote.findByPollAndUser(pollIdNum, userId);
      } else if (sessionId) {
        existingVote = await Vote.findByPollAndSession(pollIdNum, sessionId);
      }
      if (existingVote) {
        res.status(400).json({ message: 'Вы уже проголосовали в этом опросе' });
        return;
      }
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const answer of answers) {
        const { questionId, answerId, textAnswer } = answer;
        const questionIdNum = parseInt(questionId);
        const questionExists = poll.questions?.some(q => q.id === questionIdNum);
        if (!questionExists) {
          await client.query('ROLLBACK');
          res.status(400).json({ message: 'Вопрос не найден в опросе' });
          return;
        }
        if (answerId) {
          const answerIdNum = parseInt(answerId);
          const answerExists = await Poll.answerExistsInQuestion(questionIdNum, answerIdNum);
          if (!answerExists) {
            await client.query('ROLLBACK');
            res.status(400).json({ message: 'Вариант ответа не найден' });
            return;
          }
          let existingVote = false;
          if (userId) {
            existingVote = await Vote.exists(pollIdNum, userId, questionIdNum);
          } else if (sessionId) {
            existingVote = await Vote.existsBySession(pollIdNum, sessionId, questionIdNum);
          }
          if (existingVote) {
            await client.query('ROLLBACK');
            res.status(400).json({ message: 'Вы уже отвечали на этот вопрос' });
            return;
          }
          await client.query(`
            INSERT INTO votes (poll_id, user_id, question_id, answer_id, session_id, voter_ip)
            VALUES ($1, $2, $3, $4, $5, $6)
          `, [pollIdNum, userId || null, questionIdNum, answerIdNum, sessionId || null, voterIp]);
        }
        else if (textAnswer && textAnswer.trim()) {
          let existingVote = false;
          if (userId) {
            existingVote = await Vote.exists(pollIdNum, userId, questionIdNum);
          } else if (sessionId) {
            existingVote = await Vote.existsBySession(pollIdNum, sessionId, questionIdNum);
          }
          if (existingVote) {
            await client.query('ROLLBACK');
            res.status(400).json({ message: 'Вы уже отвечали на этот вопрос' });
            return;
          }
          await client.query(`
            INSERT INTO votes (poll_id, user_id, question_id, text_answer, session_id, voter_ip)
            VALUES ($1, $2, $3, $4, $5, $6)
          `, [pollIdNum, userId || null, questionIdNum, textAnswer.trim(), sessionId || null, voterIp]);
        }
      }
      await client.query('COMMIT');
      res.status(200).json({
        message: 'Голос принят',
        sessionId: sessionId
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('Ошибка голосования:', error);
    res.status(500).json({
      message: 'Ошибка голосования',
      error: error.message
    });
  }
};
export const getPollResults = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id, token } = req.params;
    let poll;
    let pollId: number;
    if (token) {
      poll = await Poll.findByShareToken(token);
      if (!poll) {
        res.status(404).json({ message: 'Опрос не найден' });
        return;
      }
      pollId = poll.id;
    } else if (id) {
      pollId = parseInt(id);
      poll = await Poll.findById(pollId);
      if (!poll) {
        res.status(404).json({ message: 'Опрос не найден' });
        return;
      }
    } else {
      res.status(400).json({ message: 'Не указан опрос' });
      return;
    }
    const votes = await Vote.findByPoll(pollId);
    const results = (poll.questions || []).map((question: any) => {
      const questionVotes = votes.filter((v: IVote) => v.question_id === question.id);
      const totalQuestionVotes = questionVotes.length;
      if (question.question_type === 'text') {
        const textAnswers = questionVotes
          .filter((v: IVote) => v.text_answer)
          .map((v: IVote) => v.text_answer);
        return {
          questionId: question.id,
          questionText: question.question_text,
          questionType: question.question_type,
          totalVotes: totalQuestionVotes,
          textAnswers
        };
      } else {
        const answerResults = (question.answers || []).map((answer: any) => {
          const answerVotes = questionVotes.filter((v: IVote) => v.answer_id === answer.id);
          return {
            answerId: answer.id,
            answerText: answer.answer_text,
            votes: answerVotes.length,
            percentage: totalQuestionVotes > 0 ? ((answerVotes.length / totalQuestionVotes) * 100).toFixed(2) : '0.00'
          };
        });
        return {
          questionId: question.id,
          questionText: question.question_text,
          questionType: question.question_type,
          totalVotes: totalQuestionVotes,
          answers: answerResults
        };
      }
    });
    res.status(200).json({
      poll: {
        id: poll.id,
        title: poll.title,
        description: poll.description,
        isActive: poll.isActive,
        isAnonymous: poll.isAnonymous,
        createdBy: poll.creator,
        createdAt: poll.created_at,
        totalVotes: votes.length
      },
      results
    });
  } catch (error: any) {
    console.error('Ошибка получения результатов:', error);
    res.status(500).json({
      message: 'Ошибка получения результатов',
      error: error.message
    });
  }
};
export const deletePoll = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = parseInt(req.user!.id);
    const userRole = req.user!.role;
    const pollIdNum = parseInt(id);
    const poll = await Poll.findById(pollIdNum);
    if (!poll) {
      res.status(404).json({ message: 'Опрос не найден' });
      return;
    }
    if (poll.created_by !== userId && userRole !== 'admin') {
      res.status(403).json({ message: 'Нет прав для удаления этого опроса' });
      return;
    }
    await Vote.deleteByPoll(pollIdNum);
    await Poll.delete(pollIdNum);
    res.status(200).json({ message: 'Опрос удален успешно' });
  } catch (error: any) {
    console.error('Ошибка удаления опроса:', error);
    res.status(500).json({
      message: 'Ошибка удаления опроса',
      error: error.message
    });
  }
};
export const getPollVotesDetails = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = parseInt(req.user!.id);
    const userRole = req.user!.role;
    const pollIdNum = parseInt(id);
    const poll = await Poll.findById(pollIdNum);
    if (!poll) {
      res.status(404).json({ message: 'Опрос не найден' });
      return;
    }
    if (poll.created_by !== userId && userRole !== 'admin') {
      res.status(403).json({ message: 'Нет прав для просмотра детальной информации' });
      return;
    }
    const client = await pool.connect();
    try {
      const result = await client.query(`
        SELECT
          v.id,
          v.poll_id,
          v.question_id,
          v.answer_id,
          v.text_answer,
          v.voted_at,
          v.session_id,
          v.voter_ip,
          u.id as user_id,
          u.username,
          u.email,
          pq.question_text,
          pq.question_type,
          pa.answer_text
        FROM votes v
        LEFT JOIN users u ON v.user_id = u.id
        LEFT JOIN poll_questions pq ON v.question_id = pq.id
        LEFT JOIN poll_answers pa ON v.answer_id = pa.id
        WHERE v.poll_id = $1
        ORDER BY v.voted_at DESC
      `, [pollIdNum]);
      const votes = result.rows;
      const voterMap = new Map();
      votes.forEach(vote => {
        const voterId = vote.user_id || vote.session_id;
        if (!voterMap.has(voterId)) {
          voterMap.set(voterId, {
            voterId: voterId,
            voterType: vote.user_id ? 'user' : 'anonymous',
            username: vote.username || 'Анонимный пользователь',
            email: vote.email || null,
            voterIp: vote.voter_ip,
            votedAt: vote.voted_at,
            answers: []
          });
        }
        voterMap.get(voterId).answers.push({
          questionId: vote.question_id,
          questionText: vote.question_text,
          questionType: vote.question_type,
          answerId: vote.answer_id,
          answerText: vote.answer_text,
          textAnswer: vote.text_answer
        });
      });
      const votersDetails = Array.from(voterMap.values());
      const totalVoters = votersDetails.length;
      const authenticatedVoters = votersDetails.filter(v => v.voterType === 'user').length;
      const anonymousVoters = votersDetails.filter(v => v.voterType === 'anonymous').length;
      res.status(200).json({
        poll: {
          id: poll.id,
          title: poll.title,
          description: poll.description,
          isAnonymous: poll.isAnonymous
        },
        statistics: {
          totalVoters,
          authenticatedVoters,
          anonymousVoters,
          totalVotes: votes.length
        },
        voters: votersDetails
      });
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('Ошибка получения детальной информации:', error);
    res.status(500).json({
      message: 'Ошибка получения детальной информации',
      error: error.message
    });
  }
};
export const updatePollStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    const userId = parseInt(req.user!.id);
    const userRole = req.user!.role;
    const pollIdNum = parseInt(id);
    const poll = await Poll.findById(pollIdNum);
    if (!poll) {
      res.status(404).json({ message: 'Опрос не найден' });
      return;
    }
    if (poll.created_by !== userId && userRole !== 'admin') {
      res.status(403).json({ message: 'Нет прав для изменения этого опроса' });
      return;
    }
    const updatedPoll = await Poll.update(pollIdNum, { isActive: isActive });
    res.status(200).json({
      message: `Опрос ${isActive ? 'активирован' : 'деактивирован'}`,
      poll: updatedPoll
    });
  } catch (error: any) {
    console.error('Ошибка обновления опроса:', error);
    res.status(500).json({
      message: 'Ошибка обновления опроса',
      error: error.message
    });
  }
};
