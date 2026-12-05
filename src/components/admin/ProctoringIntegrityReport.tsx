import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronDown, ChevronUp, Clock, Eye, ShieldAlert } from 'lucide-react';
import { formatDuration } from '../../lib/examEngine';
import { buildAdminIntegrityReport, computeRiskLevel } from '../../lib/proctoring';
import { ExamAttemptRecord } from '../../types';

interface Props {
  attempt: ExamAttemptRecord;
  onUpdateDecision?: (
    attemptId: string,
    decision: 'pending' | 'cleared' | 'flagged',
    note?: string
  ) => void;
  defaultExpanded?: boolean;
}

export const ProctoringIntegrityReport: React.FC<Props> = ({
  attempt,
  onUpdateDecision,
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const report = useMemo(
    () => buildAdminIntegrityReport(attempt.proctoringEvents || [], attempt.startedAt),
    [attempt.proctoringEvents, attempt.startedAt]
  );
  const risk = attempt.riskLevel || computeRiskLevel(attempt.proctoringEvents || []);

  const interpretationBadge =
    report.interpretation === 'Repeated unusual activity — manual review suggested.'
      ? 'bg-rose-100 text-rose-800 border-rose-300'
      : report.interpretation === 'Some unusual activity recorded.'
      ? 'bg-amber-100 text-amber-800 border-amber-300'
      : 'bg-emerald-50 text-emerald-800 border-emerald-200';

  return (
    <div className="card-premium p-5 space-y-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#18243D]/10 pb-3">
        <div className="space-y-1">
          <div className="font-heading font-bold text-sm">{attempt.examTitle}</div>
          <div className="text-[#18243D]/65">
            Student ID: <code>{attempt.studentId}</code> • Attempt ID: <code>{attempt.id}</code>
          </div>
          <div className="text-[#18243D]/65 flex flex-wrap items-center gap-2">
            <span>
              Score: <strong>{attempt.obtainedMarks}/{attempt.totalMarks}</strong> ({attempt.accuracyPct}%)
            </span>
            <span>•</span>
            <span>Duration: {formatDuration(attempt.activeTimeSeconds)}</span>
            <span>•</span>
            <span>
              Submitted:{' '}
              {attempt.submittedAt
                ? new Date(attempt.submittedAt).toLocaleString()
                : 'In Progress'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className={`px-3 py-1 rounded-full border font-semibold ${interpretationBadge}`}>
            {report.interpretation}
          </span>
          <span className="px-2.5 py-1 rounded-full border bg-[#FAF8F5] font-semibold text-[#18243D]/80">
            Priority: {risk}
          </span>
          {onUpdateDecision && (
            <select
              value={attempt.adminReviewDecision || 'pending'}
              onChange={(e) =>
                onUpdateDecision(
                  attempt.id,
                  e.target.value as 'pending' | 'cleared' | 'flagged'
                )
              }
              className="px-2.5 py-1 rounded-lg border font-semibold bg-white"
            >
              <option value="pending">Review: Pending</option>
              <option value="cleared">Decision: Cleared</option>
              <option value="flagged">Decision: Flagged</option>
            </select>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#18243D] text-white font-semibold"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{expanded ? 'Hide Integrity Report' : 'View Integrity Report'}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* A. SUMMARY */}
      <div className="space-y-1.5">
        <div className="font-semibold text-[#0A1F44]">A. Recorded Event Summary</div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
          <div className="p-2 rounded-lg bg-[#FAF8F5]">
            Total Events: <strong>{report.summary.totalEvents}</strong>
          </div>
          <div className="p-2 rounded-lg bg-[#FAF8F5]">
            Tab Switches: <strong>{report.summary.tabSwitches}</strong>
          </div>
          <div className="p-2 rounded-lg bg-[#FAF8F5]">
            Background Events: <strong>{report.summary.backgroundEvents}</strong>
          </div>
          <div className="p-2 rounded-lg bg-[#FAF8F5]">
            Window Focus Losses: <strong>{report.summary.windowFocusLosses}</strong>
          </div>
          <div className="p-2 rounded-lg bg-[#FAF8F5]">
            Fullscreen Exits: <strong>{report.summary.fullscreenExits}</strong>
          </div>
          <div className="p-2 rounded-lg bg-[#FAF8F5]">
            Face Warnings: <strong>{report.summary.faceMissingWarnings}</strong>
          </div>
          <div className="p-2 rounded-lg bg-[#FAF8F5]">
            Multiple Face Warnings: <strong>{report.summary.multipleFaceWarnings}</strong>
          </div>
          <div className="p-2 rounded-lg bg-[#FAF8F5]">
            Camera Interruptions: <strong>{report.summary.cameraInterruptions}</strong>
          </div>
          <div className="p-2 rounded-lg bg-[#FAF8F5]">
            Total Warnings Shown: <strong>{report.summary.totalWarnings}</strong>
          </div>
          <div className="p-2 rounded-lg bg-[#FAF8F5]">
            Observed Background: <strong>{report.summary.totalBackgroundDurationSeconds}s</strong>
          </div>
        </div>
      </div>

      {expanded && (
        <div className="space-y-5 pt-2 border-t border-[#18243D]/10">
          {/* B. QUESTION-WISE BREAKDOWN */}
          <div className="space-y-2">
            <div className="font-semibold text-[#0A1F44]">B. Question-Wise Behaviour Breakdown</div>
            {report.questionBreakdown.length === 0 ? (
              <div className="p-3 rounded-xl bg-[#FAF8F5] text-[#18243D]/65">
                No question-linked proctoring events recorded.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {report.questionBreakdown.map((qb) => (
                  <div
                    key={qb.questionNumber}
                    className="p-3 rounded-xl bg-[#FAF8F5] border border-[#18243D]/10 space-y-1 text-[11px]"
                  >
                    <div className="font-bold text-[#0A1F44]">
                      {qb.questionNumber > 0
                        ? `Question ${String(qb.questionNumber).padStart(2, '0')}`
                        : 'Session / Pre-Question'}
                    </div>
                    {qb.tabSwitches > 0 && <div>• Tab switch: {qb.tabSwitches} times</div>}
                    {qb.backgroundEvents > 0 && <div>• Background/Hidden: {qb.backgroundEvents} times</div>}
                    {qb.windowFocusLosses > 0 && <div>• Focus lost: {qb.windowFocusLosses} times</div>}
                    {qb.fullscreenExits > 0 && <div>• Fullscreen exit: {qb.fullscreenExits} event(s)</div>}
                    {qb.faceMissing > 0 && <div>• Face missing: {qb.faceMissing} event(s)</div>}
                    {qb.multipleFaces > 0 && <div>• Multiple faces: {qb.multipleFaces} event(s)</div>}
                    {qb.headPoseChanges > 0 && <div>• Head direction change: {qb.headPoseChanges} event(s)</div>}
                    {qb.possiblePhone > 0 && <div>• Possible phone object: {qb.possiblePhone} event(s)</div>}
                    {qb.cameraInterruptions > 0 && (
                      <div>• Camera interruption: {qb.cameraInterruptions} event(s)</div>
                    )}
                    {qb.totalHiddenDurationSeconds > 0 && (
                      <div>• Total hidden/missing duration: {qb.totalHiddenDurationSeconds} seconds</div>
                    )}
                    <div>• Warnings shown: {qb.warningsShown}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* C. CHRONOLOGICAL TIMELINE */}
          <div className="space-y-2">
            <div className="font-semibold text-[#0A1F44] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>C. Chronological Event Timeline</span>
            </div>
            {report.timeline.length === 0 ? (
              <div className="p-3 rounded-xl bg-[#FAF8F5] text-[#18243D]/65">
                No events recorded in timeline.
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto rounded-xl border border-[#18243D]/10">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-[#FAF8F5] border-b sticky top-0">
                    <tr>
                      <th className="p-2">Timestamp</th>
                      <th className="p-2">Event</th>
                      <th className="p-2">Question</th>
                      <th className="p-2">Duration</th>
                      <th className="p-2">Warning</th>
                      <th className="p-2">Confidence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.timeline.map((ev) => (
                      <tr key={ev.id} className="border-b last:border-0">
                        <td className="p-2 whitespace-nowrap">
                          {new Date(ev.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="p-2 font-medium">
                          {ev.labelHi} <span className="text-[#18243D]/50">({ev.eventType})</span>
                        </td>
                        <td className="p-2">
                          {ev.questionNumber ? `Q${String(ev.questionNumber).padStart(2, '0')}` : '—'}
                        </td>
                        <td className="p-2">
                          {ev.durationSeconds !== null ? `${ev.durationSeconds}s` : '—'}
                        </td>
                        <td className="p-2">{ev.warningShown ? 'Shown' : 'Logged'}</td>
                        <td className="p-2">
                          {ev.detectionConfidence !== null
                            ? `${Math.round(ev.detectionConfidence * 100)}%`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* D. ANALYTICS */}
          <div className="space-y-2">
            <div className="font-semibold text-[#0A1F44]">D. Behaviour Analytics</div>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#18243D]/10">
                <div className="font-semibold mb-2 text-[11px]">Events per Question</div>
                {report.analytics.eventsPerQuestion.length === 0 ? (
                  <div className="text-[11px] text-[#18243D]/60 py-6 text-center">
                    No question-level events to chart.
                  </div>
                ) : (
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={report.analytics.eventsPerQuestion}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="question" tick={{ fontSize: 10 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="events" fill="#18243D" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#18243D]/10 space-y-2 text-[11px]">
                <div className="font-semibold">Pattern &amp; Frequency Summary</div>
                <div>Warning frequency: <strong>{report.analytics.warningFrequency}</strong></div>
                <div>Observed background duration: <strong>{report.analytics.backgroundDurationSeconds}s</strong></div>
                <div>
                  Questions with repeated signals:{' '}
                  <strong>
                    {report.analytics.unusualQuestions.length > 0
                      ? report.analytics.unusualQuestions
                          .map((q) => `Q${String(q).padStart(2, '0')}`)
                          .join(', ')
                      : 'None'}
                  </strong>
                </div>
                {report.analytics.repeatedPatterns.length > 0 ? (
                  <ul className="list-disc pl-4 space-y-0.5 text-amber-900">
                    {report.analytics.repeatedPatterns.map((p, idx) => (
                      <li key={idx}>{p}</li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-emerald-700">No repeated unusual behaviour patterns detected.</div>
                )}
              </div>
            </div>
          </div>

          {/* E. FINAL ADMIN INTERPRETATION */}
          <div className="p-3.5 rounded-xl bg-[#E9E3F7]/40 border border-[#18243D]/15 space-y-1">
            <div className="font-semibold text-[#0A1F44] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              <span>E. Final Admin Interpretation: {report.interpretation}</span>
            </div>
            <p className="text-[11px] text-[#18243D]/80">{report.interpretationNote}</p>
            <p className="text-[10px] text-[#18243D]/60">
              Note: Detected events (browser visibility/focus/fullscreen/on-device face signals) are factual telemetry;
              interpretation categories are review guidance only and never constitute automated proof of misconduct.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
