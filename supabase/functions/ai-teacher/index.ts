// supabase/functions/ai-teacher/index.ts
// Optional Supabase Edge Function proxy for external LLM providers (keeps API keys off the frontend)
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { prompt, paperType, language, context } = await req.json();
    const apiKey = Deno.env.get('GEMINI_API_KEY') || Deno.env.get('OPENAI_API_KEY');

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error: 'No external AI key configured on Edge Function. Using verified local explanation engine.',
          fallback: true,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const systemInstruction = `You are the AI Personal Teacher for NET/JRF Smart Academy.
Current Context: ${paperType === 'paper_1' ? 'UGC NET Paper 1 (Teaching & Research Aptitude)' : 'UGC NET Paper 2 (Political Science Code 002)'}.
Preferred Language: ${language || 'Simple Hindi with English terminology in brackets'}.
Strict Rules:
1. Never mix Paper 1 and Paper 2.
2. Never fabricate quotations, book titles, or publication years.
3. Distinguish verified facts from uncertain information.
4. Keep explanations clear, structured, and exam-focused.`;

    const geminiResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemInstruction}\n\nVerified Context:\n${context || 'None'}\n\nStudent Question:\n${prompt}` }],
            },
          ],
        }),
      }
    );

    const data = await geminiResp.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || null;

    return new Response(JSON.stringify({ reply, fallback: !reply }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err), fallback: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
