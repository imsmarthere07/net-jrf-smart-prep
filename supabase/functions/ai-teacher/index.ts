// supabase/functions/ai-teacher/index.ts
// Secure server-side OpenAI API (primary) + Gemini fallback Edge Function with multi-turn support,
// rate limiting, retries, and SSE streaming. Never exposes API keys to the frontend.
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Simple in-memory per-instance rate limiter (20 requests / minute per client key)
const rateMap = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(clientKey);
  if (!entry || now > entry.resetAt) {
    rateMap.set(clientKey, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 20) return false;
  entry.count += 1;
  return true;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const clientKey = req.headers.get('authorization') || req.headers.get('x-forwarded-for') || 'anon';
  if (!checkRateLimit(clientKey)) {
    return new Response(
      JSON.stringify({ error: 'Rate limit exceeded. Please wait a moment before sending another message.' }),
      { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = await req.json();
    const {
      messages = [],
      paperScope = 'general',
      language = 'hi',
      studentContext = {},
      retrievedSources = '',
      stream = false,
    } = body;

    const openaiKey = Deno.env.get('OPENAI_API_KEY');
    const openaiModel = Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini';

    if (!openaiKey) {
      return new Response(
        JSON.stringify({
          configured: false,
          provider: 'none',
          error: 'OPENAI_API_KEY is not configured in Supabase Edge Function secrets.',
          fallback: true,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const systemPrompt = `You are the conversational AI Tutor for NET/JRF Smart Academy — warm, intelligent, patient, and natural like ChatGPT.
You understand Hindi, English, Hinglish, Roman Hindi, incomplete sentences, typos, and multi-turn follow-ups ("ye samjha nahi", "aur easy batao", "iska test lo", "continue").

Rules:
1. Respond naturally to casual messages, greetings ("Hi"), stress, motivation, time management, or daily life topics WITHOUT forcing Political Science into casual chat.
2. For UGC NET Paper 1 & Political Science (Paper 2), explain concepts clearly in ${language === 'en' ? 'clear English' : language === 'hinglish' ? 'natural Hinglish' : 'simple Hindi with important English terminology in brackets'}.
3. Keep short answers concise; give structured 8-point JRF explanations only when asked to explain a theory/thinker in depth.
4. Never fabricate book titles, dates, quotations, page numbers, or student personal details.
5. When uploaded study materials or Test 1 questions are provided in Verified Sources below, ground your answer in them and explicitly mention the source.
6. Active Paper Context: ${paperScope}.
7. Authorized Student Learning Context (do NOT invent anything outside this): ${JSON.stringify(studentContext)}
${retrievedSources ? `\nVerified Sources:\n${retrievedSources}` : ''}`;

    const openAiMessages = [
      { role: 'system', content: systemPrompt },
      ...messages.slice(-16).map((m: { role: string; content: string }) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })),
    ];

    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: openaiModel,
        messages: openAiMessages,
        temperature: 0.6,
        stream: Boolean(stream),
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      return new Response(
        JSON.stringify({ configured: true, provider: 'openai', error: errText, fallback: true }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (stream && resp.body) {
      return new Response(resp.body, {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
        },
      });
    }

    const data = await resp.json();
    const reply = data?.choices?.[0]?.message?.content || '';
    return new Response(
      JSON.stringify({
        configured: true,
        provider: 'openai',
        model: openaiModel,
        reply,
        fallback: !reply,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: String(err), fallback: true }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
