import pool from '../config/database';
export interface IPollAnswer {
  id: number;
  question_id: number;
  answer_text: string;
  position: number;
  created_at: Date;
}
export interface IPollQuestion {
  id: number;
  poll_id: number;
  question_text: string;
  question_type: string;
  is_required: boolean;
  position: number;
  created_at: Date;
  answers?: IPollAnswer[];
}
export interface IPoll {
  id: number;
  title: string;
  description: string;
  created_by: number;
  isActive: boolean;
  isAnonymous: boolean;
  allowMultipleVotes: boolean;
  end_date?: Date;
  share_token: string;
  created_at: Date;
  updated_at: Date;
  questions?: IPollQuestion[];
  creator?: {
    id: number;
    username: string;
    email: string;
  };
}
export class Poll {
  static async create(pollData: {
    title: string;
    description: string;
    created_by: number;
    is_anonymous?: boolean;
    allow_multiple_votes?: boolean;
    end_date?: Date;
    questions: Array<{
      question_text: string;
      question_type?: string;
      is_required?: boolean;
      answers: string[];
    }>;
  }): Promise<IPoll> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const {
        title,
        description,
        created_by,
        is_anonymous = true,
        allow_multiple_votes = false,
        end_date,
        questions
      } = pollData;
      const pollQuery = `
        INSERT INTO polls (title, description, created_by, is_anonymous, allow_multiple_votes, end_date)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `;
      const pollResult = await client.query(pollQuery, [
        title,
        description,
        created_by,
        is_anonymous,
        allow_multiple_votes,
        end_date
      ]);
      const poll = pollResult.rows[0];
      const questionsData: IPollQuestion[] = [];
      for (let i = 0; i < questions.length; i++) {
        const question = questions[i];
        const questionQuery = `
          INSERT INTO poll_questions (poll_id, question_text, question_type, is_required, position)
          VALUES ($1, $2, $3, $4, $5)
          RETURNING *
        `;
        const questionResult = await client.query(questionQuery, [
          poll.id,
          question.question_text,
          question.question_type || 'single_choice',
          question.is_required !== false,
          i
        ]);
        const createdQuestion = questionResult.rows[0];
        const answersData: IPollAnswer[] = [];
        if (question.question_type !== 'text' && question.answers) {
          for (let j = 0; j < question.answers.length; j++) {
            const answerQuery = `
              INSERT INTO poll_answers (question_id, answer_text, position)
              VALUES ($1, $2, $3)
              RETURNING *
            `;
            const answerResult = await client.query(answerQuery, [
              createdQuestion.id,
              question.answers[j],
              j
            ]);
            answersData.push(answerResult.rows[0]);
          }
        }
        questionsData.push({ ...createdQuestion, answers: answersData });
      }
      await client.query('COMMIT');
      return { ...poll, questions: questionsData };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  static async findAll(filter?: { is_active?: boolean }): Promise<IPoll[]> {
    let query = `
      SELECT 
        p.id,
        p.title,
        p.description,
        p.created_by,
        p.is_active as "isActive",
        p.is_anonymous as "isAnonymous",
        p.allow_multiple_votes as "allowMultipleVotes",
        p.end_date,
        p.share_token,
        p.created_at,
        p.updated_at,
        json_build_object(
          'id', u.id,
          'username', u.username
        ) as creator,
        json_agg(
          json_build_object(
            'id', pq.id,
            'question_text', pq.question_text,
            'question_type', pq.question_type,
            'is_required', pq.is_required,
            'position', pq.position,
            'answers', (
              SELECT json_agg(
                json_build_object(
                  'id', pa.id,
                  'answer_text', pa.answer_text,
                  'position', pa.position
                ) ORDER BY pa.position
              )
              FROM poll_answers pa
              WHERE pa.question_id = pq.id
            )
          ) ORDER BY pq.position
        ) as questions
      FROM polls p
      LEFT JOIN users u ON p.created_by = u.id
      LEFT JOIN poll_questions pq ON p.id = pq.poll_id
    `;
    const params: any[] = [];
    if (filter?.is_active !== undefined) {
      query += ' WHERE p.is_active = $1';
      params.push(filter.is_active);
    }
    query += ' GROUP BY p.id, p.title, p.description, p.is_active, p.is_anonymous, p.allow_multiple_votes, p.end_date, p.share_token, p.created_at, p.updated_at, u.id, u.username ORDER BY p.created_at DESC';
    const result = await pool.query(query, params);
    return result.rows;
  }
  static async findById(id: number): Promise<IPoll | null> {
    const query = `
      SELECT 
        p.id,
        p.title,
        p.description,
        p.created_by,
        p.is_active as "isActive",
        p.is_anonymous as "isAnonymous",
        p.allow_multiple_votes as "allowMultipleVotes",
        p.end_date,
        p.share_token,
        p.created_at,
        p.updated_at,
        json_build_object(
          'id', u.id,
          'username', u.username
        ) as creator,
        json_agg(
          json_build_object(
            'id', pq.id,
            'question_text', pq.question_text,
            'question_type', pq.question_type,
            'is_required', pq.is_required,
            'position', pq.position,
            'answers', (
              SELECT json_agg(
                json_build_object(
                  'id', pa.id,
                  'answer_text', pa.answer_text,
                  'position', pa.position
                ) ORDER BY pa.position
              )
              FROM poll_answers pa
              WHERE pa.question_id = pq.id
            )
          ) ORDER BY pq.position
        ) as questions
      FROM polls p
      LEFT JOIN users u ON p.created_by = u.id
      LEFT JOIN poll_questions pq ON p.id = pq.poll_id
      WHERE p.id = $1
      GROUP BY p.id, p.title, p.description, p.is_active, p.is_anonymous, p.allow_multiple_votes, p.end_date, p.share_token, p.created_at, p.updated_at, u.id, u.username
    `;
    const result = await pool.query(query, [id]);
    return result.rows[0] || null;
  }
  static async update(id: number, updates: Partial<IPoll>): Promise<IPoll | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramCount = 1;
    const fieldNameMap: { [key: string]: string } = {
      isActive: 'is_active',
      isAnonymous: 'is_anonymous',
      allowMultipleVotes: 'allow_multiple_votes',
      endDate: 'end_date',
    };
    Object.entries(updates).forEach(([key, value]) => {
      if (
        key !== 'id' &&
        key !== 'created_at' &&
        key !== 'updated_at' &&
        key !== 'options' &&
        key !== 'creator' &&
        key !== 'questions' &&
        value !== undefined
      ) {
        const dbFieldName = fieldNameMap[key] || key;
        fields.push(`${dbFieldName} = $${paramCount}`);
        values.push(value);
        paramCount++;
      }
    });
    if (fields.length === 0) return null;
    values.push(id);
    const query = `
      UPDATE polls 
      SET ${fields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;
    const result = await pool.query(query, values);
    if (result.rows[0]) {
      return await Poll.findById(result.rows[0].id);
    }
    return null;
  }
  static async delete(id: number): Promise<boolean> {
    const query = 'DELETE FROM polls WHERE id = $1';
    const result = await pool.query(query, [id]);
    return (result.rowCount ?? 0) > 0;
  }
  static async findByShareToken(shareToken: string): Promise<IPoll | null> {
    const query = `
      SELECT 
        p.id,
        p.title,
        p.description,
        p.is_active as "isActive",
        p.is_anonymous as "isAnonymous",
        p.allow_multiple_votes as "allowMultipleVotes",
        p.end_date as "endDate",
        p.share_token as "shareToken",
        p.created_at as "createdAt",
        p.updated_at as "updatedAt",
        p.created_by,
        json_build_object(
          'id', u.id,
          'username', u.username
        ) as creator,
        json_agg(
          json_build_object(
            'id', pq.id,
            'question_text', pq.question_text,
            'question_type', pq.question_type,
            'is_required', pq.is_required,
            'position', pq.position,
            'answers', (
              SELECT json_agg(
                json_build_object(
                  'id', pa.id,
                  'answer_text', pa.answer_text,
                  'position', pa.position
                ) ORDER BY pa.position
              )
              FROM poll_answers pa
              WHERE pa.question_id = pq.id
            )
          ) ORDER BY pq.position
        ) as questions
      FROM polls p
      LEFT JOIN users u ON p.created_by = u.id
      LEFT JOIN poll_questions pq ON p.id = pq.poll_id
      WHERE p.share_token = $1
      GROUP BY p.id, p.title, p.description, p.is_active, p.is_anonymous, p.allow_multiple_votes, p.end_date, p.share_token, p.created_at, p.updated_at, u.id, u.username
    `;
    const result = await pool.query(query, [shareToken]);
    return result.rows[0] || null;
  }
  static async incrementVote(answerId: number): Promise<void> {
    console.log('incrementVote is deprecated in new poll structure');
  }
  static async getAnswer(answerId: number): Promise<IPollAnswer | null> {
    const query = 'SELECT * FROM poll_answers WHERE id = $1';
    const result = await pool.query(query, [answerId]);
    return result.rows[0] || null;
  }
  static async answerExistsInQuestion(questionId: number, answerId: number): Promise<boolean> {
    const query = 'SELECT EXISTS(SELECT 1 FROM poll_answers WHERE id = $1 AND question_id = $2)';
    const result = await pool.query(query, [answerId, questionId]);
    return result.rows[0].exists;
  }
}
export default Poll;
