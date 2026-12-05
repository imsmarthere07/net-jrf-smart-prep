import React, { useState } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { askAITeacher } from '../../lib/aiTeacher';
import { PaperType, PreferredLanguage } from '../../types';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meta?: string;
}

const QUICK_PROMPTS_P1 = [
  'शिक्षण के स्तर (Memory, Understanding, Reflective) को सरल हिंदी में समझाएं',
  'Q7 टाइप-I त्रुटि (Type I error) क्या है?',
  '7-day revision schedule तैयार करें',
];

const QUICK_PROMPTS_P2 = [
  'जॉन रॉल्स के न्याय सिद्धांत को सरल हिंदी में समझाएं',
  'Q51 यशायाह बर्लिन की स्वतंत्रता की व्याख्या करें',
  '7-day revision schedule तैयार करें',
];

export const AITeacherPage: React.FC = () => {
  const { user } = useApp();
  const [paperType, setPaperType] = useState<PaperType>('paper_2');
  const [language, setLanguage] = useState<PreferredLanguage>(user?.preferredLanguage || 'hi');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'नमस्ते! मैं आपका **AI Personal Teacher** हूँ। पेपर 1 और पेपर 2 (राजनीति विज्ञान) के संदर्भ यहाँ अलग-अलग रखे जाते हैं। आप किसी भी अवधारणा, Test 1 के प्रश्न (जैसे Q52, Q115) या 7-दिवसीय पुनरावृत्ति योजना के बारे में पूछ सकते हैं।',
    },
  ]);

  const sendPrompt = async (text: string) => {
    if (!text.trim() || loading) return;
    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: 'user', text: text.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    const res = await askAITeacher({ prompt: text.trim(), paperType, language });
    setLoading(false);

    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.answer,
        meta: res.source === 'edge_ai' ? 'AI Edge Model' : 'Verified Local Syllabus & Test 1 Engine',
      },
    ]);
  };

  const quickPrompts = paperType === 'paper_1' ? QUICK_PROMPTS_P1 : QUICK_PROMPTS_P2;

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold flex items-center gap-2">
            <Bot className="w-6 h-6 text-[#00AEEF]" />
            <span>AI Personal Teacher</span>
          </h1>
          <p className="text-xs text-[#18243D]/70">
            Paper 1 और Paper 2 के पृथक संदर्भ के साथ सत्यापित व्याख्याएँ
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={paperType}
            onChange={(e) => setPaperType(e.target.value as PaperType)}
            className="px-3 py-2 rounded-xl border border-[#18243D]/15 bg-white text-xs font-semibold"
          >
            <option value="paper_1">Paper 1 Context (General)</option>
            <option value="paper_2">Paper 2 Context (Political Science)</option>
          </select>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as PreferredLanguage)}
            className="px-3 py-2 rounded-xl border border-[#18243D]/15 bg-white text-xs font-semibold"
          >
            <option value="hi">Simple Hindi + English Terms</option>
            <option value="hinglish">Hinglish</option>
            <option value="en">English</option>
          </select>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {quickPrompts.map((qp) => (
          <button
            key={qp}
            onClick={() => sendPrompt(qp)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E9E3F7]/70 hover:bg-[#E9E3F7] text-[#18243D] text-xs font-medium"
          >
            <Sparkles className="w-3 h-3 text-[#C7A45A]" />
            <span>{qp}</span>
          </button>
        ))}
      </div>

      {/* Chat Container */}
      <div className="card-premium p-4 sm:p-5 flex flex-col h-[500px]">
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm whitespace-pre-line leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#18243D] text-white'
                    : 'bg-[#FAF8F5] border border-[#18243D]/10 text-[#18243D]'
                }`}
              >
                {m.text}
                {m.meta && (
                  <div className="text-[10px] text-[#18243D]/50 mt-2 pt-1 border-t border-[#18243D]/10">
                    Source: {m.meta}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="text-xs text-[#18243D]/60 italic">AI Teacher उत्तर तैयार कर रहा है...</div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="pt-3 mt-3 border-t border-[#18243D]/10 flex gap-2"
        >
          <input
            type="text"
            placeholder="Ask in Hindi, Hinglish, or English..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#18243D]/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AEEF]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-[#18243D] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
};
