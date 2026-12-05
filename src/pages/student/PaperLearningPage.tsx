import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, ChevronRight, Circle, HelpCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PAPER_1_UNITS, PAPER_2_UNITS } from '../../data/syllabus';
import { PaperType } from '../../types';

export const PaperLearningPage: React.FC<{ paperType: PaperType }> = ({ paperType }) => {
  const { completedTopicIds, toggleTopicComplete, questions } = useApp();
  const units = paperType === 'paper_1' ? PAPER_1_UNITS : PAPER_2_UNITS;
  const [selectedUnitNum, setSelectedUnitNum] = useState<number>(1);
  const [practiceIdx, setPracticeIdx] = useState<number>(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [showAnswer, setShowAnswer] = useState<boolean>(false);

  const activeUnit = units.find((u) => u.unitNumber === selectedUnitNum) || units[0];
  const unitQuestions = questions.filter(
    (q) => q.paperType === paperType && q.unitNumber === activeUnit.unitNumber && q.isPublished
  );
  const currentQ = unitQuestions[practiceIdx] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#C7A45A]">
            {paperType === 'paper_1' ? 'General Paper (50 Questions)' : 'Political Science Code 002 (100 Questions)'}
          </span>
          <h1 className="font-heading text-2xl font-bold">
            {paperType === 'paper_1'
              ? 'Paper 1: शिक्षण एवं शोध अभिवृत्ति'
              : 'Paper 2: राजनीति विज्ञान (Political Science)'}
          </h1>
        </div>
        <Link
          to="/app/tests"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold"
        >
          <span>Practice Full {paperType === 'paper_1' ? 'Paper 1' : 'Paper 2'} Test</span>
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>

      {/* 10 Units Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {units.map((u) => {
          const doneCount = u.topics.filter((t) => completedTopicIds.includes(t.id)).length;
          const isSelected = u.unitNumber === selectedUnitNum;
          return (
            <button
              key={u.id}
              onClick={() => {
                setSelectedUnitNum(u.unitNumber);
                setPracticeIdx(0);
                setSelectedOpt(null);
                setShowAnswer(false);
              }}
              className={`text-left p-3 rounded-xl border transition-all ${
                isSelected
                  ? 'bg-[#18243D] text-white border-[#18243D] shadow-md'
                  : 'bg-white text-[#18243D] border-[#18243D]/10 hover:border-[#00AEEF]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold opacity-80">
                <span>Unit {u.unitNumber}</span>
                <span>
                  {doneCount}/{u.topics.length}
                </span>
              </div>
              <div className="text-xs font-semibold mt-1 line-clamp-2">{u.titleHi}</div>
              <div className={`text-[10px] mt-0.5 line-clamp-1 ${isSelected ? 'text-[#E9E3F7]' : 'text-[#18243D]/60'}`}>
                {u.titleEn}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Unit Details */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="card-premium p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0A1F44]">
              <BookOpen className="w-4 h-4 text-[#00AEEF]" />
              <span>Unit {activeUnit.unitNumber} Overview</span>
            </div>
            <h2 className="font-heading text-lg font-bold">
              {activeUnit.titleHi} ({activeUnit.titleEn})
            </h2>
            <p className="text-sm text-[#18243D]/80 leading-relaxed">{activeUnit.overviewHi}</p>
            <p className="text-xs text-[#18243D]/60 italic">{activeUnit.overviewEn}</p>
          </div>

          <div className="space-y-3">
            <h3 className="font-heading text-sm font-semibold">Topics, Subtopics & Conceptual Notes</h3>
            {activeUnit.topics.map((topic) => {
              const isDone = completedTopicIds.includes(topic.id);
              return (
                <div key={topic.id} className="card-premium p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="font-semibold text-sm">{topic.titleHi}</h4>
                      <div className="text-xs text-[#18243D]/60">{topic.titleEn}</div>
                    </div>
                    <button
                      onClick={() => toggleTopicComplete(topic.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                        isDone
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-[#FAF8F5] text-[#18243D]/70 border border-[#18243D]/15'
                      }`}
                    >
                      {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                      <span>{isDone ? 'Completed' : 'Mark Done'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {topic.subtopics.map((sub) => (
                      <span
                        key={sub}
                        className="px-2.5 py-1 rounded-lg bg-[#E9E3F7]/60 text-[#18243D] text-[11px] font-medium"
                      >
                        {sub}
                      </span>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#18243D]/8 space-y-1">
                    <div className="text-xs font-medium text-[#18243D]">{topic.keyConceptsHi}</div>
                    <div className="text-[11px] text-[#18243D]/65">{topic.keyConceptsEn}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Unit-wise MCQ Practice */}
        <div className="space-y-4">
          <div className="card-premium p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-sm font-semibold flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[#C7A45A]" />
                <span>Unit {activeUnit.unitNumber} Practice MCQs</span>
              </h3>
              <span className="text-xs text-[#18243D]/60">
                {unitQuestions.length > 0 ? `${practiceIdx + 1} / ${unitQuestions.length}` : '0 Qs'}
              </span>
            </div>

            {currentQ ? (
              <div className="space-y-3">
                <div className="text-xs text-[#0A1F44] font-semibold">
                  Q{currentQ.questionNumber} • {currentQ.questionType.replace('_', ' ').toUpperCase()}
                </div>
                <p className="text-sm whitespace-pre-line leading-relaxed">{currentQ.questionTextHi}</p>
                <div className="space-y-2">
                  {currentQ.options.map((opt) => {
                    const isPicked = selectedOpt === opt.label;
                    const isCorrect = showAnswer && opt.label === currentQ.correctOption;
                    const isWrong = showAnswer && isPicked && opt.label !== currentQ.correctOption;
                    return (
                      <button
                        key={opt.label}
                        onClick={() => setSelectedOpt(opt.label)}
                        className={`w-full text-left p-2.5 rounded-xl border text-xs transition-colors ${
                          isCorrect
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold'
                            : isWrong
                            ? 'bg-rose-50 border-rose-300 text-rose-900'
                            : isPicked
                            ? 'bg-[#E9E3F7] border-[#18243D] font-semibold'
                            : 'bg-white border-[#18243D]/15 hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <span className="font-bold mr-1.5">({opt.label})</span>
                        {opt.textHi}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    onClick={() => setShowAnswer(true)}
                    disabled={!selectedOpt}
                    className="px-3.5 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    Check Answer
                  </button>
                  <button
                    onClick={() => {
                      setPracticeIdx((i) => (i + 1) % unitQuestions.length);
                      setSelectedOpt(null);
                      setShowAnswer(false);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] border border-[#18243D]/15 text-xs font-semibold"
                  >
                    Next MCQ →
                  </button>
                </div>

                {showAnswer && (
                  <div className="p-3 rounded-xl bg-[#E9E3F7]/50 text-xs space-y-1">
                    <div className="font-semibold text-[#0A1F44]">
                      सही उत्तर: ({currentQ.correctOption})
                    </div>
                    <p className="text-[#18243D]/85">{currentQ.explanationHi}</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#18243D]/60">इस इकाई के लिए अभी अभ्यास प्रश्न नहीं हैं।</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
