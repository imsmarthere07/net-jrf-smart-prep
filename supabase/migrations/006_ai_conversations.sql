-- 006_ai_conversations.sql
-- Multi-turn AI conversation history with strict student isolation (RLS)

CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'New Chat',
  paper_scope TEXT NOT NULL DEFAULT 'general' CHECK (paper_scope IN ('general', 'paper_1', 'paper_2')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Student owns AI conversations" ON public.ai_conversations
  FOR ALL USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

CREATE POLICY "Student owns AI messages" ON public.ai_messages
  FOR ALL USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

CREATE INDEX IF NOT EXISTS idx_ai_conversations_student ON public.ai_conversations(student_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON public.ai_messages(conversation_id, created_at ASC);
