import { isSupabaseConfigured, supabase } from './supabase';
import {
  DailyMotivation,
  ExamAttemptRecord,
  ProctoringEvent,
  StudentAcademicProfile,
  StudyMaterial,
  StudyTask,
  VideoResource,
} from '../types';

export async function fetchStudentProfileFromDB(
  userId: string
): Promise<Partial<StudentAcademicProfile> | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  // Verify role via trusted server-side RPC first, then user_roles table
  let resolvedRole: 'admin' | 'student' = 'student';
  const { data: rpcRole, error: rpcErr } = await supabase.rpc('get_my_role');
  if (!rpcErr && rpcRole === 'admin') {
    resolvedRole = 'admin';
  } else {
    const { data: roleRow } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle();
    if (roleRow?.role === 'admin') {
      resolvedRole = 'admin';
    }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, email, preferred_language, is_active, approval_status')
    .eq('id', userId)
    .maybeSingle();

  const { data: academic } = await supabase
    .from('student_profiles')
    .select('*')
    .eq('student_id', userId)
    .maybeSingle();

  if (!profile) {
    return resolvedRole === 'admin'
      ? { studentId: userId, role: 'admin', isActive: true, approvalStatus: 'approved' }
      : null;
  }

  return {
    studentId: userId,
    fullName: profile.full_name || '',
    email: profile.email,
    preferredLanguage: profile.preferred_language || 'hi',
    isActive: profile.is_active,
    approvalStatus: profile.approval_status,
    role: resolvedRole,
    ...(academic
      ? {
          college: academic.college || '',
          university: academic.university || '',
          graduationDegree: academic.graduation_degree || '',
          graduationYear: academic.graduation_year ?? null,
          graduationPercentage: academic.graduation_percentage !== null ? Number(academic.graduation_percentage) : null,
          pgDegree: academic.pg_degree || '',
          pgSession: academic.pg_session || '',
          class12Stream: academic.class_12_stream || '',
          class12Percentage: academic.class_12_percentage !== null ? Number(academic.class_12_percentage) : null,
          class10Percentage: academic.class_10_percentage !== null ? Number(academic.class_10_percentage) : null,
          subject: academic.subject || 'Political Science',
          targetExam: academic.target_exam || 'UGC NET/JRF',
          targetGoal: academic.target_goal || 'JRF',
          dailyStudyTargetMinutes: academic.daily_study_target_minutes || 180,
        }
      : {}),
  };
}

export async function syncStudentProfileToDB(profile: StudentAcademicProfile): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase
    .from('profiles')
    .update({
      full_name: profile.fullName,
      preferred_language: profile.preferredLanguage,
      updated_at: new Date().toISOString(),
    })
    .eq('id', profile.studentId);

  await supabase.from('student_profiles').upsert(
    {
      student_id: profile.studentId,
      college: profile.college,
      university: profile.university,
      graduation_degree: profile.graduationDegree,
      graduation_year: profile.graduationYear,
      graduation_percentage: profile.graduationPercentage,
      pg_degree: profile.pgDegree,
      pg_session: profile.pgSession,
      target_exam: profile.targetExam,
      target_goal: profile.targetGoal,
      daily_study_target_minutes: profile.dailyStudyTargetMinutes,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'student_id' }
  );
}

export async function syncExamAttemptToDB(attempt: ExamAttemptRecord): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error: attemptErr } = await supabase.from('exam_attempts').upsert(
    {
      id: attempt.id,
      exam_id: attempt.examId,
      student_id: attempt.studentId,
      started_at: attempt.startedAt,
      server_deadline_at: attempt.serverDeadlineAt,
      submitted_at: attempt.submittedAt,
      status: attempt.status,
      proctoring_consent_at: attempt.proctoringConsentAt,
      obtained_marks: attempt.obtainedMarks,
      total_marks: attempt.totalMarks,
      correct_count: attempt.correctCount,
      incorrect_count: attempt.incorrectCount,
      unattempted_count: attempt.unattemptedCount,
      accuracy_pct: attempt.accuracyPct,
      active_time_seconds: attempt.activeTimeSeconds,
    },
    { onConflict: 'id' }
  );

  if (attemptErr) return;

  const responseRows = Object.values(attempt.responses).map((r) => ({
    attempt_id: attempt.id,
    question_id: r.questionId,
    selected_option: r.selectedOption,
    question_status: r.status,
    updated_at: new Date().toISOString(),
  }));

  if (responseRows.length > 0) {
    await supabase
      .from('student_responses')
      .upsert(responseRows, { onConflict: 'attempt_id,question_id' });
  }

  const timeRows = Object.values(attempt.timeLogs).map((t) => ({
    attempt_id: attempt.id,
    question_id: t.questionId,
    student_id: attempt.studentId,
    first_opened_at: t.firstOpenedAt,
    active_seconds: t.activeSeconds,
    modification_count: t.modificationCount,
    last_updated_at: t.lastUpdatedAt,
  }));

  if (timeRows.length > 0) {
    await supabase
      .from('question_time_logs')
      .upsert(timeRows, { onConflict: 'attempt_id,question_id' });
  }

  if (attempt.proctoringEvents.length > 0) {
    await syncProctoringEventsToDB(attempt.proctoringEvents);
  }
}

export async function syncProctoringEventsToDB(events: ProctoringEvent[]): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase || events.length === 0) return false;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const payload = events.map((e) => ({
    attempt_id: e.attemptId,
    exam_id: e.examId && uuidRegex.test(e.examId) ? e.examId : null,
    current_question_id:
      e.currentQuestionId && uuidRegex.test(e.currentQuestionId) ? e.currentQuestionId : null,
    question_number: e.questionNumber ?? null,
    event_type: e.eventType,
    event_timestamp: e.eventTimestamp || e.createdAt,
    ended_at: e.endedAt ?? null,
    duration_seconds: e.durationSeconds ?? null,
    warning_shown: Boolean(e.warningShown),
    warning_count: e.warningCount ?? 0,
    detection_confidence: e.detectionConfidence ?? null,
    event_metadata: e.eventMetadata || e.details || {},
    client_event_id: e.clientEventId || e.id,
  }));

  const { error: rpcError } = await supabase.rpc('log_proctoring_events_batch', {
    p_events: payload,
  });

  if (!rpcError) return true;

  // Fallback for pre-013 environments: insert minimal rows without failing the exam
  const fallbackRows = events.map((e) => ({
    attempt_id: e.attemptId,
    student_id: e.studentId,
    event_type: e.eventType,
    details: e.eventMetadata || e.details || {},
    created_at: e.eventTimestamp || e.createdAt,
  }));
  const { error: insertErr } = await supabase.from('proctoring_events').insert(fallbackRows);
  return !insertErr;
}

export async function getPrivateStudyMaterialUrl(storagePath: string): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase || !storagePath) return null;
  const { data, error } = await supabase.storage
    .from('study-materials')
    .createSignedUrl(storagePath, 300);
  if (error) return null;
  return data.signedUrl;
}

export async function uploadPrivateStudyPdf(
  file: File,
  paperType: string,
  unitNumber: number
): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const path = `${paperType}/unit-${unitNumber}/${Date.now()}-${file.name}`;
  const { error } = await supabase.storage.from('study-materials').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  });
  return error ? null : path;
}

export async function syncStudyMaterialToDB(mat: StudyMaterial): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from('study_materials').upsert(
    {
      id: mat.id,
      paper_type: mat.paperType,
      category: mat.category || 'Unit-wise notes',
      language: mat.language || 'Both',
      title: mat.title,
      description: mat.description,
      file_name: mat.fileName || null,
      storage_path: mat.storagePath || `inline/${mat.id}`,
      publish_date: mat.publishDate,
      is_published: mat.isPublished ?? true,
      is_archived: mat.isArchived,
    },
    { onConflict: 'id' }
  );
}

export async function deleteStudyMaterialFromDB(id: string, storagePath?: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  if (storagePath && !storagePath.startsWith('inline/')) {
    await supabase.storage.from('study-materials').remove([storagePath]);
  }
  await supabase.from('study_materials').delete().eq('id', id);
}

export async function syncVideoResourceToDB(vid: VideoResource): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from('video_resources').upsert(
    {
      id: vid.id,
      video_id: vid.videoId,
      youtube_url: vid.youtubeUrl,
      title: vid.title,
      channel_name: vid.channelName,
      duration_text: vid.durationText || null,
      category: vid.category,
      paper_type: vid.paperType,
      unit_number: vid.unitNumber,
      topic_title: vid.topicTitle,
      language: vid.language,
      relevance_note: vid.relevanceNote,
      playlist_name: vid.playlistName || null,
      is_recommended: vid.isRecommended,
      is_featured: vid.isFeatured,
      is_published: vid.isPublished,
    },
    { onConflict: 'id' }
  );
}

export async function deleteVideoResourceFromDB(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from('video_resources').delete().eq('id', id);
}

export async function syncMotivationToDB(mot: DailyMotivation): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from('daily_motivation').upsert(
    {
      id: mot.id,
      message_hi: mot.messageHi,
      message_en: mot.messageEn,
      category: mot.category,
      is_islamic_friendly: mot.isIslamicFriendly,
      verified_reference: mot.verifiedReference || null,
      publish_date: mot.publishDate,
      is_published: mot.isPublished,
    },
    { onConflict: 'id' }
  );
}

export async function syncStudyTaskToDB(task: StudyTask): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from('study_tasks').upsert(
    {
      id: task.id,
      student_id: task.studentId,
      paper_type: task.paperType,
      title: task.title,
      scheduled_date: task.scheduledDate,
      estimated_minutes: task.estimatedMinutes,
      is_completed: task.isCompleted,
      completed_at: task.completedAt || null,
    },
    { onConflict: 'id' }
  );
}

export async function logAuditEvent(
  actorId: string,
  action: string,
  entityType: string,
  entityId?: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action,
    entity_type: entityType,
    entity_id: entityId || null,
    metadata: metadata || {},
  });
}
