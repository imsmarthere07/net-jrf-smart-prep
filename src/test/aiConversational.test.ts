import { describe, expect, it } from 'vitest';
import { INITIAL_STUDY_MATERIALS, TEST_1_ALL_QUESTIONS } from '../data/test1Questions';
import {
  ChatMessage,
  createNewConversation,
  deriveConversationTitle,
  retrieveRelevantSources,
  sendConversationalMessage,
  StudentLearningContext,
} from '../lib/aiTeacher';
import { ExamAttemptRecord } from '../types';

const BASE_CONTEXT: StudentLearningContext = {
  chosenName: '',
  preferredLanguage: 'hi',
  targetGoal: 'JRF',
  completedTopicsCount: 3,
  weakUnits: ['राजनीतिक सिद्धांत (45%)'],
  pendingTasks: ['Paper 2: जॉन रॉल्स (Justice as Fairness) का अभ्यास करें'],
};

const msg = (role: 'user' | 'assistant', content: string): ChatMessage => ({
  id: `${role}-${Math.random()}`,
  role,
  content,
  createdAt: new Date().toISOString(),
});

async function turn(messages: ChatMessage[], scope: 'general' | 'paper_1' | 'paper_2' = 'general', ctx = BASE_CONTEXT) {
  return sendConversationalMessage({
    messages,
    paperScope: scope,
    studentContext: ctx,
    studyMaterials: INITIAL_STUDY_MATERIALS,
    questions: TEST_1_ALL_QUESTIONS,
  });
}

describe('Conversational AI Tutor — 30+ Multi-Turn & Natural Language Tests', () => {
  // 1-5: Casual Conversation & Normal Life
  it('1. responds naturally to "Hi" without dumping a study schedule', async () => {
    const r = await turn([msg('user', 'Hi')]);
    expect(r.content).toContain('नमस्ते');
    expect(r.content).not.toContain('Original Position');
  });

  it('2. responds naturally to "Hello!"', async () => {
    const r = await turn([msg('user', 'Hello!')]);
    expect(r.content).toContain('नमस्ते');
  });

  it('3. responds naturally to Roman Hindi greeting "Namaste"', async () => {
    const r = await turn([msg('user', 'Namaste')]);
    expect(r.content).toContain('नमस्ते');
  });

  it('4. responds naturally to "Thanks bhai"', async () => {
    const r = await turn([msg('user', 'Thanks bhai')]);
    expect(r.content).toContain('स्वागत');
  });

  it('5. responds empathetically to study stress without forcing MCQs', async () => {
    const r = await turn([msg('user', 'Bahut stress ho raha hai aaj')]);
    expect(r.content).toContain('स्वाभाविक');
  });

  // 6-10: Hinglish / Hindi / English Study Planning & Motivation
  it('6. handles "Aaj kya padhu?" using weak topics and pending tasks', async () => {
    const r = await turn([msg('user', 'Aaj kya padhu?')]);
    expect(r.content).toContain('राजनीतिक सिद्धांत');
    expect(r.content).toContain('लंबित कार्य');
  });

  it('7. handles Hindi "आज क्या पढ़ूँ?"', async () => {
    const r = await turn([msg('user', 'आज क्या पढ़ूँ?')]);
    expect(r.content).toContain('योजना');
  });

  it('8. handles "Thoda motivation do." empathetically', async () => {
    const r = await turn([msg('user', 'Thoda motivation do.')]);
    expect(r.content).toContain('25 मिनट');
  });

  it('9. handles "Time management kaise karu?"', async () => {
    const r = await turn([msg('user', 'Time management kaise karu?')]);
    expect(r.content).toContain('योजना');
  });

  it('10. includes student chosenName only when voluntarily set', async () => {
    const r = await turn([msg('user', 'Hi')], 'general', { ...BASE_CONTEXT, chosenName: 'Aisha' });
    expect(r.content).toContain('Aisha');
  });

  // 11-18: Multi-Turn Political Science Explanation & Follow-Ups
  it('11. explains Rawls theory in structured 8-point format when asked "Rawls ka theory samjhao."', async () => {
    const r = await turn([msg('user', 'Rawls ka theory samjhao.')], 'paper_2');
    expect(r.content).toContain('Original Position');
    expect(r.content).toContain('Veil of Ignorance');
    expect(r.activeTopic).toContain('Rawls');
  });

  it('12. understands follow-up "Ye samjha nahi." without asking to repeat', async () => {
    const history: ChatMessage[] = [
      msg('user', 'Rawls ka theory samjhao.'),
      msg('assistant', 'जॉन रॉल्स का न्याय सिद्धांत... Veil of Ignorance...'),
      msg('user', 'Ye samjha nahi.'),
    ];
    const r = await turn(history, 'paper_2');
    expect(r.content).toContain('केक');
    expect(r.activeTopic).toContain('Rawls');
  });

  it('13. understands follow-up "Aur easy batao."', async () => {
    const history: ChatMessage[] = [
      msg('user', 'Rawls ka theory samjhao.'),
      msg('assistant', 'Veil of Ignorance...'),
      msg('user', 'Aur easy batao.'),
    ];
    const r = await turn(history, 'paper_2');
    expect(r.content).toContain('आसान भाषा');
  });

  it('14. understands follow-up "Make it shorter"', async () => {
    const history: ChatMessage[] = [
      msg('user', 'Rawls ka theory samjhao.'),
      msg('assistant', 'Line 1\nLine 2\nLine 3\nLine 4\nLine 5\nLine 6'),
      msg('user', 'Make it shorter'),
    ];
    const r = await turn(history, 'paper_2');
    expect(r.content).toContain('संक्षिप्त सारांश');
  });

  it('15. understands follow-up "Give another example"', async () => {
    const history: ChatMessage[] = [
      msg('user', 'Rawls ka theory samjhao.'),
      msg('assistant', 'Veil of Ignorance...'),
      msg('user', 'Give another example'),
    ];
    const r = await turn(history, 'paper_2');
    expect(r.content).toContain('उदाहरण');
  });

  it('16. understands follow-up "Iska test lo." from active Rawls context', async () => {
    const history: ChatMessage[] = [
      msg('user', 'Rawls ka theory samjhao.'),
      msg('assistant', 'जॉन रॉल्स का न्याय सिद्धांत...'),
      msg('user', 'Iska test lo.'),
    ];
    const r = await turn(history, 'paper_2');
    expect(r.content).toContain('(A)');
    expect(r.content).toContain('(B)');
  });

  it('17. handles "Mera kal wala topic revise karao."', async () => {
    const r = await turn([msg('user', 'Mera kal wala topic revise karao.')], 'paper_2');
    expect(r.content).toContain('पुनरावृत्ति');
  });

  it('18. handles English "Explain Teaching Aptitude"', async () => {
    const r = await turn([msg('user', 'Explain Teaching Aptitude')], 'paper_1');
    expect(r.content).toContain('Levels of Teaching');
    expect(r.sourcesUsed.length).toBeGreaterThan(0);
  });

  // 19-24: Interactive Learning Tools
  it('19. generates 10 questions when asked "10 difficult questions pucho."', async () => {
    const r = await turn([msg('user', '10 difficult questions pucho.')], 'paper_2');
    expect(r.content).toContain('10 Questions');
  });

  it('20. asks 1 question when asked "Mujhe one-by-one question pucho."', async () => {
    const r = await turn([msg('user', 'Mujhe one-by-one question pucho.')], 'paper_2');
    expect(r.content).toContain('One-by-One Practice Question');
  });

  it('21. generates Markdown flashcards table on "Flashcards banao."', async () => {
    const r = await turn([msg('user', 'Flashcards banao.')], 'paper_2');
    expect(r.content).toContain('| Front (Concept) |');
  });

  it('22. starts mock interview on "Mock interview lo."', async () => {
    const r = await turn([msg('user', 'Mock interview lo.')], 'paper_2');
    expect(r.content).toContain('Mock Interview');
  });

  it('23. runs PYQ practice on "PYQ practice karao."', async () => {
    const r = await turn([msg('user', 'PYQ practice karao.')], 'paper_1');
    expect(r.content).toContain('(A)');
  });

  it('24. handles "Is chapter ka short revision karao."', async () => {
    const r = await turn([msg('user', 'Is chapter ka short revision karao.')], 'paper_1');
    expect(r.content).toContain('पुनरावृत्ति');
  });

  // 25-28: Source-Based Answering & Exam Mistake Analysis
  it('25. retrieves uploaded study materials for source-grounded answers', () => {
    const res = retrieveRelevantSources('SWAYAM Teaching', 'paper_1', INITIAL_STUDY_MATERIALS);
    expect(res.sourceLabels.length).toBeGreaterThan(0);
    expect(res.contextText).toContain('Reflective Level');
  });

  it('26. answers uploaded note question with source attribution', async () => {
    const r = await turn([msg('user', 'Kesavananda Bharati 1973 samjhao')], 'paper_2');
    expect(r.sourcesUsed.length).toBeGreaterThan(0);
    expect(r.content).toContain('केशवानंद भारती');
  });

  it('27. explains student mistake when "Mera answer galat kyu hai?" with real attempt', async () => {
    const q1 = TEST_1_ALL_QUESTIONS[0];
    const wrongAttempt: ExamAttemptRecord = {
      id: 'att-err',
      examId: 'exam-test1-paper1',
      examTitle: 'Test 1 Paper 1',
      mode: 'paper_1_practice',
      studentId: 's1',
      startedAt: '',
      serverDeadlineAt: '',
      submittedAt: '',
      status: 'submitted',
      proctoringConsentAt: null,
      responses: { [q1.id]: { questionId: q1.id, selectedOption: 'A', status: 'answered' } },
      timeLogs: {},
      proctoringEvents: [],
      obtainedMarks: 0,
      totalMarks: 100,
      correctCount: 0,
      incorrectCount: 1,
      unattemptedCount: 49,
      accuracyPct: 0,
      activeTimeSeconds: 20,
    };
    const r = await turn([msg('user', 'Mera answer galat kyu hai?')], 'paper_1', {
      ...BASE_CONTEXT,
      latestAttempt: wrongAttempt,
    });
    expect(r.content).toContain('आपका उत्तर:** (A)');
    expect(r.content).toContain(`(${q1.correctOption})`);
  });

  it('28. never fabricates an attempt when student has not taken a test', async () => {
    const r = await turn([msg('user', 'Mera answer galat kyu hai?')]);
    expect(r.content).toContain('सबमिट किया हुआ टेस्ट रिकॉर्ड उपलब्ध नहीं');
  });

  // 29-31: Ambiguity Clarification, Session Helpers & Privacy
  it('29. asks short clarification when message is ambiguous', async () => {
    const r = await turn([msg('user', 'xyzabc123')]);
    expect(r.content).toContain('स्पष्ट');
    expect(r.openaiConfigured).toBe(false);
  });

  it('30. creates conversation sessions and derives clean titles', () => {
    const s = createNewConversation('paper_2');
    expect(s.title).toBe('New Chat');
    expect(deriveConversationTitle('Rawls ka theory samjhao please')).toBe('Rawls ka theory samjhao please');
  });

  it('31. handles typo-tolerant Hindi/Hinglish "berlin ka liberty" lookup', async () => {
    const r = await turn([msg('user', 'Q51 Berlin liberty')], 'paper_2');
    expect(r.content).toContain('बर्लिन');
  });
});
