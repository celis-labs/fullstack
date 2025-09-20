import pool from '../config/database';
export interface IVote {
  id: number;
  poll_id: number;
  user_id?: number;
  question_id: number;
  answer_id?: number;
  text_answer?: string;
  session_id?: string;
  voter_ip?: string;
  voted_at: Date;
}
export class Vote {
  static async create(voteData: {
    poll_id: number;
    user_id?: number;
    question_id: number;
    answer_id?: number;
    text_answer?: string;
    session_id?: string;
    voter_ip?: string;
  }): Promise<IVote> {
    const { poll_id, user_id, question_id, answer_id, text_answer, session_id, voter_ip } = voteData;
    const query = `
      INSERT INTO votes (poll_id, user_id, question_id, answer_id, text_answer, session_id, voter_ip)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    const result = await pool.query(query, [poll_id, user_id || null, question_id, answer_id, text_answer, session_id, voter_ip]);
    return result.rows[0];
  }
  static async findByPollAndUser(pollId: number, userId: number): Promise<IVote | null> {
    const query = 'SELECT * FROM votes WHERE poll_id = $1 AND user_id = $2 LIMIT 1';
    const result = await pool.query(query, [pollId, userId]);
    return result.rows[0] || null;
  }
  static async findByPollAndSession(pollId: number, sessionId: string): Promise<IVote | null> {
    const query = 'SELECT * FROM votes WHERE poll_id = $1 AND session_id = $2 LIMIT 1';
    const result = await pool.query(query, [pollId, sessionId]);
    return result.rows[0] || null;
  }
  static async findAllByPollAndUser(pollId: number, userId: number): Promise<IVote[]> {
    const query = 'SELECT * FROM votes WHERE poll_id = $1 AND user_id = $2';
    const result = await pool.query(query, [pollId, userId]);
    return result.rows;
  }
  static async findAllByPollAndSession(pollId: number, sessionId: string): Promise<IVote[]> {
    const query = 'SELECT * FROM votes WHERE poll_id = $1 AND session_id = $2';
    const result = await pool.query(query, [pollId, sessionId]);
    return result.rows;
  }
  static async exists(pollId: number, userId: number, questionId: number): Promise<boolean> {
    const query = `
      SELECT EXISTS(
        SELECT 1 FROM votes
        WHERE poll_id = $1 AND user_id = $2 AND question_id = $3
      )
    `;
    const result = await pool.query(query, [pollId, userId, questionId]);
    return result.rows[0].exists;
  }
  static async existsBySession(pollId: number, sessionId: string, questionId: number): Promise<boolean> {
    const query = `
      SELECT EXISTS(
        SELECT 1 FROM votes
        WHERE poll_id = $1 AND session_id = $2 AND question_id = $3
      )
    `;
    const result = await pool.query(query, [pollId, sessionId, questionId]);
    return result.rows[0].exists;
  }
  static async findByPoll(pollId: number): Promise<IVote[]> {
    const query = 'SELECT * FROM votes WHERE poll_id = $1';
    const result = await pool.query(query, [pollId]);
    return result.rows;
  }
  static async deleteByPoll(pollId: number): Promise<number> {
    const query = 'DELETE FROM votes WHERE poll_id = $1';
    const result = await pool.query(query, [pollId]);
    return result.rowCount ?? 0;
  }
  static async deleteByUser(userId: number): Promise<number> {
    const query = 'DELETE FROM votes WHERE user_id = $1';
    const result = await pool.query(query, [userId]);
    return result.rowCount ?? 0;
  }
  static async delete(id: number): Promise<boolean> {
    const query = 'DELETE FROM votes WHERE id = $1';
    const result = await pool.query(query, [id]);
    return (result.rowCount ?? 0) > 0;
  }
  static async getStatsByPoll(pollId: number): Promise<{ option_id: number; count: number }[]> {
    const query = `
      SELECT option_id, COUNT(*) as count
      FROM votes
      WHERE poll_id = $1
      GROUP BY option_id
    `;
    const result = await pool.query(query, [pollId]);
    return result.rows;
  }
}
export default Vote;
