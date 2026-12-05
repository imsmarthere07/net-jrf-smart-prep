import { PAPER_1_UNITS, PAPER_2_UNITS } from '../data/syllabus';
import { TEST_1_ALL_QUESTIONS } from '../data/test1Questions';
import { PaperType, PreferredLanguage } from '../types';
import { supabase } from './supabase';

export interface AITeacherResponse {
  answer: string;
  source: 'verified_local' | 'edge_ai';
  referencedUnits: string[];
  disclaimer?: string;
}

export async function askAITeacher(params: {
  prompt: string;
  paperType: PaperType;
  language: PreferredLanguage;
  weakUnits?: string[];
}): Promise<AITeacherResponse> {
  const { prompt, paperType, language, weakUnits = [] } = params;
  const units = paperType === 'paper_1' ? PAPER_1_UNITS : PAPER_2_UNITS;
  const questions = TEST_1_ALL_QUESTIONS.filter((q) => q.paperType === paperType);

  // Build verified local context strictly isolated to the chosen paper
  const qLower = prompt.toLowerCase();
  const matchedQuestions = questions
    .filter(
      (q) =>
        q.questionTextHi.toLowerCase().includes(qLower) ||
        q.unitTitleHi.toLowerCase().includes(qLower) ||
        q.explanationHi.toLowerCase().includes(qLower) ||
        qLower.includes(`q${q.questionNumber}`) ||
        qLower.includes(`प्रश्न ${q.questionNumber}`)
    )
    .slice(0, 3);

  const matchedUnits = units.filter(
    (u) =>
      qLower.includes(u.titleEn.toLowerCase()) ||
      qLower.includes(u.titleHi.toLowerCase()) ||
      u.topics.some(
        (t) =>
          qLower.includes(t.titleEn.toLowerCase()) ||
          t.subtopics.some((s) => qLower.includes(s.toLowerCase().split(' ')[0]))
      )
  );

  // Try optional Supabase Edge Function if configured
  if (supabase) {
    try {
      const contextLines = [
        ...matchedUnits.map((u) => `Unit ${u.unitNumber} (${u.titleEn} / ${u.titleHi}): ${u.overviewHi}`),
        ...matchedQuestions.map(
          (q) =>
            `Q${q.questionNumber}: ${q.questionTextHi}\nVerified Answer: (${q.correctOption})\nExplanation: ${q.explanationHi}`
        ),
      ].join('\n\n');

      const { data, error } = await supabase.functions.invoke('ai-teacher', {
        body: { prompt, paperType, language, context: contextLines },
      });
      if (!error && data?.reply && !data?.fallback) {
        return {
          answer: data.reply,
          source: 'edge_ai',
          referencedUnits: matchedUnits.map((u) => `${u.titleHi} (${u.titleEn})`),
        };
      }
    } catch {
      // Fallback seamlessly to verified local engine
    }
  }

  // Verified Local Explanation Engine (100% free, offline-capable, zero fabrication)
  const paperLabel =
    paperType === 'paper_1'
      ? 'पेपर 1: शिक्षण एवं शोध अभिवृत्ति (Paper 1)'
      : 'पेपर 2: राजनीति विज्ञान (Political Science - Code 002)';

  if (qLower.includes('7') && (qLower.includes('day') || qLower.includes('दिन') || qLower.includes('schedule') || qLower.includes('plan'))) {
    const focusUnits = weakUnits.length > 0 ? weakUnits : units.slice(0, 3).map((u) => `${u.titleHi} (${u.titleEn})`);
    const schedule = [
      `📅 **7-दिवसीय पुनरावृत्ति योजना (7-Day Revision Schedule) — ${paperLabel}**`,
      `प्राथमिकता (Priority Weak/Core Units): ${focusUnits.join(', ')}`,
      '',
      '• **दिन 1–2 (Concept Clarity):** कमजोर इकाइयों के मुख्य नोट्स और मुख्य विचारकों/अवधारणाओं का अध्ययन।',
      '• **दिन 3–4 (PYQ & Statement Practice):** कथन-कारण (Assertion-Reason) और मिलान (Match the Following) प्रश्नों का अभ्यास।',
      '• **दिन 5 (Timed Sectional Practice):** 50 प्रश्नों का समयबद्ध अभ्यास और गलत प्रश्नों का विश्लेषण।',
      '• **दिन 6 (Revision & Facts):** कालानुक्रम (Chronology), पुस्तकें और संवैधानिक अनुच्छेदों/सूत्रों की पुनरावृत्ति।',
      '• **दिन 7 (Full Mock & Review):** पूर्ण मॉक टेस्ट और प्रदर्शन रिपोर्ट के आधार पर अगले सप्ताह का लक्ष्य निर्धारण।',
    ].join('\n');

    return {
      answer: schedule,
      source: 'verified_local',
      referencedUnits: focusUnits,
    };
  }

  if (matchedQuestions.length > 0) {
    const q = matchedQuestions[0];
    const correctOptText = q.options.find((o) => o.label === q.correctOption)?.textHi || '';
    const langHeader =
      language === 'en'
        ? `**Verified Answer & Explanation (${paperLabel})**`
        : language === 'hinglish'
        ? `**Verified Explanation (Hinglish) — ${paperLabel}**`
        : `**सत्यापित उत्तर एवं सरल व्याख्या — ${paperLabel}**`;

    const answer = [
      langHeader,
      '',
      `**प्रश्न ${q.questionNumber} (${q.unitTitleHi}):** ${q.questionTextHi}`,
      `**सही उत्तर (Correct Answer):** (${q.correctOption}) ${correctOptText}`,
      `**व्याख्या (Explanation):** ${q.explanationHi}`,
      `**स्रोत (Source Reference):** पृष्ठ ${q.sourcePage} (Test 1)`,
    ].join('\n');

    return {
      answer,
      source: 'verified_local',
      referencedUnits: [q.unitTitleHi],
    };
  }

  if (matchedUnits.length > 0) {
    const u = matchedUnits[0];
    const topicsText = u.topics
      .map(
        (t) =>
          `• **${t.titleHi} (${t.titleEn}):** ${t.keyConceptsHi}\n  *मुख्य बिंदु (Subtopics):* ${t.subtopics.join(', ')}`
      )
      .join('\n\n');

    const answer = [
      `**${paperLabel} — इकाई ${u.unitNumber}: ${u.titleHi} (${u.titleEn})**`,
      '',
      language === 'en' ? u.overviewEn : `${u.overviewHi}\n*(English: ${u.overviewEn})*`,
      '',
      topicsText,
    ].join('\n');

    return {
      answer,
      source: 'verified_local',
      referencedUnits: [`${u.titleHi} (${u.titleEn})`],
    };
  }

  const fallbackUnits = units.slice(0, 5).map((u) => `${u.unitNumber}. ${u.titleHi} (${u.titleEn})`).join('\n');
  return {
    answer: [
      `यह प्रश्न वर्तमान **${paperLabel}** के सत्यापित स्थानीय डेटाबेस में सीधे मेल नहीं खाता।`,
      'सत्यापित जानकारी के अनुसार मैं बिना किसी मनगढ़ंत तथ्य के केवल उन्हीं विषयों की व्याख्या कर सकता हूँ जो पाठ्यक्रम या Test 1 प्रश्न बैंक में उपलब्ध हैं।',
      '',
      '**आप इन इकाइयों या Test 1 प्रश्न संख्या (जैसे Q52, Q115, रॉल्स, बर्लिन, SWAYAM, 7-day plan) के बारे में पूछ सकते हैं:**',
      fallbackUnits,
    ].join('\n'),
    source: 'verified_local',
    referencedUnits: [],
    disclaimer: 'Verified local syllabus & Test 1 knowledge base active (no external paid API required).',
  };
}
