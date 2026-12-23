import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { folioQueryKeys } from '@folio/data';
import { spacingScale } from '@folio/design';
import { ORIGINAL_FRAMEWORKS, matchesSearchVi } from '@folio/domain';
import {
  ActionButton,
  EditorialCard,
  EditorialTextInput,
  ScreenShell,
  SectionHeading,
  SegmentedControl,
  StatusBadge,
} from '../../src/components/primitives';
import { useMobileAuth } from '../../src/lib/auth-context';

type PracticeTab = 'aptitude' | 'cases' | 'star';

export default function MobilePracticeScreen() {
  const queryClient = useQueryClient();
  const { session, api, colors } = useMobileAuth();
  const userId = session?.userId ?? 'anon';

  const [tab, setTab] = useState<PracticeTab>('aptitude');
  const [practiceSearch, setPracticeSearch] = useState('');
  const [visibleSetsCount, setVisibleSetsCount] = useState(20);
  const [visibleCasesCount, setVisibleCasesCount] = useState(20);
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});

  // STAR creation state
  const [starTitle, setStarTitle] = useState('');
  const [starAction, setStarAction] = useState('');
  const [starResult, setStarResult] = useState('');

  const aptitudeQuery = useQuery({
    queryKey: folioQueryKeys.aptitudeSets(userId),
    enabled: Boolean(session) && tab === 'aptitude',
    queryFn: () => api.getAptitude(),
  });

  const activeAttemptQuery = useQuery({
    queryKey: folioQueryKeys.aptitudeAttempt(userId, activeAttemptId ?? ''),
    enabled: Boolean(session && activeAttemptId),
    queryFn: () => api.getQuizAttempt(activeAttemptId!),
  });

  const casesQuery = useQuery({
    queryKey: folioQueryKeys.cases(userId, 'all'),
    enabled: Boolean(session) && tab === 'cases',
    queryFn: () => api.getCases(),
  });

  const interviewQuery = useQuery({
    queryKey: folioQueryKeys.interview(userId),
    enabled: Boolean(session) && tab === 'star',
    queryFn: () => api.getInterview(),
  });

  const startQuiz = useMutation({
    mutationFn: (params: { setId: string; mode: 'practice' | 'timed' }) =>
      api.startQuizAttempt(params.setId, params.mode),
    onSuccess: (res) => {
      setSelectedAnswers({});
      setActiveAttemptId(res.attempt.id);
    },
  });

  const submitQuiz = useMutation({
    mutationFn: () => api.submitQuizAttempt(activeAttemptId!, selectedAnswers),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: folioQueryKeys.aptitudeAttempt(userId, activeAttemptId ?? ''),
      });
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.aptitudeSets(userId) });
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
    },
  });

  const saveStar = useMutation({
    mutationFn: () =>
      api.upsertStarStory({
        title: starTitle.trim(),
        competencyTags: ['Leadership', 'Ownership'],
        situationMd: '',
        taskMd: '',
        actionMd: starAction.trim(),
        resultMd: starResult.trim(),
        metricsEvidence: '',
      }),
    onSuccess: () => {
      setStarTitle('');
      setStarAction('');
      setStarResult('');
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.interview(userId) });
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
    },
  });

  const activeQuiz = activeAttemptQuery.data;

  return (
    <ScreenShell
      eyebrow="Vòng 2, 3 & 4 — Thực chiến"
      title="Aptitude, Case Lab & STAR"
      subtitle="Toàn bộ câu hỏi và tình huống là nội dung luyện tập tự soạn nguyên bản."
      footer={
        tab === 'aptitude' && activeQuiz && activeQuiz.attempt.status === 'in_progress' ? (
          <ActionButton
            label={`Nộp bài (${Object.keys(selectedAnswers).length}/${activeQuiz.questions.length})`}
            loading={submitQuiz.isPending}
            onPress={() => submitQuiz.mutate()}
          />
        ) : undefined
      }
    >
      <SegmentedControl
        value={tab}
        onChange={(next) => {
          setTab(next);
          setActiveAttemptId(null);
        }}
        options={[
          { value: 'aptitude', label: 'Aptitude' },
          { value: 'cases', label: 'Case Lab' },
          { value: 'star', label: 'STAR' },
        ]}
      />

      {tab === 'aptitude' ? (
        activeQuiz ? (
          <>
            <View style={styles.rowBetween}>
              <StatusBadge
                label={
                  activeQuiz.attempt.status === 'submitted'
                    ? `Kết quả: ${activeQuiz.attempt.score_correct}/${activeQuiz.attempt.score_total}`
                    : activeQuiz.attempt.mode === 'timed'
                      ? 'Timed Mock'
                      : 'Luyện tập'
                }
                tone={activeQuiz.attempt.status === 'submitted' ? 'success' : 'primary'}
              />
              <ActionButton
                label="Quay lại danh sách"
                variant="secondary"
                onPress={() => setActiveAttemptId(null)}
              />
            </View>

            {activeQuiz.questions.map((q) => {
              const gradedItem = activeQuiz.attempt.graded_snapshot?.items?.find(
                (it) => it.question_id === q.id
              );
              return (
                <EditorialCard key={q.id}>
                  <Text style={[styles.metaText, { color: colors.primary }]}>
                    Câu {q.ordinal} · {q.skill_tag}
                  </Text>
                  <Text style={[styles.titleText, { color: colors.text }]}>{q.prompt_text}</Text>
                  <View style={styles.optionsCol}>
                    {q.options.map((opt) => {
                      const chosen =
                        (activeQuiz.attempt.status === 'submitted'
                          ? gradedItem?.selected_option_id
                          : selectedAnswers[q.id]) === opt.id;
                      return (
                        <ActionButton
                          key={opt.id}
                          label={`${opt.id}. ${opt.text}`}
                          variant={chosen ? 'primary' : 'secondary'}
                          disabled={activeQuiz.attempt.status === 'submitted'}
                          onPress={() =>
                            setSelectedAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                          }
                        />
                      );
                    })}
                  </View>
                  {gradedItem ? (
                    <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                      Đáp án đúng: {gradedItem.correct_option_id} — {gradedItem.explanation_text}
                    </Text>
                  ) : null}
                </EditorialCard>
              );
            })}
          </>
        ) : (
          <>
            <EditorialTextInput
              placeholder="Tìm trong 404 bộ đề Aptitude (Numerical, Verbal, SJT...)"
              value={practiceSearch}
              onChangeText={(txt) => {
                setPracticeSearch(txt);
                setVisibleSetsCount(20);
              }}
            />
            {(() => {
              const filteredSets = (aptitudeQuery.data?.questionSets ?? []).filter((qs) =>
                matchesSearchVi(`${qs.title} ${qs.category} ${qs.description}`, practiceSearch)
              );
              return (
                <>
                  <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                    Hiển thị {Math.min(visibleSetsCount, filteredSets.length)} /{' '}
                    {filteredSets.length} bộ đề
                  </Text>
                  {filteredSets.slice(0, visibleSetsCount).map((qs) => (
                    <EditorialCard key={qs.id}>
                      <View style={styles.rowBetween}>
                        <StatusBadge label={qs.category.toUpperCase()} tone="primary" />
                        <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                          {qs.question_count} câu · {Math.round(qs.time_limit_seconds / 60)} phút
                        </Text>
                      </View>
                      <Text style={[styles.titleText, { color: colors.text }]}>{qs.title}</Text>
                      <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                        {qs.description}
                      </Text>
                      <View style={styles.buttonRow}>
                        <ActionButton
                          label="Thi bấm giờ"
                          loading={startQuiz.isPending}
                          onPress={() => startQuiz.mutate({ setId: qs.id, mode: 'timed' })}
                        />
                        <ActionButton
                          label="Luyện tập"
                          variant="secondary"
                          onPress={() => startQuiz.mutate({ setId: qs.id, mode: 'practice' })}
                        />
                      </View>
                    </EditorialCard>
                  ))}
                  {visibleSetsCount < filteredSets.length ? (
                    <ActionButton
                      label={`Xem thêm đề (còn ${filteredSets.length - visibleSetsCount})`}
                      variant="secondary"
                      onPress={() => setVisibleSetsCount((c) => c + 20)}
                    />
                  ) : null}
                </>
              );
            })()}
          </>
        )
      ) : tab === 'cases' ? (
        <>
          <SectionHeading title="Đề luyện Case Mastery" />
          <EditorialTextInput
            placeholder="Tìm trong 509 tình huống Case (FMCG, Banking, Supply Chain...)"
            value={practiceSearch}
            onChangeText={(txt) => {
              setPracticeSearch(txt);
              setVisibleCasesCount(20);
            }}
          />
          {(() => {
            const filteredCases = (casesQuery.data?.cases ?? []).filter((c) =>
              matchesSearchVi(`${c.title} ${c.industry} ${c.category}`, practiceSearch)
            );
            return (
              <>
                <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                  Hiển thị {Math.min(visibleCasesCount, filteredCases.length)} /{' '}
                  {filteredCases.length} tình huống
                </Text>
                {filteredCases.slice(0, visibleCasesCount).map((c) => (
                  <EditorialCard key={c.id}>
                    <View style={styles.rowBetween}>
                      <StatusBadge label={c.industry} tone="primary" />
                      <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                        {c.estimated_minutes} phút
                      </Text>
                    </View>
                    <Text style={[styles.titleText, { color: colors.text }]}>{c.title}</Text>
                    <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                      {c.provenance_label}
                    </Text>
                  </EditorialCard>
                ))}
                {visibleCasesCount < filteredCases.length ? (
                  <ActionButton
                    label={`Xem thêm Case (còn ${filteredCases.length - visibleCasesCount})`}
                    variant="secondary"
                    onPress={() => setVisibleCasesCount((c) => c + 20)}
                  />
                ) : null}
              </>
            );
          })()}

          <SectionHeading title="6 Khung Framework nguyên bản" />
          {ORIGINAL_FRAMEWORKS.map((fw) => (
            <EditorialCard key={fw.id} subtle>
              <Text style={[styles.titleText, { color: colors.text }]}>{fw.name}</Text>
              <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                {fw.whenToUse}
              </Text>
              <Text style={[styles.metaText, { color: colors.text }]}>
                {fw.hypotheticalExample}
              </Text>
            </EditorialCard>
          ))}
        </>
      ) : (
        <>
          <EditorialCard>
            <Text style={[styles.titleText, { color: colors.text }]}>
              Lưu nhanh câu chuyện STAR riêng tư
            </Text>
            <EditorialTextInput
              label="Tiêu đề câu chuyện"
              value={starTitle}
              onChangeText={setStarTitle}
              placeholder="Ví dụ: Xử lý đứt hàng kênh GT..."
            />
            <EditorialTextInput
              label="Action cá nhân trực tiếp"
              multiline
              minLines={3}
              value={starAction}
              onChangeText={setStarAction}
              placeholder="Tôi đã trực tiếp thiết kế..."
            />
            <EditorialTextInput
              label="Result định lượng"
              multiline
              minLines={2}
              value={starResult}
              onChangeText={setStarResult}
              placeholder="Giảm 18% tỷ lệ thiếu hàng..."
            />
            <ActionButton
              label="Lưu vào ngân hàng STAR"
              disabled={starTitle.trim().length < 2}
              loading={saveStar.isPending}
              onPress={() => saveStar.mutate()}
            />
          </EditorialCard>

          <SectionHeading
            title={`Ngân hàng STAR của bạn (${interviewQuery.data?.starStories.length ?? 0})`}
          />
          {(interviewQuery.data?.starStories ?? []).map((st) => (
            <EditorialCard key={st.id}>
              <Text style={[styles.titleText, { color: colors.text }]}>{st.title}</Text>
              {st.action_md ? (
                <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                  Action: {st.action_md}
                </Text>
              ) : null}
              {st.result_md ? (
                <Text style={[styles.bodyText, { color: colors.text }]}>
                  Result: {st.result_md}
                </Text>
              ) : null}
            </EditorialCard>
          ))}
        </>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacingScale.sm,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacingScale.sm,
  },
  optionsCol: {
    gap: spacingScale.sm,
  },
  titleText: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 22,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
