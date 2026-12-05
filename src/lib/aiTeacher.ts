import { ALL_SYLLABUS_UNITS, PAPER_1_UNITS, PAPER_2_UNITS } from '../data/syllabus';
import { TEST_1_ALL_QUESTIONS } from '../data/test1Questions';
import {
  ExamAttemptRecord,
  ExamQuestion,
  PaperType,
  PreferredLanguage,
  StudyMaterial,
  StudyTask,
} from '../types';
import { isSupabaseConfigured, supabase } from './supabase';

export type PaperScope = 'general' | PaperType;

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  provider?: 'openai' | 'local_conversational';
  model?: string;
  sourcesUsed?: string[];
}

export interface ConversationSession {
  id: string;
  title: string;
  paperScope: PaperScope;
  messages: ChatMessage[];
  activeTopic?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentLearningContext {
  chosenName: string;
  preferredLanguage: PreferredLanguage;
  targetGoal: string;
  completedTopicsCount: number;
  weakUnits: string[];
  pendingTasks: string[];
  latestAttempt?: ExamAttemptRecord;
}

export interface ConversationalReply {
  content: string;
  provider: 'openai' | 'local_conversational';
  model?: string;
  sourcesUsed: string[];
  activeTopic?: string;
  openaiConfigured: boolean;
}

const CONV_STORAGE_PREFIX = 'netjrf_ai_conversations_';

export function loadConversations(studentId: string): ConversationSession[] {
  try {
    const raw = localStorage.getItem(`${CONV_STORAGE_PREFIX}${studentId}`);
    return raw ? (JSON.parse(raw) as ConversationSession[]) : [];
  } catch {
    return [];
  }
}

export function saveConversations(studentId: string, sessions: ConversationSession[]): void {
  try {
    localStorage.setItem(`${CONV_STORAGE_PREFIX}${studentId}`, JSON.stringify(sessions));
  } catch {
    // ignore quota error
  }
}

export function createNewConversation(paperScope: PaperScope = 'general'): ConversationSession {
  const now = new Date().toISOString();
  return {
    id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'New Chat',
    paperScope,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function deriveConversationTitle(firstUserMessage: string): string {
  const cleaned = firstUserMessage.replace(/\s+/g, ' ').trim();
  return cleaned.length > 42 ? `${cleaned.slice(0, 42)}...` : cleaned || 'New Chat';
}

export function retrieveRelevantSources(
  query: string,
  paperScope: PaperScope,
  studyMaterials: StudyMaterial[],
  questions: ExamQuestion[] = TEST_1_ALL_QUESTIONS
): { contextText: string; sourceLabels: string[] } {
  const qLower = query.toLowerCase();
  const tokens = qLower.split(/\s+/).filter((t) => t.length >= 3);

  const scopedMaterials = studyMaterials.filter(
    (m) => !m.isArchived && (paperScope === 'general' || m.paperType === paperScope)
  );
  const matchedMaterials = scopedMaterials
    .filter((m) => {
      const hay = `${m.title} ${m.description} ${m.topicTitle} ${m.contentHi}`.toLowerCase();
      return tokens.some((t) => hay.includes(t));
    })
    .slice(0, 2);

  const scopedQuestions = questions.filter(
    (q) => q.isPublished && (paperScope === 'general' || q.paperType === paperScope)
  );
  const matchedQuestions = scopedQuestions
    .filter((q) => {
      if (qLower.includes(`q${q.questionNumber}`) || qLower.includes(`प्रश्न ${q.questionNumber}`)) {
        return true;
      }
      const hay = `${q.questionTextHi} ${q.unitTitleHi} ${q.explanationHi}`.toLowerCase();
      return tokens.some((t) => hay.includes(t));
    })
    .slice(0, 3);

  const sourceLabels: string[] = [];
  const parts: string[] = [];

  for (const m of matchedMaterials) {
    const label = `Uploaded Note: ${m.title} (${m.paperType === 'paper_1' ? 'Paper 1' : 'Paper 2'} Unit ${m.unitNumber})`;
    sourceLabels.push(label);
    parts.push(`[${label}]\n${m.contentHi}`);
  }

  for (const q of matchedQuestions) {
    const label = `Test 1 Q${q.questionNumber} (Page ${q.sourcePage}, ${q.unitTitleHi})`;
    sourceLabels.push(label);
    parts.push(
      `[${label}]\nQuestion: ${q.questionTextHi}\nAnswer: (${q.correctOption})\nExplanation: ${q.explanationHi}`
    );
  }

  return { contextText: parts.join('\n\n'), sourceLabels };
}

function inferActiveTopic(messages: ChatMessage[], currentActive?: string): string | undefined {
  for (let i = messages.length - 1; i >= 0; i--) {
    const text = messages[i].content.toLowerCase();
    if (text.includes('rawls') || text.includes('रॉल्स')) return 'John Rawls (Theory of Justice)';
    if (text.includes('berlin') || text.includes('बर्लिन')) return 'Isaiah Berlin (Two Concepts of Liberty)';
    if (text.includes('kautilya') || text.includes('कौटिल्य') || text.includes('saptanga')) return 'Kautilya (Saptanga Theory)';
    if (text.includes('swayam') || text.includes('स्वयं')) return 'SWAYAM & Teaching Aptitude';
    if (text.includes('gramsci') || text.includes('ग्राम्शी') || text.includes('hegemony')) return 'Antonio Gramsci (Hegemony)';
    if (text.includes('marx') || text.includes('मार्क्स')) return 'Karl Marx (Alienation & Historical Materialism)';
    if (text.includes('plato') || text.includes('प्लेटो')) return 'Plato (Republic & Justice)';
    if (text.includes('aristotle') || text.includes('अरस्तू')) return 'Aristotle (Polity & State)';
    if (text.includes('teaching') || text.includes('शिक्षण')) return 'Teaching Aptitude';
    if (text.includes('research') || text.includes('अनुसंधान') || text.includes('type i') || text.includes('sampling')) {
      return 'Research Aptitude';
    }
    if (text.includes('constitution') || text.includes('संविधान') || text.includes('article') || text.includes('अनुच्छेद')) {
      return 'Political Institutions in India';
    }
  }
  return currentActive;
}

export async function sendConversationalMessage(params: {
  messages: ChatMessage[];
  paperScope: PaperScope;
  studentContext: StudentLearningContext;
  studyMaterials: StudyMaterial[];
  questions?: ExamQuestion[];
  studyTasks?: StudyTask[];
  activeTopic?: string;
  signal?: AbortSignal;
}): Promise<ConversationalReply> {
  const {
    messages,
    paperScope,
    studentContext,
    studyMaterials,
    questions = TEST_1_ALL_QUESTIONS,
    activeTopic: prevTopic,
  } = params;

  const latestUserMsg = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const activeTopic = inferActiveTopic(messages, prevTopic);
  const { contextText, sourceLabels } = retrieveRelevantSources(
    `${latestUserMsg} ${activeTopic || ''}`,
    paperScope,
    studyMaterials,
    questions
  );

  // 1. Try secure Supabase Edge Function (OpenAI API) with fast fallback timeout
  if (isSupabaseConfigured && supabase) {
    try {
      const invokePromise = supabase.functions.invoke('ai-teacher', {
        body: {
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
          paperScope,
          language: studentContext.preferredLanguage,
          studentContext: {
            chosenName: studentContext.chosenName || undefined,
            targetGoal: studentContext.targetGoal,
            completedTopicsCount: studentContext.completedTopicsCount,
            weakUnits: studentContext.weakUnits,
            pendingTasks: studentContext.pendingTasks,
            latestScore: studentContext.latestAttempt
              ? `${studentContext.latestAttempt.obtainedMarks}/${studentContext.latestAttempt.totalMarks} (${studentContext.latestAttempt.accuracyPct}%)`
              : undefined,
          },
          retrievedSources: contextText,
          stream: false,
        },
      });
      const timeoutPromise = new Promise<{ data: null; error: Error }>((resolve) =>
        setTimeout(() => resolve({ data: null, error: new Error('Edge function timeout') }), 2500)
      );
      const { data, error } = await Promise.race([invokePromise, timeoutPromise]);

      if (!error && data?.reply && !data?.fallback) {
        return {
          content: data.reply,
          provider: 'openai',
          model: data.model,
          sourcesUsed: sourceLabels,
          activeTopic,
          openaiConfigured: true,
        };
      }
    } catch {
      // Gracefully fall through to local multi-turn conversational tutor
    }
  }

  // 2. Context-Aware Multi-Turn Conversational Tutor (when OpenAI key is not yet connected)
  return buildLocalConversationalReply({
    latestUserMsg,
    messages,
    paperScope,
    studentContext,
    questions,
    activeTopic,
    sourceLabels,
    contextText,
  });
}

function buildLocalConversationalReply(params: {
  latestUserMsg: string;
  messages: ChatMessage[];
  paperScope: PaperScope;
  studentContext: StudentLearningContext;
  questions: ExamQuestion[];
  activeTopic?: string;
  sourceLabels: string[];
  contextText: string;
}): ConversationalReply {
  const {
    latestUserMsg,
    messages,
    paperScope,
    studentContext,
    questions,
    activeTopic,
    sourceLabels,
  } = params;

  const q = latestUserMsg.trim().toLowerCase();
  const namePrefix = studentContext.chosenName ? `${studentContext.chosenName}, ` : '';
  const prevAssistant = [...messages].reverse().find((m) => m.role === 'assistant')?.content || '';

  // A. Casual Greetings & Thanks (Never force Political Science!)
  if (/^(hi+|hello+|hey+|namaste|नमस्ते|assalamu alaikum|salam|good morning|good evening)[!. ]*$/i.test(q)) {
    return {
      content: `Hii ${namePrefix}मैं ठीक हूँ! बताइए, आज हम किस विषय पर बात करें या किस टॉपिक की तैयारी शुरू करें?`,
      provider: 'local_conversational',
      sourcesUsed: [],
      activeTopic,
      openaiConfigured: false,
    };
  }

  if (/(thank|thanks|shukriya|dhanyawad|शुक्रिया|धन्यवाद)/i.test(q)) {
    return {
      content: `आपका स्वागत है ${namePrefix}! जब भी कोई सवाल हो या अभ्यास करना हो, बेझिझक पूछिए।`,
      provider: 'local_conversational',
      sourcesUsed: [],
      activeTopic,
      openaiConfigured: false,
    };
  }

  // B. Stress, Motivation, Time Management, Normal Life Conversation
  if (/(stress|tired|thak|dar lag|anxiety|demotivat|motivation|thoda motivation)/i.test(q)) {
    const scoreNote = studentContext.latestAttempt
      ? `आपका पिछला टेस्ट स्कोर ${studentContext.latestAttempt.obtainedMarks}/${studentContext.latestAttempt.totalMarks} (${studentContext.latestAttempt.accuracyPct}% सटीकता) रहा है—यह दिखाता है कि आप लगातार आगे बढ़ रहे हैं।`
      : 'हर बड़ा लक्ष्य छोटे-छोटे दैनिक कदमों से ही हासिल होता है।';
    return {
      content: `${namePrefix}तैयारी के दौरान थोड़ा दबाव महसूस होना बिल्कुल स्वाभाविक है। ${scoreNote}\n\nआज बस 25 मिनट का एक छोटा लक्ष्य रखें, एक कॉपी-पेन लें और केवल एक टॉपिक शांति से पढ़ें। अगर चाहें तो मैं आज के लिए एक हल्का 30-मिनट का प्लान बना दूँ?`,
      provider: 'local_conversational',
      sourcesUsed: [],
      activeTopic,
      openaiConfigured: false,
    };
  }

  if (/(time management|routine|productivity|schedule|aaj kya padhu|आज क्या पढ़ूँ|kya padhu)/i.test(q)) {
    const weakNote =
      studentContext.weakUnits.length > 0
        ? `\n• **प्राथमिकता (Weak Topics):** ${studentContext.weakUnits.slice(0, 2).join(', ')}`
        : '';
    const taskNote =
      studentContext.pendingTasks.length > 0
        ? `\n• **लंबित कार्य (Pending Task):** ${studentContext.pendingTasks[0]}`
        : '\n• **सुझाव:** Paper 1 की 1 इकाई (जैसे Teaching Aptitude) और Paper 2 की 1 मुख्य इकाई (जैसे Political Theory) से शुरुआत करें।';

    return {
      content: `आज के लिए एक व्यावहारिक अध्ययन योजना:${weakNote}${taskNote}\n• **अभ्यास:** पढ़ाई के बाद 15–20 PYQs/MCQs हल करें।\n\nबताइए, क्या हम इनमें से किसी एक टॉपिक से अभी शुरुआत करें?`,
      provider: 'local_conversational',
      sourcesUsed: [],
      activeTopic,
      openaiConfigured: false,
    };
  }

  // C. Follow-up: "Ye samjha nahi" / "Aur easy batao" / "Make it shorter" / "Another example" / "Continue"
  if (/(samjha nahi|samajh nahi|samjhao fir|aur easy|simpler|simple words|easy batao|again)/i.test(q)) {
    const topicLabel = activeTopic || 'पिछला टॉपिक';
    if (topicLabel.includes('Rawls')) {
      return {
        content: `कोई बात नहीं ${namePrefix}—इसे बिल्कुल आसान भाषा में समझते हैं:\n\nमान लीजिए आप और आपका दोस्त एक केक बाँट रहे हैं, लेकिन किसी को नहीं पता कि किसे कौन-सा टुकड़ा मिलेगा। तो आप सबसे न्यायपूर्ण नियम बनाएँगे—एक काटेगा और दूसरा पहले चुनेगा!\n\nयही **जॉन रॉल्स (John Rawls)** का **Veil of Ignorance (अज्ञानता का आवरण)** है: जब हमें यह न पता हो कि समाज में हम अमीर होंगे या गरीब, तब हम ऐसे नियम चुनते हैं जो सबसे कमजोर व्यक्ति के लिए भी न्यायपूर्ण हों। अब बताइए, क्या यह उदाहरण स्पष्ट हुआ?`,
        provider: 'local_conversational',
        sourcesUsed: [],
        activeTopic: 'John Rawls (Theory of Justice)',
        openaiConfigured: false,
      };
    }
    if (prevAssistant) {
      return {
        content: `आइए **${topicLabel}** को और सरल शब्दों में समझते हैं:\n\n1. मुख्य विचार: इसका उद्देश्य यह समझना है कि विषय का मूल सिद्धांत वास्तविक जीवन या परीक्षा में कैसे लागू होता है।\n2. सरल उदाहरण: इसे छोटे बिंदुओं में याद रखें—परिभाषा, मुख्य विचारक/अनुच्छेद, और परीक्षा में पूछा जाने वाला अंतर।\n\nक्या आप चाहते हैं कि मैं इस पर 1 छोटा MCQ पूछूँ ताकि यह पक्का हो जाए?`,
        provider: 'local_conversational',
        sourcesUsed: [],
        activeTopic,
        openaiConfigured: false,
      };
    }
  }

  if (/(make it shorter|short me|chhota|brief|sankshipt)/i.test(q) && prevAssistant) {
    const shortLines = prevAssistant
      .split('\n')
      .filter((l) => l.trim().length > 0)
      .slice(0, 4)
      .join('\n');
    return {
      content: `**संक्षिप्त सारांश (${activeTopic || 'Summary'}):**\n${shortLines}`,
      provider: 'local_conversational',
      sourcesUsed: [],
      activeTopic,
      openaiConfigured: false,
    };
  }

  if (/(another example|ek aur example|udaharana|उदाहरण)/i.test(q)) {
    return {
      content: `**एक और व्यावहारिक उदाहरण (${activeTopic || 'Concept'}):**\nकक्षा या शासन व्यवस्था में कल्पना कीजिए कि नियम बनाते समय किसी को अपनी जाति, आय या पद का पता नहीं है—तब हर कोई समान अवसर और न्यूनतम सुरक्षा की माँग करेगा। यही अवधारणा UGC NET के कथन-कारण प्रश्नों में पूछी जाती है।`,
      provider: 'local_conversational',
      sourcesUsed: [],
      activeTopic,
      openaiConfigured: false,
    };
  }

  // D. "Mera answer galat kyu hai?" (Inspect actual latest exam mistakes)
  if (/(answer galat|galat kyu|wrong|mistake|galti)/i.test(q)) {
    const att = studentContext.latestAttempt;
    if (!att) {
      return {
        content:
          'अभी आपका कोई सबमिट किया हुआ टेस्ट रिकॉर्ड उपलब्ध नहीं है। आप Mock Tests में कोई भी टेस्ट हल करें या यहाँ प्रश्न संख्या (जैसे Q52) लिखें—मैं तुरंत बताऊँगा कि आपका उत्तर गलत क्यों था।',
        provider: 'local_conversational',
        sourcesUsed: [],
        activeTopic,
        openaiConfigured: false,
      };
    }
    const firstWrong = questions.find((item) => {
      const r = att.responses[item.id];
      return r?.selectedOption && r.selectedOption !== item.correctOption;
    });
    if (firstWrong) {
      const picked = att.responses[firstWrong.id]?.selectedOption;
      return {
        content: `आपके हालिया टेस्ट (**${att.examTitle}**) में गलत हुआ एक प्रश्न:\n\n• **प्रश्न ${firstWrong.questionNumber}:** ${firstWrong.questionTextHi}\n• **आपका उत्तर:** (${picked})\n• **सत्यापित सही उत्तर:** (${firstWrong.correctOption})\n• **कारण/व्याख्या:** ${firstWrong.explanationHi}`,
        provider: 'local_conversational',
        sourcesUsed: [`Test 1 Q${firstWrong.questionNumber} (Page ${firstWrong.sourcePage})`],
        activeTopic: firstWrong.unitTitleHi,
        openaiConfigured: false,
      };
    }
  }

  // E. Interactive Learning Tools: MCQ Test, 10 difficult Qs, One-by-one, Flashcards, Revision, Mock Interview
  if (/(test lo|mcq|question pucho|10 difficult|one-by-one|pyq practice)/i.test(q)) {
    const count = q.includes('10') ? 10 : q.includes('one-by-one') ? 1 : 3;
    const topicFilter = activeTopic?.toLowerCase().split(' ')[0] || '';
    const pool = questions.filter(
      (item) =>
        (paperScope === 'general' || item.paperType === paperScope) &&
        (!topicFilter ||
          item.questionTextHi.toLowerCase().includes(topicFilter) ||
          item.unitTitleHi.toLowerCase().includes(topicFilter))
    );
    const chosen = (pool.length > 0 ? pool : questions).slice(0, count);
    const quizText = chosen
      .map(
        (item, idx) =>
          `**${idx + 1}. (Q${item.questionNumber} • ${item.unitTitleHi})** ${item.questionTextHi}\n` +
          item.options.map((o) => `(${o.label}) ${o.textHi}`).join('\n')
      )
      .join('\n\n');

    return {
      content: `${count === 1 ? '**One-by-One Practice Question:**' : `**Interactive Quiz (${chosen.length} Questions):**`}\n\n${quizText}\n\nअपना उत्तर (जैसे A, B, C या D) लिखें—मैं उसकी जाँच करके सही और गलत दोनों विकल्प समझाऊँगा।`,
      provider: 'local_conversational',
      sourcesUsed: chosen.map((c) => `Test 1 Q${c.questionNumber}`),
      activeTopic,
      openaiConfigured: false,
    };
  }

  if (/(flashcard|फ़्लैशकार्ड)/i.test(q)) {
    return {
      content: `**Flashcards (${activeTopic || 'Political Science Key Concepts'}):**\n\n| Front (Concept) | Back (Key Fact for UGC NET) |\n| :--- | :--- |\n| Veil of Ignorance | John Rawls (*A Theory of Justice*, 1971) — निष्पक्ष न्याय के लिए विचार-प्रयोग |\n| Two Concepts of Liberty | Isaiah Berlin (1958) — Negative vs Positive Liberty |\n| Hegemony | Antonio Gramsci — नागरिक समाज में वैचारिक व सांस्कृतिक सहमति |\n| Saptanga Theory | कौटिल्य का अर्थशास्त्र — स्वामी, अमात्य, जनपद, दुर्ग, कोष, दंड, मित्र |`,
      provider: 'local_conversational',
      sourcesUsed: [],
      activeTopic,
      openaiConfigured: false,
    };
  }

  if (/(mock interview|interview)/i.test(q)) {
    return {
      content: `**JRF / Assistant Professor Mock Interview (Question 1):**\n\n"आप जॉन रॉल्स के 'अज्ञानता के आवरण' (Veil of Ignorance) को भारत की समकालीन कल्याणकारी नीतियों (जैसे आरक्षण या मनरेगा) से कैसे जोड़कर देखते हैं?"\n\nअपना उत्तर 3–4 वाक्यों में लिखें, फिर मैं उस पर फीडबैक और अगला प्रश्न दूँगा।`,
      provider: 'local_conversational',
      sourcesUsed: [],
      activeTopic: 'John Rawls (Theory of Justice)',
      openaiConfigured: false,
    };
  }

  if (/(kal wala|revise|revision|पुनरावृत्ति)/i.test(q)) {
    const unitPool = paperScope === 'paper_1' ? PAPER_1_UNITS : PAPER_2_UNITS;
    const u = unitPool[0];
    return {
      content: `**त्वरित पुनरावृत्ति (${activeTopic || u.titleHi}):**\n${u.topics
        .map((t) => `• **${t.titleHi} (${t.titleEn}):** ${t.keyConceptsHi}`)
        .join('\n')}\n\nबताइए, क्या अब इस पर आधारित एक छोटा अभ्यास प्रश्न करें?`,
      provider: 'local_conversational',
      sourcesUsed: [],
      activeTopic: u.titleEn,
      openaiConfigured: false,
    };
  }

  // F. Structured JRF Explanation for John Rawls (and other key thinkers/units)
  if (q.includes('rawls') || q.includes('रॉल्स')) {
    return {
      content: `**जॉन रॉल्स का न्याय सिद्धांत (John Rawls' Theory of Justice)**

1. **परिचय (Introduction):** जॉन रॉल्स 20वीं सदी के प्रमुख अमेरिकी राजनीतिक दार्शनिक थे।
2. **Theory of Justice (1971):** उन्होंने उपयोगितावाद (Utilitarianism) की आलोचना करते हुए न्याय को **"निष्पक्षता के रूप में न्याय" (Justice as Fairness)** कहा।
3. **Original Position (मूल स्थिति):** एक काल्पनिक प्रारंभिक अवस्था जहाँ सभी व्यक्ति समान और तार्किक होते हैं।
4. **Veil of Ignorance (अज्ञानता का आवरण):** व्यक्ति को अपनी जाति, वर्ग, संपत्ति, बुद्धि या लिंग का ज्ञान नहीं होता, जिससे वह पक्षपात रहित नियम चुनता है।
5. **Two Principles of Justice (न्याय के दो सिद्धांत):**
   - *पहला (Equal Liberty):* सभी को समान बुनियादी स्वतंत्रताएँ मिलें।
   - *दूसरा (Difference Principle):* सामाजिक-आर्थिक असमानताएँ तभी स्वीकार्य हैं जब वे सबसे वंचित वर्ग (Least Advantaged) को अधिकतम लाभ पहुँचाएँ।
6. **सरल उदाहरण:** दो बच्चों द्वारा केक बाँटना—एक काटे और दूसरा पहले चुने।
7. **UGC NET परीक्षा महत्व:** इससे मिलान (Match), अभिकथन-कारण (Assertion-Reason) और पुस्तक क्रम के प्रश्न आते हैं।
8. **त्वरित MCQ:**
   *मूल स्थिति और अज्ञानता के आवरण की अवधारणा किसने दी?* (A) नॉज़िक (B) जॉन रॉल्स (C) सैंडेल (D) ड्वॉर्किन`,
      provider: 'local_conversational',
      sourcesUsed: sourceLabels,
      activeTopic: 'John Rawls (Theory of Justice)',
      openaiConfigured: false,
    };
  }

  // G. Direct Q# or Uploaded Source / Syllabus Lookup
  if (params.contextText) {
    return {
      content: `**सत्यापित स्रोत पर आधारित उत्तर (${sourceLabels.join(' | ')}):**\n\n${params.contextText}\n\nयदि आप चाहें तो मैं इसे और सरल शब्दों में समझाऊँ या इस पर आधारित एक अभ्यास प्रश्न पूछूँ?`,
      provider: 'local_conversational',
      sourcesUsed: sourceLabels,
      activeTopic,
      openaiConfigured: false,
    };
  }

  const matchedUnit = ALL_SYLLABUS_UNITS.find(
    (u) =>
      q.includes(u.titleEn.toLowerCase()) ||
      q.includes(u.titleHi.toLowerCase()) ||
      u.topics.some((t) => q.includes(t.titleEn.toLowerCase()))
  );
  if (matchedUnit) {
    return {
      content: `**${matchedUnit.titleHi} (${matchedUnit.titleEn}):**\n${matchedUnit.overviewHi}\n\n${matchedUnit.topics
        .map((t) => `• **${t.titleHi}:** ${t.keyConceptsHi}`)
        .join('\n')}`,
      provider: 'local_conversational',
      sourcesUsed: [`Syllabus Unit ${matchedUnit.unitNumber}: ${matchedUnit.titleEn}`],
      activeTopic: matchedUnit.titleEn,
      openaiConfigured: false,
    };
  }

  // H. Honest Ambiguity / Clarification (Never dumps generic syllabus wall)
  return {
    content: `${namePrefix}क्या आप थोड़ा स्पष्ट करेंगे कि आप किस बारे में बात करना चाहते हैं—**UGC NET का कोई टॉपिक**, **Test का कोई प्रश्न**, या **अध्ययन योजना / सामान्य चर्चा**? (पूर्ण ChatGPT-स्तरीय OpenAI उत्तरों के लिए Supabase Edge Function में \`OPENAI_API_KEY\` सेट किया जा सकता है।)`,
    provider: 'local_conversational',
    sourcesUsed: [],
    activeTopic,
    openaiConfigured: false,
  };
}
