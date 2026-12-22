import React, { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { folioQueryKeys } from '@folio/data';
import { spacingScale } from '@folio/design';
import { matchesSearchVi } from '@folio/domain';
import {
  ActionButton,
  EditorialCard,
  EditorialTextInput,
  FilterChip,
  ScreenShell,
  StatusBadge,
} from '../../src/components/primitives';
import { useMobileAuth } from '../../src/lib/auth-context';
import type { PersonalApplicationStatus } from '../../src/lib/api';

const STATUS_CYCLE: PersonalApplicationStatus[] = [
  'interested',
  'preparing',
  'applied',
  'assessment',
  'interview',
  'assessment_centre',
  'offer',
];

export default function MobileTrackerScreen() {
  const queryClient = useQueryClient();
  const { session, api, colors } = useMobileAuth();
  const userId = session?.userId ?? 'anon';

  const [query, setQuery] = useState('');
  const [market, setMarket] = useState<'all' | 'Việt Nam' | 'Quốc tế'>('all');

  const { data, isLoading, isError } = useQuery({
    queryKey: folioQueryKeys.applications(userId),
    enabled: Boolean(session),
    queryFn: () => api.getApplications(),
  });

  const upsertMutation = useMutation({
    mutationFn: (params: { programId: string; status: PersonalApplicationStatus }) =>
      api.upsertApplication({
        programId: params.programId,
        status: params.status,
        priority: 'high',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.applications(userId) });
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
    },
  });

  const appMap = new Map((data?.applications ?? []).map((a) => [a.program_id, a]));

  const filtered = (data?.programs ?? []).filter((p) => {
    if (market !== 'all' && p.market !== market) return false;
    return matchesSearchVi(`${p.company_name} ${p.program_name} ${p.industry}`, query);
  });

  return (
    <ScreenShell
      eyebrow={data ? filtered.length + " chương trình" : undefined}
      title="Theo dõi kỳ tuyển MT"
      subtitle="Đối chiếu hạn nộp với cổng tuyển dụng chính thức."
    >
      <EditorialTextInput
        placeholder="Tìm tập đoàn, chương trình, ngành..."
        value={query}
        onChangeText={setQuery}
      />

      <View style={styles.chipRow}>
        {(['all', 'Việt Nam', 'Quốc tế'] as const).map((m) => (
          <FilterChip
            key={m}
            label={m === 'all' ? 'Tất cả' : m}
            selected={market === m}
            onPress={() => setMarket(m)}
          />
        ))}
      </View>

      {isLoading ? <Text style={{ color: colors.textSecondary }}>Đang tải chương trình…</Text> : null}
      {isError ? <Text style={{ color: colors.textSecondary }}>Không tải được danh mục.</Text> : null}
      {data && !isError && filtered.length === 0 ? (
        <Text style={{ color: colors.textSecondary }}>
          {data.programs.length ? 'Không có chương trình phù hợp.' : 'Danh mục chưa có chương trình.'}
        </Text>
      ) : null}

      {filtered.map((prog) => {
        const currentApp = appMap.get(prog.id);
        const nextStatus: PersonalApplicationStatus = currentApp
          ? STATUS_CYCLE[(STATUS_CYCLE.indexOf(currentApp.status) + 1) % STATUS_CYCLE.length]!
          : 'preparing';

        return (
          <EditorialCard key={prog.id}>
            <View style={styles.rowBetween}>
              <Text style={[styles.companyText, { color: colors.primary }]}>
                {prog.company_name} · {prog.market}
              </Text>
              {currentApp ? <StatusBadge label={currentApp.status} tone="primary" /> : null}
            </View>

            <Text style={[styles.programTitle, { color: colors.text }]}>{prog.program_name}</Text>

            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              Ngành: {prog.industry} · Hạn nguồn ghi: {prog.original_deadline_text || 'Chưa xác minh'}
            </Text>

            {prog.source_reviewed_at ? (
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                Nguồn rà soát {prog.source_reviewed_at.split('-').reverse().join('/')}
              </Text>
            ) : null}

            <StatusBadge
              label={
                prog.verification_status === 'needs_reverification'
                  ? 'Cần đối chiếu cổng chính thức'
                  : prog.verification_status === 'closed_by_deadline'
                    ? 'Đã qua hạn ghi nhận'
                    : 'Chưa xác minh lịch mới'
              }
              tone={prog.verification_status === 'needs_reverification' ? 'warning' : 'neutral'}
            />

            <View style={styles.actionsRow}>
              <ActionButton
                label={currentApp ? `Chuyển → ${nextStatus}` : 'Ghim chuẩn bị'}
                variant={currentApp ? 'secondary' : 'primary'}
                onPress={() =>
                  upsertMutation.mutate({ programId: prog.id, status: nextStatus })
                }
              />
              {prog.official_portal_url ? (
                <ActionButton
                  label="Cổng tuyển"
                  variant="subtle"
                  onPress={() => {
                    void Linking.openURL(prog.official_portal_url!);
                  }}
                />
              ) : null}
            </View>
          </EditorialCard>
        );
      })}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacingScale.sm,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacingScale.sm,
  },
  companyText: {
    fontSize: 12,
    fontWeight: '700',
  },
  programTitle: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
  },
  metaText: {
    fontSize: 13,
    lineHeight: 19,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacingScale.sm,
    marginTop: 4,
  },
});
