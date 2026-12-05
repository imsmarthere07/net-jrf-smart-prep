import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  History,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ChatMessage,
  ConversationSession,
  createNewConversation,
  deriveConversationTitle,
  loadConversations,
  PaperScope,
  saveConversations,
  sendConversationalMessage,
} from '../../lib/aiTeacher';
import { computeUnitBreakdown } from '../../lib/examEngine';

const SUGGESTED_PROMPTS = [
  'Hi!',
  'Rawls ka theory samjhao.',
  'Aaj kya padhu?',
  'Is topic ka MCQ test lo.',
  'Flashcards banao.',
  'Thoda motivation do.',
];

const FormattedMessage: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  const tableRows: string[][] = [];
  const elements: React.ReactNode[] = [];

  const flushTable = (keyPrefix: string) => {
    if (tableRows.length < 2) return;
    const headers = tableRows[0];
    const body = tableRows.slice(2);
    elements.push(
      <div key={`${keyPrefix}-tbl`} className="overflow-x-auto my-2 rounded-xl border border-[#18243D]/15">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#18243D] text-white">
            <tr>
              {headers.map((h, i) => (
                <th key={i} className="px-3 py-2 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((r, ri) => (
              <tr key={ri} className="border-b last:border-0 bg-white">
                {r.map((c, ci) => (
                  <td key={ci} className="px-3 py-2">{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    tableRows.length = 0;
  };

  lines.forEach((line, idx) => {
    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
      const cells = line
        .trim()
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      tableRows.push(cells);
      return;
    }
    flushTable(`l-${idx}`);

    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, pIdx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={pIdx}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={pIdx} className="px-1.5 py-0.5 rounded bg-[#E9E3F7]/70 text-[11px] font-mono">
            {part.slice(1, -1)}
          </code>
        );
      }
      return part;
    });

    elements.push(
      <div key={`p-${idx}`} className={line.trim() === '' ? 'h-2' : 'leading-relaxed'}>
        {parts}
      </div>
    );
  });
  flushTable('end');

  return <div className="space-y-0.5 text-xs sm:text-sm">{elements}</div>;
};

export const AITeacherPage: React.FC = () => {
  const { user, attempts, questions, studyMaterials, studyTasks, completedTopicIds } = useApp();
  const studentId = user?.studentId || 'student-001';

  const [sessions, setSessions] = useState<ConversationSession[]>(() => {
    const existing = loadConversations(studentId);
    return existing.length > 0 ? existing : [createNewConversation('general')];
  });
  const [activeId, setActiveId] = useState<string>(() => sessions[0]?.id || '');
  const [showHistory, setShowHistory] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const streamTimerRef = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeSession = sessions.find((s) => s.id === activeId) || sessions[0];

  useEffect(() => {
    saveConversations(studentId, sessions);
  }, [sessions, studentId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, loading]);

  const studentContext = useMemo(() => {
    const latest = attempts[0];
    const weakUnits = latest
      ? computeUnitBreakdown(questions, latest.responses, latest.timeLogs)
          .filter((u) => u.isWeak)
          .map((u) => `${u.unitTitleHi} (${u.accuracyPct}%)`)
      : [];
    return {
      chosenName: user?.fullName || '',
      preferredLanguage: user?.preferredLanguage || 'hi',
      targetGoal: user?.targetGoal || 'JRF',
      completedTopicsCount: completedTopicIds.length,
      weakUnits,
      pendingTasks: studyTasks.filter((t) => !t.isCompleted).map((t) => t.title),
      latestAttempt: latest,
    };
  }, [user, attempts, questions, completedTopicIds, studyTasks]);

  const stopGeneration = () => {
    if (streamTimerRef.current !== null) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    setStreamingMsgId(null);
    setLoading(false);
  };

  const handleNewChat = () => {
    stopGeneration();
    const fresh = createNewConversation(activeSession?.paperScope || 'general');
    setSessions((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setShowHistory(false);
  };

  const handleDeleteSession = (id: string) => {
    stopGeneration();
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createNewConversation('general');
        setActiveId(fresh.id);
        return [fresh];
      }
      if (activeId === id) setActiveId(remaining[0].id);
      return remaining;
    });
  };

  const runAssistantTurn = async (historyMessages: ChatMessage[], sessionId: string, scope: PaperScope, topic?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const reply = await sendConversationalMessage({
        messages: historyMessages,
        paperScope: scope,
        studentContext,
        studyMaterials,
        questions,
        studyTasks,
        activeTopic: topic,
      });

      const msgId = `a-${Date.now()}`;
      const fullText = reply.content;
      const assistantShell: ChatMessage = {
        id: msgId,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString(),
        provider: reply.provider,
        model: reply.model,
        sourcesUsed: reply.sourcesUsed,
      };

      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                activeTopic: reply.activeTopic,
                updatedAt: new Date().toISOString(),
                messages: [...historyMessages, assistantShell],
              }
            : s
        )
      );

      setStreamingMsgId(msgId);
      let cursor = 0;
      const chunkSize = Math.max(8, Math.ceil(fullText.length / 22));
      streamTimerRef.current = window.setInterval(() => {
        cursor = Math.min(fullText.length, cursor + chunkSize);
        const partial = fullText.slice(0, cursor);
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) => (m.id === msgId ? { ...m, content: partial } : m)),
                }
              : s
          )
        );
        if (cursor >= fullText.length) {
          stopGeneration();
        }
      }, 25);
    } catch (err) {
      setLoading(false);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate response.');
    }
  };

  const handleSend = async (text: string) => {
    if (!text.trim() || loading || !activeSession) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text.trim(),
      createdAt: new Date().toISOString(),
    };
    const nextMessages = [...activeSession.messages, userMsg];
    const nextTitle =
      activeSession.messages.length === 0 ? deriveConversationTitle(text) : activeSession.title;

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? { ...s, title: nextTitle, messages: nextMessages, updatedAt: new Date().toISOString() }
          : s
      )
    );
    setInput('');
    await runAssistantTurn(nextMessages, activeSession.id, activeSession.paperScope, activeSession.activeTopic);
  };

  const handleRegenerate = async () => {
    if (!activeSession || loading) return;
    const lastUserIdx = [...activeSession.messages].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const cutIdx = activeSession.messages.length - 1 - lastUserIdx;
    const trimmed = activeSession.messages.slice(0, cutIdx + 1);
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSession.id ? { ...s, messages: trimmed } : s))
    );
    await runAssistantTurn(trimmed, activeSession.id, activeSession.paperScope, activeSession.activeTopic);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold flex items-center gap-2">
            <Bot className="w-6 h-6 text-[#00AEEF]" />
            <span>AI Personal Teacher</span>
          </h1>
          <p className="text-xs text-[#18243D]/70">
            Natural Hindi, English & Hinglish • Multi-turn Context • Source-Grounded
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#18243D]/15 text-xs font-semibold"
          >
            <History className="w-3.5 h-3.5" />
            <span>Chats ({sessions.length})</span>
          </button>
          <button
            onClick={handleNewChat}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </button>
          <select
            value={activeSession?.paperScope || 'general'}
            onChange={(e) => {
              const scope = e.target.value as PaperScope;
              setSessions((prev) =>
                prev.map((s) => (s.id === activeSession.id ? { ...s, paperScope: scope } : s))
              );
            }}
            className="px-3 py-2 rounded-xl border border-[#18243D]/15 bg-white text-xs font-semibold"
          >
            <option value="general">All Context (General + NET)</option>
            <option value="paper_1">Paper 1 Focus</option>
            <option value="paper_2">Paper 2 Focus (Pol Sci)</option>
          </select>
        </div>
      </div>

      <div className="grid lg:grid-cols-4 gap-4">
        {/* Chat History Sidebar */}
        <aside className={`${showHistory ? 'block' : 'hidden'} lg:block card-premium p-3 space-y-2 h-[540px] overflow-y-auto`}>
          <div className="text-[11px] font-bold uppercase text-[#18243D]/60 px-2 py-1">
            Conversation History
          </div>
          {sessions.map((s) => (
            <div
              key={s.id}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer ${
                s.id === activeSession?.id ? 'bg-[#E9E3F7] text-[#18243D] font-semibold' : 'hover:bg-[#FAF8F5]'
              }`}
              onClick={() => {
                setActiveId(s.id);
                setShowHistory(false);
              }}
            >
              <span className="truncate">{s.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteSession(s.id);
                }}
                aria-label="Delete conversation"
                className="text-[#18243D]/45 hover:text-rose-600 shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </aside>

        {/* Main Chat Area */}
        <div className="lg:col-span-3 card-premium p-4 sm:p-5 flex flex-col h-[540px]">
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {activeSession?.messages.length === 0 && (
              <div className="py-8 text-center space-y-4">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#E9E3F7] text-[#18243D] flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-[#C7A45A]" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-heading font-bold text-base">कैसे मदद कर सकता हूँ?</h2>
                  <p className="text-xs text-[#18243D]/65 max-w-md mx-auto">
                    आप हिंदी, English या Hinglish में कुछ भी पूछ सकते हैं—UGC NET सिद्धांत, MCQ अभ्यास, रिवीजन, या सामान्य बातचीत।
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {SUGGESTED_PROMPTS.map((sp) => (
                    <button
                      key={sp}
                      onClick={() => handleSend(sp)}
                      className="px-3 py-1.5 rounded-full bg-[#FAF8F5] border border-[#18243D]/15 hover:bg-[#E9E3F7]/60 text-xs font-medium"
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeSession?.messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 ${
                    m.role === 'user'
                      ? 'bg-[#18243D] text-white text-xs sm:text-sm'
                      : 'bg-[#FAF8F5] border border-[#18243D]/10 text-[#18243D]'
                  }`}
                >
                  {m.role === 'user' ? (
                    <div className="whitespace-pre-line">{m.content}</div>
                  ) : (
                    <>
                      <FormattedMessage content={m.content} />
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-2 pt-1.5 border-t border-[#18243D]/10 text-[10px] text-[#18243D]/55">
                        <span>
                          {m.provider === 'openai'
                            ? `OpenAI (${m.model || 'gpt-4o-mini'})`
                            : 'Local Conversational Tutor (Set OPENAI_API_KEY in Supabase for LLM)'}
                          {m.sourcesUsed && m.sourcesUsed.length > 0 ? ` • Sources: ${m.sourcesUsed.join(', ')}` : ''}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleCopy(m.id, m.content)}
                            className="inline-flex items-center gap-1 hover:text-[#18243D]"
                          >
                            {copiedId === m.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedId === m.id ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))}

            {loading && !streamingMsgId && (
              <div className="text-xs text-[#18243D]/60 italic px-2">AI Tutor सोच रहा है...</div>
            )}
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{errorMsg}</div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(input);
            }}
            className="pt-3 mt-3 border-t border-[#18243D]/10 flex flex-wrap gap-2"
          >
            <input
              type="text"
              placeholder="Message in Hindi, Hinglish, or English..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 min-w-[180px] px-3.5 py-2.5 rounded-xl border border-[#18243D]/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AEEF]"
            />
            {loading ? (
              <button
                type="button"
                onClick={stopGeneration}
                className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            ) : (
              <>
                {activeSession?.messages.some((m) => m.role === 'assistant') && (
                  <button
                    type="button"
                    onClick={handleRegenerate}
                    title="Regenerate last response"
                    className="px-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#18243D]/15 text-xs font-semibold flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[#18243D] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>Send</span>
                </button>
              </>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
