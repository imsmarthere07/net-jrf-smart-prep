import { DailyMotivation } from '../types';

export const INITIAL_MOTIVATIONS: DailyMotivation[] = [
  {
    id: 'mot-1',
    messageHi: 'JRF एक दिन की मेहनत का नहीं, बल्कि हर दिन के शांत और अनुशासित अभ्यास का परिणाम है। आज केवल अपने निर्धारित विषय पर ध्यान केंद्रित करें।',
    messageEn: 'JRF is not the result of one day of intensity, but of calm, disciplined daily study. Focus faithfully on today’s target.',
    category: 'discipline',
    isIslamicFriendly: false,
    publishDate: '2026-12-05',
    isPublished: true,
  },
  {
    id: 'mot-2',
    messageHi: 'सब्र (धैर्य) और निरंतर प्रयास के साथ की गई ईमानदार मेहनत कभी व्यर्थ नहीं जाती। "बेशक कठिनाई के साथ आसानी है।"',
    messageEn: 'Honest effort paired with patience (Sabr) and consistency is never wasted. "Verily, with hardship comes ease."',
    category: 'islamic_friendly',
    isIslamicFriendly: true,
    verifiedReference: 'Quran 94:5–6 (Surah Ash-Sharh)',
    publishDate: '2026-12-05',
    isPublished: true,
  },
  {
    id: 'mot-3',
    messageHi: 'अल्लाह पर भरोसा (तवक्कुल) रखें और अपना सर्वश्रेष्ठ प्रयास करें। ज्ञान प्राप्त करना एक नेक और हलाल सफलता का मार्ग है।',
    messageEn: 'Put your trust in Allah after taking your best effort, and seek knowledge with sincerity and gratitude (Shukr).',
    category: 'islamic_friendly',
    isIslamicFriendly: true,
    verifiedReference: 'Quran 3:159 (Surah Ali Imran)',
    publishDate: '2026-12-04',
    isPublished: true,
  },
];
