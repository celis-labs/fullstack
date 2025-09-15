
DROP TABLE IF EXISTS votes CASCADE;
DROP TABLE IF EXISTS poll_answers CASCADE;
DROP TABLE IF EXISTS poll_questions CASCADE;
DROP TABLE IF EXISTS polls CASCADE;
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) DEFAULT 'student' CHECK (role IN ('student', 'admin')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);

CREATE TABLE polls (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    is_active BOOLEAN DEFAULT TRUE,
    is_anonymous BOOLEAN DEFAULT TRUE,
    allow_multiple_votes BOOLEAN DEFAULT FALSE,
    is_archived BOOLEAN DEFAULT FALSE,
    end_date TIMESTAMP,
    share_token VARCHAR(255) UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_polls_active ON polls(is_active, created_at DESC);
CREATE INDEX idx_polls_archived ON polls(is_archived);
CREATE INDEX idx_polls_created_by ON polls(created_by);
CREATE INDEX idx_polls_share_token ON polls(share_token);

CREATE TABLE poll_questions (
    id SERIAL PRIMARY KEY,
    poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    question_type VARCHAR(50) DEFAULT 'single_choice' CHECK (question_type IN ('single_choice', 'multiple_choice', 'text')),
    is_required BOOLEAN DEFAULT TRUE,
    position INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_poll_questions_poll_id ON poll_questions(poll_id);

CREATE TABLE poll_answers (
    id SERIAL PRIMARY KEY,
    question_id INTEGER NOT NULL REFERENCES poll_questions(id) ON DELETE CASCADE,
    answer_text VARCHAR(500) NOT NULL,
    position INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_poll_answers_question_id ON poll_answers(question_id);

CREATE TABLE votes (
    id SERIAL PRIMARY KEY,
    poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL REFERENCES poll_questions(id) ON DELETE CASCADE,
    answer_id INTEGER REFERENCES poll_answers(id) ON DELETE CASCADE,
    text_answer TEXT,
    session_id VARCHAR(255),  -- Для анонимных пользователей
    voter_ip VARCHAR(45),      -- IP адрес для дополнительной защиты
    voted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_votes_poll_user ON votes(poll_id, user_id);
CREATE INDEX idx_votes_poll_session ON votes(poll_id, session_id);
CREATE INDEX idx_votes_question ON votes(question_id);
CREATE INDEX idx_votes_answer ON votes(answer_id);

CREATE UNIQUE INDEX idx_votes_unique_user ON votes(poll_id, user_id, question_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX idx_votes_unique_session ON votes(poll_id, session_id, question_id) WHERE session_id IS NOT NULL;

CREATE OR REPLACE FUNCTION generate_share_token()
RETURNS VARCHAR(255) AS $$
DECLARE
    token VARCHAR(255);
    done BOOL := FALSE;
BEGIN
    WHILE NOT done LOOP
        token := encode(gen_random_bytes(16), 'hex');
        done := NOT EXISTS (SELECT 1 FROM polls WHERE share_token = token);
    END LOOP;
    RETURN token;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_polls_updated_at 
    BEFORE UPDATE ON polls 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE FUNCTION set_share_token()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.share_token IS NULL THEN
        NEW.share_token := generate_share_token();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_polls_share_token
    BEFORE INSERT ON polls
    FOR EACH ROW
    EXECUTE FUNCTION set_share_token();

INSERT INTO users (username, email, password_hash, role) VALUES
('admin', 'admin@example.com', '$2a$10$xQHJZ5yKz5xXxXxXxXxXxeXxXxXxXxXxXxXxXxXxXxXxXxXxXx', 'admin'),
('student1', 'student1@example.com', '$2a$10$xQHJZ5yKz5xXxXxXxXxXxeXxXxXxXxXxXxXxXxXxXxXxXxXxXx', 'student'),
('student2', 'student2@example.com', '$2a$10$xQHJZ5yKz5xXxXxXxXxXxeXxXxXxXxXxXxXxXxXxXxXxXxXxXx', 'student');

INSERT INTO polls (title, description, created_by, is_active, is_anonymous) VALUES
('Анкета студента', 'Пожалуйста, ответьте на вопросы анкеты', 1, true, true);

INSERT INTO poll_questions (poll_id, question_text, question_type, position) VALUES
(1, 'Какой ваш факультет?', 'single_choice', 1),
(1, 'Какие предметы вам нравятся? (выберите несколько)', 'multiple_choice', 2),
(1, 'Ваш средний балл?', 'single_choice', 3),
(1, 'Комментарии или пожелания', 'text', 4);

INSERT INTO poll_answers (question_id, answer_text, position) VALUES
(1, 'Информационные технологии', 1),
(1, 'Экономика', 2),
(1, 'Юриспруденция', 3),
(1, 'Медицина', 4),
(2, 'Математика', 1),
(2, 'Программирование', 2),
(2, 'Английский язык', 3),
(2, 'Физика', 4),
(2, 'История', 5),
(3, '4.0 - 5.0', 1),
(3, '3.0 - 3.9', 2),
(3, '2.0 - 2.9', 3),
(3, 'Ниже 2.0', 4);

COMMENT ON TABLE users IS 'Таблица пользователей системы';
COMMENT ON TABLE polls IS 'Таблица опросов';
COMMENT ON TABLE poll_questions IS 'Таблица вопросов в опросах';
COMMENT ON TABLE poll_answers IS 'Таблица вариантов ответов для вопросов';
COMMENT ON TABLE votes IS 'Таблица голосов пользователей';
