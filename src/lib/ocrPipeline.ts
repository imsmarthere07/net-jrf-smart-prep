import * as pdfjsLib from 'pdfjs-dist';
import { createWorker } from 'tesseract.js';
import { ExamQuestion, PaperType, QuestionType } from '../types';

// Configure PDF.js worker using CDN matching installed version
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

export interface ExtractedDraftQuestion {
  questionNumber: number;
  paperType: PaperType;
  questionType: QuestionType;
  questionTextHi: string;
  options: { label: 'A' | 'B' | 'C' | 'D'; textHi: string }[];
  sourcePage: number;
  confidence: number;
  requiresReview: boolean;
}

export async function extractFromPdfFile(
  file: File,
  onProgress?: (pct: number, stage: string) => void
): Promise<{ rawText: string; drafts: ExtractedDraftQuestion[] }> {
  onProgress?.(10, 'PDF लोड हो रहा है (Loading PDF)...');
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const pageTexts: { page: number; text: string }[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    pageTexts.push({ page: i, text });
    onProgress?.(10 + Math.round((i / pdf.numPages) * 60), `पृष्ठ ${i}/${pdf.numPages} निकाला जा रहा है...`);
  }

  const combined = pageTexts.map((p) => `[PAGE ${p.page}]\n${p.text}`).join('\n\n');
  onProgress?.(80, 'प्रश्न और विकल्प पहचाने जा रहे हैं (Identifying MCQs)...');
  const drafts = parseQuestionsFromText(pageTexts);
  onProgress?.(100, 'निष्कर्षण पूर्ण (Extraction Complete)');
  return { rawText: combined, drafts };
}

export async function extractFromImageFile(
  file: File,
  onProgress?: (pct: number, stage: string) => void
): Promise<{ rawText: string; drafts: ExtractedDraftQuestion[] }> {
  onProgress?.(15, 'Tesseract OCR इंजन प्रारंभ हो रहा है...');
  const worker = await createWorker('hin+eng');
  onProgress?.(40, 'छवि से हिंदी/अंग्रेज़ी पाठ पढ़ा जा रहा है...');
  const { data } = await worker.recognize(file);
  await worker.terminate();
  onProgress?.(85, 'प्रश्न और विकल्प पार्स किए जा रहे हैं...');
  const drafts = parseQuestionsFromText([{ page: 1, text: data.text }], data.confidence);
  onProgress?.(100, 'OCR पूर्ण (OCR Complete)');
  return { rawText: data.text, drafts };
}

export function parseQuestionsFromText(
  pages: { page: number; text: string }[],
  baseConfidence = 92
): ExtractedDraftQuestion[] {
  const drafts: ExtractedDraftQuestion[] = [];
  const qRegex = /(?:Q|प्र\.?)\s*(\d{1,3})\s*[.:)]\s*([\s\S]*?)(?=(?:Q|प्र\.?)\s*\d{1,3}\s*[.:)]|$)/gi;

  for (const { page, text } of pages) {
    let match: RegExpExecArray | null;
    while ((match = qRegex.exec(text)) !== null) {
      const qNum = parseInt(match[1], 10);
      const body = match[2].trim();
      const optA = /\(A\)\s*([^\n(]+)/i.exec(body)?.[1]?.trim() || '';
      const optB = /\(B\)\s*([^\n(]+)/i.exec(body)?.[1]?.trim() || '';
      const optC = /\(C\)\s*([^\n(]+)/i.exec(body)?.[1]?.trim() || '';
      const optD = /\(D\)\s*([^\n(]+)/i.exec(body)?.[1]?.trim() || '';

      const stem = body.split(/\(A\)/i)[0]?.trim() || body;
      const missingOpts = !optA || !optB || !optC || !optD;
      const confidence = missingOpts ? Math.min(baseConfidence, 65) : baseConfidence;

      let questionType: QuestionType = 'mcq';
      if (stem.includes('अभिकथन') || stem.includes('Assertion')) questionType = 'assertion_reason';
      else if (stem.includes('कथन I') || stem.includes('Statement')) questionType = 'statement';
      else if (stem.includes('सूची-I') || stem.includes('Match')) questionType = 'match';
      else if (stem.includes('कालानुक्रमिक') || stem.includes('chronological')) questionType = 'chronological';

      drafts.push({
        questionNumber: qNum,
        paperType: qNum <= 50 ? 'paper_1' : 'paper_2',
        questionType,
        questionTextHi: stem,
        options: [
          { label: 'A', textHi: optA || '[Manual Review Required]' },
          { label: 'B', textHi: optB || '[Manual Review Required]' },
          { label: 'C', textHi: optC || '[Manual Review Required]' },
          { label: 'D', textHi: optD || '[Manual Review Required]' },
        ],
        sourcePage: page,
        confidence,
        requiresReview: confidence < 80 || missingOpts,
      });
    }
  }

  return drafts;
}

export function draftToExamQuestion(draft: ExtractedDraftQuestion): ExamQuestion {
  return {
    id: `custom-q-${Date.now()}-${draft.questionNumber}`,
    questionNumber: draft.questionNumber,
    paperType: draft.paperType,
    unitNumber: 1,
    unitTitleHi: draft.paperType === 'paper_1' ? 'शिक्षण अभिवृत्ति' : 'राजनीतिक सिद्धांत',
    questionType: draft.questionType,
    questionTextHi: draft.questionTextHi,
    options: draft.options,
    correctOption: 'A',
    explanationHi: 'Admin verification pending.',
    sourcePage: draft.sourcePage,
    isAdminApproved: false,
    isPublished: false,
  };
}
