import React, { useMemo, useState } from 'react';
import { ExternalLink, Play, Search, Star, X, Youtube } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getYouTubeEmbedUrl, getYouTubeThumbnail, YOUTUBE_CATEGORIES } from '../../lib/youtube';
import { VideoCategory, VideoResource } from '../../types';

export const YouTubeHubPage: React.FC = () => {
  const { videos } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<'All' | VideoCategory>('All');
  const [search, setSearch] = useState('');
  const [activeVideo, setActiveVideo] = useState<VideoResource | null>(null);

  const publishedVideos = useMemo(
    () =>
      videos.filter((v) => {
        if (!v.isPublished) return false;
        if (selectedCategory !== 'All' && v.category !== selectedCategory) return false;
        if (
          search.trim() &&
          !v.title.toLowerCase().includes(search.toLowerCase()) &&
          !v.channelName.toLowerCase().includes(search.toLowerCase()) &&
          !v.topicTitle.toLowerCase().includes(search.toLowerCase())
        ) {
          return false;
        }
        return true;
      }),
    [videos, selectedCategory, search]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold flex items-center gap-2">
          <Youtube className="w-6 h-6 text-rose-600" />
          <span>YouTube Learning Hub — Political Science & Paper 1</span>
        </h1>
        <p className="text-xs text-[#18243D]/70">
          UGC NET/JRF राजनीति विज्ञान (Paper 2) एवं Paper 1 के लिए सत्यापित और विषय-वार व्याख्यान
        </p>
      </div>

      {/* Search & Category Filter */}
      <div className="card-premium p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#18243D]/40 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search lectures by title, channel, or topic..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#18243D]/15 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setSelectedCategory('All')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
              selectedCategory === 'All' ? 'bg-[#18243D] text-white' : 'bg-[#FAF8F5] text-[#18243D]'
            }`}
          >
            All Categories
          </button>
          {YOUTUBE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium ${
                selectedCategory === cat
                  ? 'bg-[#18243D] text-white font-semibold'
                  : 'bg-[#E9E3F7]/50 text-[#18243D] hover:bg-[#E9E3F7]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Video Grid */}
      {publishedVideos.length === 0 ? (
        <div className="card-premium p-8 text-center text-sm text-[#18243D]/60">
          इस श्रेणी में अभी कोई स्वीकृत वीडियो उपलब्ध नहीं है। Admin जल्द ही नए व्याख्यान जोड़ेंगे।
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {publishedVideos.map((vid) => (
            <div key={vid.id} className="card-premium overflow-hidden flex flex-col justify-between">
              <div>
                <div className="relative aspect-video bg-[#18243D]">
                  <img
                    src={getYouTubeThumbnail(vid.videoId)}
                    alt={vid.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute top-2 left-2 flex gap-1.5">
                    {vid.isFeatured && (
                      <span className="px-2 py-0.5 rounded-md bg-[#C7A45A] text-[#18243D] text-[10px] font-bold">
                        Featured
                      </span>
                    )}
                    {vid.isRecommended && (
                      <span className="px-2 py-0.5 rounded-md bg-[#18243D]/90 text-white text-[10px] font-semibold flex items-center gap-1">
                        <Star className="w-3 h-3 text-[#C7A45A]" />
                        Recommended
                      </span>
                    )}
                  </div>
                  {vid.durationText && (
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-[10px] font-mono">
                      {vid.durationText}
                    </span>
                  )}
                </div>

                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#0A1F44]">
                    <span>{vid.category}</span>
                    <span className="px-2 py-0.5 rounded bg-[#E9E3F7] text-[#18243D]">{vid.language}</span>
                  </div>
                  <h2 className="font-heading font-semibold text-sm leading-snug line-clamp-2">
                    {vid.title}
                  </h2>
                  <div className="text-xs text-[#18243D]/70 font-medium">{vid.channelName}</div>
                  {vid.topicTitle && (
                    <div className="text-[11px] text-[#18243D]/60">Topic: {vid.topicTitle}</div>
                  )}
                  <p className="text-xs text-[#18243D]/75 leading-relaxed">{vid.relevanceNote}</p>
                </div>
              </div>

              <div className="px-4 pb-4 pt-2 flex items-center gap-2">
                <button
                  onClick={() => setActiveVideo(vid)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold hover:bg-[#0A1F44]"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Watch Here</span>
                </button>
                <a
                  href={vid.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#18243D]/15 text-xs font-semibold hover:bg-[#E9E3F7]/40"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>YouTube</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Embedded Player Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="card-premium max-w-3xl w-full overflow-hidden">
            <div className="p-4 bg-[#18243D] text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-heading font-semibold text-sm truncate">{activeVideo.title}</div>
                <div className="text-[11px] text-[#E9E3F7]/80">
                  {activeVideo.channelName} • {activeVideo.category}
                </div>
              </div>
              <button
                onClick={() => setActiveVideo(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                aria-label="Close player"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              <iframe
                src={getYouTubeEmbedUrl(activeVideo.videoId)}
                title={activeVideo.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <div className="p-3 bg-[#FAF8F5] flex items-center justify-between text-xs">
              <span className="text-[#18243D]/70">
                यदि वीडियो एम्बेड प्रतिबंधित हो, तो YouTube पर देखें।
              </span>
              <a
                href={activeVideo.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#0A1F44] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Watch on YouTube</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
