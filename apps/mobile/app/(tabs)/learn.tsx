import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { folioQueryKeys } from '@folio/data';
import { spacingScale, typographyScale } from '@folio/design';
import { matchesSearchVi, type SrsRating } from '@folio/domain';
import {
  ActionButton,
  EditorialCard,
  EditorialTextInput,
  EmptyStateCard,
  FilterChip,
  ProgressBar,
  ScreenShell,
  SectionHeading,
  SegmentedControl,
  StatusBadge,
} from '../../src/components/primitives';
import { useMobileAuth } from '../../src/lib/auth-context';
import type { LibraryDocumentDetailResponse } from '../../src/lib/api';

type LearnSegment = 'roadmap' | 'library' | 'srs';

export default function MobileLearnScreen() {
  const queryClient = useQueryClient();
  const { session, api, colors } = useMobileAuth();
  const userId = session?.userId ?? 'anon';

  const [segment, setSegment] = useState<LearnSegment>('library');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleDocsCount, setVisibleDocsCount] = useState(20);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [readerPage, setReaderPage] = useState(1);

  // Roadmap state
  const [dailyMinutes, setDailyMinutes] = useState(45);
  const [focusRound, setFocusRound] = useState(2);

  // SRS state
  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);
  const [frontText, setFrontText] = useState('');
  const [backText, setBackText] = useState('');

  const roadmapQuery = useQuery({
    queryKey: folioQueryKeys.roadmap(userId),
    enabled: Boolean(session) && segment === 'roadmap',
    queryFn: () => api.getRoadmap(),
  });

  const libraryQuery = useQuery({
    queryKey: folioQueryKeys.library(userId, {}),
    enabled: Boolean(session) && segment === 'library',
    queryFn: () => api.getLibrary(),
  });

  const docDetailQuery = useQuery<LibraryDocumentDetailResponse>({
    queryKey: folioQueryKeys.document(userId, activeDocId ?? ''),
    enabled: Boolean(session && activeDocId),
    queryFn: () => api.getDocumentDetail(activeDocId!),
  });

  const flashcardsQuery = useQuery({
    queryKey: folioQueryKeys.flashcards(userId),
    enabled: Boolean(session) && segment === 'srs',
    queryFn: () => api.getFlashcards(),
  });

  const saveGoal = useMutation({
    mutationFn: () =>
      api.saveOnboardingGoal({
        dailyMinutes,
        focusRound,
        customTargetLabel: 'Lộ trình MT Mobile Sync',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.roadmap(userId) });
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
    },
  });

  const saveProgress = useMutation({
    mutationFn: (payload: { docId: string; page: number; total: number; bookmarked?: boolean }) =>
      api.saveReadingProgress(payload.docId, {
        currentPage: payload.page,
        totalPages: payload.total,
        bookmarked: payload.bookmarked,
      }),
    onSuccess: () => {
      if (activeDocId) {
        void queryClient.invalidateQueries({
          queryKey: folioQueryKeys.document(userId, activeDocId),
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['folio', userId, 'library'] });
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
    },
  });

  const reviewCard = useMutation({
    mutationFn: (params: { id: string; rating: SrsRating }) =>
      api.reviewFlashcard(params.id, params.rating),
    onSuccess: () => {
      setRevealedCardId(null);
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.flashcards(userId) });
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
    },
  });

  const addCard = useMutation({
    mutationFn: () =>
      api.createFlashcard({
        deckName: 'Trọng tâm MT',
        frontText: frontText.trim(),
        backText: backText.trim(),
        roundNumber: 2,
      }),
    onSuccess: () => {
      setFrontText('');
      setBackText('');
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.flashcards(userId) });
    },
  });

  const filteredDocs = (libraryQuery.data?.documents ?? []).filter((d) =>
    matchesSearchVi(`${d.title} ${d.summary} ${d.category}`, searchQuery)
  );

  const dueCards = (flashcardsQuery.data?.flashcards ?? []).filter((c) => c.is_due);

  const activeSections = docDetailQuery.data?.document.sections ?? [];
  const totalPages = Math.max(1, activeSections.length);
  const safeReaderPage = Math.min(totalPages, Math.max(1, readerPage));
  const activeSection = activeSections[safeReaderPage - 1];

  return (
    <ScreenShell
      eyebrow="Học liệu & Nền tảng"
      title="Lộ trình, Thư viện & SRS"
      subtitle="Đồng bộ tiến độ đọc và thẻ ghi nhớ theo thời gian thực với Web."
    >
      <SegmentedControl
        value={segment}
        onChange={setSegment}
        options={[
          { value: 'library', label: 'Thư viện' },
          { value: 'roadmap', label: 'Lộ trình' },
          { value: 'srs', label: 'SRS' },
        ]}
      />

      {segment === 'library' ? (
        <>
          <EditorialCard accentBorder>
            <StatusBadge label="3D WebGL · LaTeX · Game MT" tone="primary" />
            <Text style={[styles.docTitle, { color: colors.text }]}>
              Phòng Mô hình 3D, 30 Công thức LaTeX &amp; Game MT Executive Tycoon
            </Text>
            <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
              Mở trình tương tác 3D xoay 360° và game điều hành doanh nghiệp 6 quý trực tiếp trên trình duyệt tích hợp.
            </Text>
            <ActionButton
              label="Mở Phòng 3D & Game MT"
              variant="secondary"
              onPress={() =>
                void WebBrowser.openBrowserAsync('https://folio-mt-staging.vercel.app/library')
              }
            />
          </EditorialCard>

          <EditorialTextInput
            placeholder="Tìm trong 213 tài liệu (4 vong, MECE, Unilever...)"
            value={searchQuery}
            onChangeText={(txt) => {
              setSearchQuery(txt);
              setVisibleDocsCount(20);
            }}
          />
          {filteredDocs.length === 0 ? (
            <EmptyStateCard
              title="Không có tài liệu phù hợp"
              description="Thử xóa bộ lọc từ khóa tìm kiếm."
            />
          ) : (
            <>
              <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>
                Hiển thị {Math.min(visibleDocsCount, filteredDocs.length)} / {filteredDocs.length}{' '}
                tài liệu
              </Text>
              {filteredDocs.slice(0, visibleDocsCount).map((doc) => (
                <EditorialCard key={doc.id}>
                  <View style={styles.chipRow}>
                    <StatusBadge label={`Vòng ${doc.round_number}`} tone="primary" />
                    <StatusBadge label={doc.category} tone="neutral" />
                  </View>
                  <Text style={[styles.docTitle, { color: colors.text }]}>{doc.title}</Text>
                  <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                    {doc.summary}
                  </Text>
                  <ActionButton
                    label={
                      Number(doc.percent_complete) > 0
                        ? `Đọc tiếp (${Math.round(Number(doc.percent_complete))}%)`
                        : 'Mở trình đọc toàn màn hình'
                    }
                    variant="secondary"
                    onPress={() => {
                      setReaderPage(doc.current_page || 1);
                      setActiveDocId(doc.id);
                    }}
                  />
                </EditorialCard>
              ))}
              {visibleDocsCount < filteredDocs.length ? (
                <ActionButton
                  label={`Xem thêm tài liệu (còn ${filteredDocs.length - visibleDocsCount})`}
                  variant="secondary"
                  onPress={() => setVisibleDocsCount((c) => c + 20)}
                />
              ) : null}
            </>
          )}
        </>
      ) : segment === 'roadmap' ? (
        <>
          <EditorialCard>
            <Text style={[styles.docTitle, { color: colors.text }]}>
              Điều chỉnh quỹ thời gian mỗi ngày
            </Text>
            <View style={styles.chipRow}>
              {[30, 45, 60, 90].map((mins) => (
                <FilterChip
                  key={mins}
                  label={`${mins}p/ngày`}
                  selected={dailyMinutes === mins}
                  onPress={() => setDailyMinutes(mins)}
                />
              ))}
            </View>
            <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>
              Vòng ưu tiên hiện tại
            </Text>
            <View style={styles.chipRow}>
              {[1, 2, 3, 4].map((r) => (
                <FilterChip
                  key={r}
                  label={`Vòng ${r}`}
                  selected={focusRound === r}
                  onPress={() => setFocusRound(r)}
                />
              ))}
            </View>
            <ActionButton
              label="Lưu mục tiêu lộ trình"
              loading={saveGoal.isPending}
              onPress={() => saveGoal.mutate()}
            />
          </EditorialCard>

          {(roadmapQuery.data?.rounds ?? []).map((r) => (
            <EditorialCard key={r.roundNumber}>
              <View style={styles.rowBetween}>
                <Text style={[styles.docTitle, { color: colors.text }]}>{r.titleVi}</Text>
                <StatusBadge label={`${r.progress.percent}%`} tone="primary" />
              </View>
              <Text style={[styles.bodyText, { color: colors.textSecondary }]}>{r.subtitleVi}</Text>
              <ProgressBar percent={r.progress.percent} />
            </EditorialCard>
          ))}
        </>
      ) : (
        <>
          <SectionHeading title={`Ôn thẻ đến hạn (${dueCards.length})`} />
          {dueCards.length === 0 ? (
            <EmptyStateCard
              title="Đã hoàn tất thẻ đến hạn hôm nay"
              description="Bạn có thể tự soạn thêm thẻ khái niệm mới ngay bên dưới."
            />
          ) : (
            dueCards.slice(0, 1).map((card) => {
              const revealed = revealedCardId === card.id;
              return (
                <EditorialCard key={card.id} accentBorder>
                  <StatusBadge label={card.deck_name} tone="primary" />
                  <Text style={[styles.docTitle, { color: colors.text }]}>{card.front_text}</Text>
                  {revealed ? (
                    <>
                      <Text style={[styles.bodyText, { color: colors.text }]}>
                        {card.back_text}
                      </Text>
                      <View style={styles.chipRow}>
                        {(['again', 'hard', 'good', 'easy'] as const).map((rating) => (
                          <ActionButton
                            key={rating}
                            label={rating.toUpperCase()}
                            variant={rating === 'good' ? 'primary' : 'secondary'}
                            onPress={() => reviewCard.mutate({ id: card.id, rating })}
                          />
                        ))}
                      </View>
                    </>
                  ) : (
                    <ActionButton
                      label="Lật mặt sau"
                      variant="secondary"
                      onPress={() => setRevealedCardId(card.id)}
                    />
                  )}
                </EditorialCard>
              );
            })
          )}

          <SectionHeading title="Tạo thẻ ghi nhớ mới" />
          <EditorialCard>
            <EditorialTextInput
              label="Mặt trước (Câu hỏi)"
              value={frontText}
              onChangeText={setFrontText}
              placeholder="Khái niệm hoặc công thức..."
            />
            <EditorialTextInput
              label="Mặt sau (Giải thích)"
              multiline
              minLines={3}
              value={backText}
              onChangeText={setBackText}
              placeholder="Đáp án chuẩn..."
            />
            <ActionButton
              label="Thêm thẻ SRS"
              disabled={frontText.trim().length < 2 || backText.trim().length < 2}
              loading={addCard.isPending}
              onPress={() => addCard.mutate()}
            />
          </EditorialCard>
        </>
      )}

      {/* Full-Screen Native Reader Modal */}
      <Modal
        visible={Boolean(activeDocId)}
        animationType="slide"
        onRequestClose={() => setActiveDocId(null)}
      >
        <SafeAreaView style={[styles.modalRoot, { backgroundColor: colors.bg }]}>
          <View style={[styles.readerTopBar, { borderBottomColor: colors.border }]}>
            <ActionButton
              label="Đóng"
              variant="secondary"
              onPress={() => setActiveDocId(null)}
            />
            <Text numberOfLines={1} style={[styles.readerMeta, { color: colors.textSecondary }]}>
              Trang {safeReaderPage} / {totalPages}
            </Text>
            {docDetailQuery.data ? (
              <ActionButton
                label={docDetailQuery.data.progress.bookmarked ? 'Đã lưu' : 'Lưu trang'}
                variant="subtle"
                onPress={() =>
                  saveProgress.mutate({
                    docId: activeDocId!,
                    page: safeReaderPage,
                    total: totalPages,
                    bookmarked: !docDetailQuery.data?.progress.bookmarked,
                  })
                }
              />
            ) : null}
          </View>

          <ScrollView contentContainerStyle={styles.readerBody}>
            <Text style={[styles.readerHeading, { color: colors.text }]}>
              {activeSection?.heading ?? docDetailQuery.data?.document.title ?? 'Đang tải...'}
            </Text>
            <Text style={[styles.readerProse, { color: colors.text }]}>
              {activeSection?.body ?? docDetailQuery.data?.document.summary ?? ''}
            </Text>
          </ScrollView>

          <View style={[styles.readerBottomBar, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
            <ActionButton
              label="Trang trước"
              variant="secondary"
              disabled={safeReaderPage <= 1}
              onPress={() => {
                const next = Math.max(1, safeReaderPage - 1);
                setReaderPage(next);
                if (activeDocId) {
                  saveProgress.mutate({ docId: activeDocId, page: next, total: totalPages });
                }
              }}
            />
            <ActionButton
              label="Trang tiếp"
              disabled={safeReaderPage >= totalPages}
              onPress={() => {
                const next = Math.min(totalPages, safeReaderPage + 1);
                setReaderPage(next);
                if (activeDocId) {
                  saveProgress.mutate({ docId: activeDocId, page: next, total: totalPages });
                }
              }}
            />
          </View>
        </SafeAreaView>
      </Modal>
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
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacingScale.sm,
  },
  docTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 21,
  },
  metaLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  modalRoot: {
    flex: 1,
  },
  readerTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacingScale.lg,
    paddingVertical: spacingScale.sm,
    borderBottomWidth: 1,
    gap: spacingScale.sm,
  },
  readerMeta: {
    flex: 1,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '600',
  },
  readerBody: {
    padding: spacingScale.xl,
    gap: spacingScale.md,
  },
  readerHeading: {
    fontSize: 21,
    fontWeight: '700',
    lineHeight: 28,
  },
  readerProse: {
    fontSize: typographyScale.mobile.readerBody,
    lineHeight: Math.round(
      typographyScale.mobile.readerBody * typographyScale.mobile.readerLineHeight
    ),
  },
  readerBottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacingScale.lg,
    paddingVertical: spacingScale.md,
    borderTopWidth: 1,
  },
});
