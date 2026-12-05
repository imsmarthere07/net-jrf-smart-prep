import React, { useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, Download, FileText, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getPrivateStudyMaterialUrl } from '../../lib/supabaseService';
import { StudyMaterial } from '../../types';

export const DailyNotesPage: React.FC = () => {
  const {
    studyMaterials,
    bookmarkedMaterialIds,
    completedMaterialIds,
    toggleBookmarkMaterial,
    toggleCompleteMaterial,
  } = useApp();

  const [paperFilter, setPaperFilter] = useState<'all' | 'paper_1' | 'paper_2'>('all');
  const [search, setSearch] = useState('');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [activeNote, setActiveNote] = useState<StudyMaterial | null>(null);

  const filtered = useMemo(() => {
    return studyMaterials.filter((m) => {
      if (m.isArchived) return false;
      if (paperFilter !== 'all' && m.paperType !== paperFilter) return false;
      if (onlyBookmarked && !bookmarkedMaterialIds.includes(m.id)) return false;
      if (
        search.trim() &&
        !m.title.toLowerCase().includes(search.toLowerCase()) &&
        !m.description.toLowerCase().includes(search.toLowerCase()) &&
        !m.topicTitle.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [studyMaterials, paperFilter, onlyBookmarked, bookmarkedMaterialIds, search]);

  const handleDownloadNote = async (mat: StudyMaterial) => {
    if (mat.storagePath && !mat.storagePath.startsWith('inline/') && !mat.storagePath.startsWith('local-pdf/')) {
      const signedUrl = await getPrivateStudyMaterialUrl(mat.storagePath);
      if (signedUrl) {
        window.open(signedUrl, '_blank', 'noopener,noreferrer');
        return;
      }
    }
    const text = `${mat.title}\n${mat.paperType === 'paper_1' ? 'Paper 1' : 'Paper 2'} • Unit ${mat.unitNumber}\n\n${mat.contentHi}\n\nEnglish Summary:\n${mat.contentEn || ''}`;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mat.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Daily Notes & PDF Library</h1>
        <p className="text-xs text-[#18243D]/70">
          दैनिक अध्ययन नोट्स, द्विभाषी मुख्य बिंदु एवं निजी अध्ययन सामग्री
        </p>
      </div>

      {/* Filters */}
      <div className="card-premium p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#18243D]/40 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search notes by topic or title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#18243D]/15 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['all', 'paper_1', 'paper_2'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPaperFilter(p)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold ${
                paperFilter === p ? 'bg-[#18243D] text-white' : 'bg-[#FAF8F5] text-[#18243D]'
              }`}
            >
              {p === 'all' ? 'All Papers' : p === 'paper_1' ? 'Paper 1' : 'Paper 2'}
            </button>
          ))}
          <button
            onClick={() => setOnlyBookmarked((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
              onlyBookmarked ? 'bg-[#C7A45A] text-[#18243D]' : 'bg-[#FAF8F5] text-[#18243D]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Bookmarked</span>
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {filtered.length === 0 ? (
            <div className="card-premium p-8 text-center text-sm text-[#18243D]/60">
              कोई अध्ययन सामग्री नहीं मिली।
            </div>
          ) : (
            filtered.map((mat) => {
              const isBookmarked = bookmarkedMaterialIds.includes(mat.id);
              const isCompleted = completedMaterialIds.includes(mat.id);
              return (
                <div key={mat.id} className="card-premium p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-[11px] font-semibold">
                        <span className="px-2 py-0.5 rounded-md bg-[#E9E3F7] text-[#18243D]">
                          {mat.paperType === 'paper_1' ? 'Paper 1' : 'Paper 2'} • Unit {mat.unitNumber}
                        </span>
                        <span className="text-[#18243D]/55">{mat.publishDate}</span>
                      </div>
                      <h2 className="font-heading font-semibold text-base">{mat.title}</h2>
                      <p className="text-xs text-[#18243D]/70">{mat.description}</p>
                    </div>

                    <button
                      onClick={() => toggleBookmarkMaterial(mat.id)}
                      aria-label="Bookmark note"
                      className={`p-2 rounded-xl border ${
                        isBookmarked
                          ? 'bg-[#C7A45A]/20 border-[#C7A45A] text-[#18243D]'
                          : 'border-[#18243D]/15 text-[#18243D]/50'
                      }`}
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      onClick={() => setActiveNote(mat)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Read Notes</span>
                    </button>
                    <button
                      onClick={() => handleDownloadNote(mat)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF8F5] border border-[#18243D]/15 text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                    <button
                      onClick={() => toggleCompleteMaterial(mat.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold ${
                        isCompleted
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-[#FAF8F5] text-[#18243D]/70 border border-[#18243D]/15'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isCompleted ? 'Completed' : 'Mark Completed'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Reader Pane */}
        <div className="card-premium p-5 h-fit sticky top-20 space-y-3">
          {activeNote ? (
            <>
              <div className="text-[11px] font-semibold text-[#C7A45A] uppercase">
                {activeNote.paperType === 'paper_1' ? 'Paper 1' : 'Paper 2'} • Unit {activeNote.unitNumber}
              </div>
              <h3 className="font-heading font-bold text-base">{activeNote.title}</h3>
              <div className="p-3.5 rounded-xl bg-[#FAF8F5] text-sm whitespace-pre-line leading-relaxed">
                {activeNote.contentHi}
              </div>
              {activeNote.contentEn && (
                <div className="p-3 rounded-xl bg-[#E9E3F7]/40 text-xs text-[#18243D]/80">
                  <strong>English Key Terms:</strong> {activeNote.contentEn}
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-8 text-xs text-[#18243D]/60">
              पढ़ने के लिए बाईं ओर से किसी भी नोट पर <strong>Read Notes</strong> चुनें।
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
