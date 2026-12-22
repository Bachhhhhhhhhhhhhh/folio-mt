import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { folioQueryKeys } from '@folio/data';
import { spacingScale, typographyScale } from '@folio/design';
import { formatDateVi } from '@folio/domain';
import {
  ActionButton,
  EditorialCard,
  EmptyStateCard,
  ErrorBanner,
  ProgressBar,
  ScreenShell,
  SectionHeading,
  StatusBadge,
} from '../../src/components/primitives';
import { useMobileAuth } from '../../src/lib/auth-context';
import type { TodayDashboardResponse } from '../../src/lib/api';

export default function MobileTodayScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session, api, colors } = useMobileAuth();
  const userId = session?.userId ?? 'anon';

  const { data, isLoading, error, refetch } = useQuery<TodayDashboardResponse>({
    queryKey: folioQueryKeys.today(userId),
    enabled: Boolean(session && session.membershipStatus === 'active'),
    queryFn: () => api.getToday(),
  });

  const completeTask = useMutation({
    mutationFn: (task: TodayDashboardResponse['todayTasks'][number]) =>
      api.upsertTask({
        id: task.id,
        title: task.title,
        roundNumber: task.round_number,
        skillTag: task.skill_tag,
        status: 'done',
        dueDate: task.due_date,
        estimatedMinutes: task.estimated_minutes,
        linkedRoute: task.linked_route,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.roadmap(userId) });
    },
  });

  const navigatePrimaryCta = (kind: string) => {
    if (kind === 'quiz' || kind === 'case') {
      router.push('/(tabs)/practice');
    } else if (kind === 'onboarding' || kind === 'reading' || kind === 'starter' || kind === 'task') {
      router.push('/(tabs)/learn');
    } else {
      router.push('/(tabs)/learn');
    }
  };

  const firstName = session?.displayName?.split('(')[0]?.trim() ?? 'Ứng viên MT';

  return (
    <ScreenShell
      eyebrow="Không gian cá nhân"
      title={`Chào ${firstName}`}
      subtitle={
        data?.goal
          ? `${data.goal.custom_target_label || 'Kỳ MT 2026–2027'} · ${data.goal.daily_minutes} phút/ngày · Ưu tiên Vòng ${data.goal.focus_round}`
          : 'Thiết lập mục tiêu MT và bắt đầu lộ trình 4 vòng.'
      }
    >
      {error ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Không thể tải trang Hôm nay.'}
          onRetry={() => void refetch()}
        />
      ) : null}

      {isLoading || !data ? (
        <EditorialCard subtle>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            Đang đồng bộ tiến độ cá nhân...
          </Text>
        </EditorialCard>
      ) : (
        <>
          {/* Single Primary CTA */}
          <EditorialCard accentBorder>
            <View style={styles.rowBetween}>
              <StatusBadge label="Bước tiếp theo" tone="primary" />
              {data.studySummary.dueFlashcardsCount > 0 ? (
                <StatusBadge
                  label={`${data.studySummary.dueFlashcardsCount} thẻ SRS đến hạn`}
                  tone="warning"
                />
              ) : null}
            </View>
            <Text style={[styles.cardHeading, { color: colors.text }]}>
              {data.primaryAction.title}
            </Text>
            <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
              {data.primaryAction.subtitle}
            </Text>
            <ActionButton
              label={data.primaryAction.label}
              onPress={() => navigatePrimaryCta(data.primaryAction.kind)}
            />
          </EditorialCard>

          {/* 4-Round Progress Stepper */}
          <SectionHeading title="Tiến độ 4 vòng ứng tuyển" />
          <EditorialCard>
            {data.rounds.map((r) => (
              <View key={r.roundNumber} style={styles.roundItem}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.roundTitle, { color: colors.text }]}>{r.titleVi}</Text>
                  <Text style={[styles.metaText, { color: colors.primary }]}>
                    {r.progress.completedItems}/{r.progress.totalItems} ({r.progress.percent}%)
                  </Text>
                </View>
                <ProgressBar percent={r.progress.percent} />
              </View>
            ))}
          </EditorialCard>

          {/* Today's Tasks */}
          <SectionHeading title="Nhiệm vụ ưu tiên" meta="Chạm để hoàn thành" />
          {data.todayTasks.length === 0 ? (
            <EmptyStateCard
              title={
                data.completedTasksCount > 0
                  ? `Đã hoàn thành ${data.completedTasksCount} công việc`
                  : 'Chưa có công việc nào'
              }
              description="Mở mục Học liệu → Lộ trình để thiết lập kế hoạch tự động."
              actionLabel="Mở Lộ trình"
              onAction={() => router.push('/(tabs)/learn')}
            />
          ) : (
            <EditorialCard>
              {data.todayTasks.map((task) => (
                <Pressable
                  key={task.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: false }}
                  accessibilityLabel={`Đánh dấu hoàn thành ${task.title}`}
                  onPress={() => completeTask.mutate(task)}
                  style={[styles.taskRow, { borderBottomColor: colors.border }]}
                >
                  <View style={[styles.checkboxCircle, { borderColor: colors.primary }]} />
                  <View style={styles.flexOne}>
                    <Text style={[styles.taskTitle, { color: colors.text }]}>{task.title}</Text>
                    <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                      Vòng {task.round_number} · {task.estimated_minutes} phút
                      {task.due_date ? ` · ${formatDateVi(task.due_date)}` : ''}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </EditorialCard>
          )}

          {/* Honest Study Summary */}
          <SectionHeading title="Thời gian thực học" />
          <EditorialCard subtle>
            {data.studySummary.recordedSessionsCount === 0 ? (
              <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                Chưa có phiên thực học nào được ghi nhận. Hệ thống chỉ thống kê thời gian làm bài và
                ôn thẻ thật (không tạo điểm streak giả).
              </Text>
            ) : (
              <View style={styles.rowBetween}>
                <View>
                  <Text style={[styles.metaText, { color: colors.textSecondary }]}>Hôm nay</Text>
                  <Text style={[styles.cardHeading, { color: colors.text }]}>
                    {data.studySummary.todayMinutes} phút
                  </Text>
                </View>
                <View>
                  <Text style={[styles.metaText, { color: colors.textSecondary }]}>7 ngày qua</Text>
                  <Text style={[styles.cardHeading, { color: colors.text }]}>
                    {data.studySummary.weekMinutes} phút
                  </Text>
                </View>
              </View>
            )}
          </EditorialCard>

          {/* Tracked MT Deadlines */}
          {data.trackedDeadlines.length > 0 ? (
            <>
              <SectionHeading title="Hồ sơ MT đang theo dõi" />
              <EditorialCard>
                {data.trackedDeadlines.map((d) => (
                  <View key={d.id} style={styles.deadlineRow}>
                    <Text style={[styles.taskTitle, { color: colors.text }]}>
                      {d.company_name} — {d.program_name}
                    </Text>
                    <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                      Trạng thái: {d.status}
                      {d.official_deadline_text ? ` · Nguồn ghi: ${d.official_deadline_text}` : ''}
                    </Text>
                  </View>
                ))}
              </EditorialCard>
            </>
          ) : null}
        </>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacingScale.sm,
  },
  cardHeading: {
    fontSize: typographyScale.mobile.headingSm,
    fontWeight: '700',
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 21,
  },
  metaText: {
    fontSize: 12,
  },
  roundItem: {
    gap: 6,
    paddingVertical: 4,
  },
  roundTitle: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  taskRow: {
    minHeight: typographyScale.minTouchTargetPx,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacingScale.md,
    paddingVertical: spacingScale.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  checkboxCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  deadlineRow: {
    gap: 3,
    paddingVertical: 6,
  },
});
