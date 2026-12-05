import { VideoCategory, VideoResource } from '../types';

export const POLITICAL_SCIENCE_VIDEO_CATEGORIES: VideoCategory[] = [
  'Political Theory',
  'Political Thought — Western',
  'Political Thought — Indian',
  'Indian Government and Politics',
  'Comparative Political Analysis',
  'International Relations',
  "India's Foreign Policy",
  'Political Institutions',
  'Public Administration',
  'Governance and Public Policy',
  'Research Methodology',
  'Political Processes',
  'Constitutional and Political Developments',
  'Important Political Thinkers',
  'Previous Year Questions',
  'PYQ Analysis',
  'Unit-wise Revision',
  'Full-Length Mock Test Discussions',
];

export const YOUTUBE_CATEGORIES: VideoCategory[] = [
  ...POLITICAL_SCIENCE_VIDEO_CATEGORIES,
  'Paper 1 Teaching Aptitude',
  'Paper 1 Research Aptitude',
  'Paper 1 Communication',
  'Paper 1 ICT',
  'Paper 1 Higher Education',
];

export function extractYouTubeVideoId(urlOrId: string): string | null {
  const trimmed = urlOrId.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '').slice(0, 11);
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split('/');
      const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'live' || p === 'shorts');
      if (embedIdx >= 0 && parts[embedIdx + 1]) {
        const id = parts[embedIdx + 1].slice(0, 11);
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function getYouTubeThumbnail(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

export function getYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
}

export const INITIAL_VIDEO_RESOURCES: VideoResource[] = [
  {
    id: 'vid-p2-u1-pw',
    videoId: '7tDnetB-UpI',
    youtubeUrl: 'https://www.youtube.com/watch?v=7tDnetB-UpI',
    title: 'UGC NET Political Science Unit 1: Political Theory (One Shot)',
    channelName: 'Physics Wallah (UGC NET)',
    category: 'Political Theory',
    paperType: 'paper_2',
    unitNumber: 1,
    topicTitle: 'Political Theory Ideologies & Concepts',
    language: 'Both',
    relevanceNote: 'Unit 1 संपूर्ण पुनरावृत्ति — उदारवाद, मार्क्सवाद, नारीवाद और प्रमुख अवधारणाएँ।',
    playlistName: 'Paper 2 Unit 1 Foundation',
    isRecommended: true,
    isFeatured: true,
    isPublished: true,
    createdAt: '2026-12-05T00:00:00Z',
  },
  {
    id: 'vid-p2-u1-saraswati',
    videoId: 'wOAJvqX-m0w',
    youtubeUrl: 'https://www.youtube.com/watch?v=wOAJvqX-m0w',
    title: 'UGC NET JRF Political Theory: All Ideologies One Shot (Dr. Rajesh Mishra)',
    channelName: 'Saraswati IAS',
    category: 'Political Theory',
    paperType: 'paper_2',
    unitNumber: 1,
    topicTitle: 'Political Ideologies',
    language: 'Hindi',
    relevanceNote: 'सरल हिंदी में विचारधाराओं की अवधारणात्मक स्पष्टता के लिए अत्यंत उपयोगी।',
    playlistName: 'Paper 2 Unit 1 Foundation',
    isRecommended: true,
    isFeatured: false,
    isPublished: true,
    createdAt: '2026-12-05T00:00:00Z',
  },
  {
    id: 'vid-p2-u1-rwa',
    videoId: 'qOmx8nu76p8',
    youtubeUrl: 'https://www.youtube.com/watch?v=qOmx8nu76p8',
    title: 'UGC NET JRF Political Science: Political Theory Marathon',
    channelName: 'RWA (Rojgar with Ankit)',
    category: 'Political Theory',
    paperType: 'paper_2',
    unitNumber: 1,
    topicTitle: 'Traditional & Modern Approaches',
    language: 'Hindi',
    relevanceNote: 'इकाई 1 के पारंपरिक व आधुनिक उपागम तथा परीक्षा-केंद्रित प्रश्नों का अभ्यास।',
    isRecommended: false,
    isFeatured: false,
    isPublished: true,
    createdAt: '2026-12-05T00:00:00Z',
  },
  {
    id: 'vid-p2-u1-exademy',
    videoId: 'S79jRKAVCGE',
    youtubeUrl: 'https://www.youtube.com/watch?v=S79jRKAVCGE',
    title: 'What is Political Theory? (Lecture 1)',
    channelName: 'Exademy',
    category: 'Political Theory',
    paperType: 'paper_2',
    unitNumber: 1,
    topicTitle: 'Normative vs Empirical Theory',
    language: 'English',
    relevanceNote: 'Builds strong English terminology alongside conceptual clarity.',
    isRecommended: false,
    isFeatured: false,
    isPublished: true,
    createdAt: '2026-12-05T00:00:00Z',
  },
  {
    id: 'vid-p1-u1-jrfadda',
    videoId: 'TdYP5JCWt6A',
    youtubeUrl: 'https://www.youtube.com/watch?v=TdYP5JCWt6A',
    title: 'UGC NET Paper 1: Teaching Aptitude Marathon Class',
    channelName: 'JRFAdda',
    category: 'Paper 1 Teaching Aptitude',
    paperType: 'paper_1',
    unitNumber: 1,
    topicTitle: 'Levels of Teaching & Evaluation',
    language: 'Both',
    relevanceNote: 'पेपर 1 इकाई 1 (शिक्षण स्तर, SWAYAM, मूल्यांकन) का संपूर्ण रिवीजन।',
    playlistName: 'Paper 1 Marathons',
    isRecommended: true,
    isFeatured: true,
    isPublished: true,
    createdAt: '2026-12-05T00:00:00Z',
  },
];
