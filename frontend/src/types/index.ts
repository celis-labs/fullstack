export interface User {
  id: string;
  username: string;
  email: string;
  role: 'student' | 'admin';
  createdAt?: string;
}
export interface PollAnswer {
  id: number;
  answer_text: string;
}
export interface PollQuestion {
  id: number;
  question_text: string;
  question_type: 'multiple_choice' | 'text';
  answers?: PollAnswer[];
}
export interface Poll {
  id: number;
  title: string;
  description: string;
  questions: PollQuestion[];
  created_by: number;
  creator?: {
    id: number;
    username: string;
  };
  isActive: boolean;
  isAnonymous: boolean;
  allowMultipleVotes: boolean;
  end_date?: string;
  share_token: string;
  created_at: string;
  updated_at?: string;
}
export interface PollResult {
  poll: {
    id: number;
    title: string;
    description: string;
    isActive: boolean;
    isAnonymous: boolean;
    createdBy: {
      id: number;
      username: string;
    };
    createdAt: string;
    totalVotes: number;
  };
  results: {
    questionId: number;
    questionText: string;
    questionType: string;
    totalVotes: number;
    answers?: {
      answerId: number;
      answerText: string;
      votes: number;
      percentage: string;
    }[];
    textAnswers?: string[];
  }[];
}
export interface LoginData {
  email: string;
  password: string;
}
export interface RegisterData {
  username: string;
  email: string;
  password: string;
  role?: 'student' | 'admin';
}
export interface CreateQuestionData {
  question_text: string;
  question_type: 'multiple_choice' | 'text';
  answers?: string[];
}
export interface CreatePollData {
  title: string;
  description: string;
  questions: CreateQuestionData[];
  isAnonymous?: boolean;
  allowMultipleVotes?: boolean;
  endDate?: string;
}
export interface VoteAnswer {
  questionId: string;
  answerId?: string;
  textAnswer?: string;
}
export interface VoteData {
  answers: VoteAnswer[];
}
export interface AuthResponse {
  message: string;
  token: string;
  user: User;
}
export interface VoterAnswer {
  questionId: number;
  questionText: string;
  questionType: string;
  answerId: number | null;
  answerText: string | null;
  textAnswer: string | null;
}
export interface VoterDetails {
  voterId: string;
  voterType: 'user' | 'anonymous';
  username: string;
  email: string | null;
  voterIp: string;
  votedAt: string;
  answers: VoterAnswer[];
}
export interface PollVotesDetails {
  poll: {
    id: number;
    title: string;
    description: string;
    isAnonymous: boolean;
  };
  statistics: {
    totalVoters: number;
    authenticatedVoters: number;
    anonymousVoters: number;
    totalVotes: number;
  };
  voters: VoterDetails[];
}
