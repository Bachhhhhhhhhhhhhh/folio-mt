'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Eye, Plus, Save, Search, Trash2 } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { formatDateVi, type SrsRating } from '@folio/domain';
import { Badge, Button, EmptyState, PageHeader, Panel } from '@/components/ui';

interface NoteRow {
  id: string;
  owner_id: string;
  title: string;
  content_md: string;
  tags: string[];
  round_number: number | null;
  version: number;
  updated_at: string;
  is_owner: boolean;
}

interface FlashcardRow {
  id: string;
  deck_name: string;
  front_text: string;
  back_text: string;
  round_number: number;
  ease_factor: string;
  interval_days: number;
  repetitions: number;
  due_at: string;
  is_due: boolean;
}

export function NotesClient({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'notes' | 'srs'>('notes');
  const [search, setSearch] = useState('');

  // Notes editor state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [contentMd, setContentMd] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [expectedVersion, setExpectedVersion] = useState<number | undefined>(undefined);
  const [saveBadge, setSaveBadge] = useState<string>('Riêng tư');
  const [conflictServerNote, setConflictServerNote] = useState<{
    id: string;
    version: number;
    title: string;
    content_md: string;
  } | null>(null);

  // Flashcards state
  const [deckName, setDeckName] = useState('Công thức Numerical & Case');
  const [frontText, setFrontText] = useState('');
  const [backText, setBackText] = useState('');
  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);

  const notesQuery = useQuery<{ notes: NoteRow[] }>({
    queryKey: [...folioQueryKeys.notes(userId), search],
    queryFn: async () => {
      const url = search.trim()
        ? `/api/notes?q=${encodeURIComponent(search.trim())}`
        : '/api/notes';
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('NOTES_LOAD_FAILED');
      return res.json();
    },
  });

  const flashcardsQuery = useQuery<{ flashcards: FlashcardRow[] }>({
    queryKey: folioQueryKeys.flashcards(userId),
    queryFn: async () => {
      const res = await fetch('/api/flashcards', { cache: 'no-store' });
      if (!res.ok) throw new Error('FLASHCARDS_LOAD_FAILED');
      return res.json();
    },
  });

  const selectNote = (note: NoteRow) => {
    setSelectedId(note.id);
    setTitle(note.title);
    setContentMd(note.content_md);
    setTagsInput((note.tags ?? []).join(', '));
    setExpectedVersion(note.version);
    setConflictServerNote(null);
    setSaveBadge(`Phiên bản v${note.version}`);
  };

  const resetNewNote = () => {
    setSelectedId(null);
    setTitle('');
    setContentMd('');
    setTagsInput('');
    setExpectedVersion(undefined);
    setConflictServerNote(null);
    setSaveBadge('Bản nháp mới');
  };

  const handleSaveNote = async (opts?: { forceOverwrite?: boolean; keepBothCopy?: boolean }) => {
    if (!title.trim()) return;
    setSaveBadge('Đang lưu...');
    const res = await fetch('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: opts?.keepBothCopy ? undefined : selectedId ?? undefined,
        title: opts?.keepBothCopy ? `${title.trim()} (Bản giữ song song)` : title.trim(),
        contentMd,
        tags: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        expectedVersion: opts?.keepBothCopy ? undefined : expectedVersion,
        forceOverwrite: Boolean(opts?.forceOverwrite),
      }),
    });

    if (res.status === 409) {
      const conflict = (await res.json()) as {
        serverNote: { id: string; version: number; title: string; content_md: string };
      };
      setConflictServerNote(conflict.serverNote);
      setSaveBadge('Phát hiện xung đột phiên bản!');
      return;
    }

    const json = (await res.json()) as { ok?: boolean; note?: NoteRow };
    if (res.ok && json.note) {
      setSelectedId(json.note.id);
      setExpectedVersion(json.note.version);
      setConflictServerNote(null);
      setSaveBadge(`Đã lưu v${json.note.version}`);
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.notes(userId) });
    }
  };

  const deleteNote = useMutation({
    mutationFn: async (id: string) => {
      await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', id }),
      });
    },
    onSuccess: () => {
      resetNewNote();
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.notes(userId) });
    },
  });

  const createFlashcard = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deckName,
          frontText,
          backText,
          roundNumber: 2,
        }),
      });
      if (!res.ok) throw new Error('CREATE_CARD_FAILED');
      return res.json();
    },
    onSuccess: () => {
      setFrontText('');
      setBackText('');
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.flashcards(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
    },
  });

  const reviewFlashcard = useMutation({
    mutationFn: async (params: { flashcardId: string; rating: SrsRating }) => {
      const res = await fetch('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'review', ...params }),
      });
      if (!res.ok) throw new Error('REVIEW_FAILED');
      return res.json();
    },
    onSuccess: () => {
      setRevealedCardId(null);
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.flashcards(userId) });
      queryClient.invalidateQueries({ queryKey: folioQueryKeys.today(userId) });
    },
  });

  const notes = notesQuery.data?.notes ?? [];
  const cards = flashcardsQuery.data?.flashcards ?? [];
  const dueCards = cards.filter((c) => c.is_due);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sổ tay kiến thức & Lặp lại ngắt quãng"
        title="Ghi chú Markdown & Thẻ ghi nhớ SRS"
        description="Ghi chú được tự động khử mã độc XSS và bảo vệ chống ghi đè âm thầm khi sửa trên nhiều thiết bị. Thẻ SRS do chính bạn biên soạn với lịch ôn minh bạch (Again / Hard / Good / Easy)."
        actions={
          <div className="inline-flex rounded-input border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => setTab('notes')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium ${
                tab === 'notes' ? 'bg-primary text-primary-fg' : 'text-muted hover:text-ink'
              }`}
            >
              Ghi chú ({notes.length})
            </button>
            <button
              type="button"
              data-testid="tab-srs-flashcards"
              onClick={() => setTab('srs')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium ${
                tab === 'srs' ? 'bg-primary text-primary-fg' : 'text-muted hover:text-ink'
              }`}
            >
              Thẻ SRS ({dueCards.length} đến hạn)
            </button>
          </div>
        }
      />

      {tab === 'notes' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Notes List Sidebar (4 cols) */}
          <div className="space-y-3 lg:col-span-4">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm ghi chú (có/không dấu)..."
                  aria-label="Tìm kiếm ghi chú"
                  className="min-h-[40px] w-full rounded-input border border-border bg-surface pl-9 pr-3 text-xs text-ink"
                />
              </div>
              <Button variant="secondary" size="sm" onClick={resetNewNote}>
                <Plus className="h-4 w-4" />
                <span>Mới</span>
              </Button>
            </div>

            <Panel className="divide-y divide-border overflow-hidden">
              {notes.length === 0 ? (
                <div className="p-4 text-xs text-muted">
                  Chưa có ghi chú nào. Hãy tạo ghi chú đầu tiên ở khung soạn thảo bên cạnh.
                </div>
              ) : (
                notes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => selectNote(n)}
                    className={`flex w-full flex-col gap-1 p-3.5 text-left transition-colors ${
                      selectedId === n.id ? 'bg-accent' : 'hover:bg-subtle/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-ink">{n.title}</span>
                      <span className="shrink-0 text-[11px] text-muted">v{n.version}</span>
                    </div>
                    <p className="line-clamp-2 text-xs text-muted">
                      {n.content_md || 'Chưa có nội dung'}
                    </p>
                    {!n.is_owner ? (
                      <Badge tone="primary">Được chia sẻ từ nhóm học</Badge>
                    ) : null}
                  </button>
                ))
              )}
            </Panel>
          </div>

          {/* Markdown Editor & Conflict Resolver (8 cols) */}
          <Panel className="space-y-4 p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone="neutral">{saveBadge}</Badge>
              <div className="flex items-center gap-2">
                {selectedId ? (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => deleteNote.mutate(selectedId)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Xóa</span>
                  </Button>
                ) : null}
                <Button
                  variant="primary"
                  size="sm"
                  data-testid="save-note-btn"
                  onClick={() => handleSaveNote()}
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Lưu ghi chú</span>
                </Button>
              </div>
            </div>

            {conflictServerNote ? (
              <div
                role="alert"
                className="space-y-2.5 rounded-input border border-warning bg-warning-subtle p-4 text-xs text-ink"
              >
                <div className="flex items-center gap-2 font-semibold text-warning">
                  <AlertTriangle className="h-4 w-4" />
                  <span>
                    Xung đột phiên bản (Server đang ở v{conflictServerNote.version}). Hệ thống
                    không tự ý ghi đè dữ liệu của bạn:
                  </span>
                </div>
                <p className="rounded bg-surface p-2 text-muted">
                  <strong>Bản trên máy chủ:</strong> {conflictServerNote.content_md.slice(0, 220)}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleSaveNote({ keepBothCopy: true })}
                  >
                    Giữ cả hai bản (Tạo bản song song)
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleSaveNote({ forceOverwrite: true })}
                  >
                    Ghi đè bằng bản đang soạn
                  </Button>
                </div>
              </div>
            ) : null}

            <div>
              <label htmlFor="note-title" className="block text-xs font-medium text-ink">
                Tiêu đề ghi chú
              </label>
              <input
                id="note-title"
                data-testid="note-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Tổng hợp công thức tính Market Share & Breakeven..."
                className="mt-1 min-h-[42px] w-full rounded-input border border-border bg-surface px-3 text-sm font-medium text-ink"
              />
            </div>

            <div>
              <label htmlFor="note-tags" className="block text-xs font-medium text-ink">
                Thẻ phân loại (cách nhau dấu phẩy)
              </label>
              <input
                id="note-tags"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="fmcg, numerical, case-lab"
                className="mt-1 min-h-[38px] w-full rounded-input border border-border bg-surface px-3 text-xs text-ink"
              />
            </div>

            <div>
              <label htmlFor="note-content" className="block text-xs font-medium text-ink">
                Nội dung Markdown (Tự động làm sạch thẻ script/iframe nguy hiểm)
              </label>
              <textarea
                id="note-content"
                data-testid="note-content-input"
                rows={11}
                value={contentMd}
                onChange={(e) => setContentMd(e.target.value)}
                placeholder={`- Ý chính 1...\n- Công thức cần nhớ...`}
                className="mt-1 w-full rounded-input border border-border bg-surface p-3 font-mono text-sm leading-relaxed text-ink"
              />
            </div>
          </Panel>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Review Queue (7 cols) */}
          <div className="space-y-4 lg:col-span-7">
            <Panel className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-ink">
                  Hàng đợi ôn tập hôm nay ({dueCards.length} thẻ đến hạn)
                </h2>
                <Badge tone="primary">SRS Minh bạch</Badge>
              </div>

              {dueCards.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="Không còn thẻ nào quá hạn ôn ngay lúc này"
                    description={
                      cards.length > 0
                        ? `Bạn có tổng cộng ${cards.length} thẻ đã được lên lịch cho các ngày tới.`
                        : 'Tạo thẻ ghi nhớ mới ở khung bên phải để bắt đầu chu kỳ lặp lại ngắt quãng.'
                    }
                  />
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {dueCards.slice(0, 1).map((card) => {
                    const isOpen = revealedCardId === card.id;
                    return (
                      <div
                        key={card.id}
                        className="space-y-4 rounded-panel border border-border bg-subtle/50 p-5"
                      >
                        <div className="flex items-center justify-between text-xs text-muted">
                          <span>Bộ thẻ: {card.deck_name}</span>
                          <span>Lặp lại: {card.repetitions} lần · Ease {card.ease_factor}</span>
                        </div>

                        <p className="text-base font-semibold text-ink">{card.front_text}</p>

                        {isOpen ? (
                          <div className="space-y-4 border-t border-border pt-4">
                            <p className="whitespace-pre-line text-sm leading-relaxed text-ink">
                              {card.back_text}
                            </p>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                              {(
                                [
                                  ['again', 'Again (15p)'],
                                  ['hard', 'Hard (~1d)'],
                                  ['good', 'Good (Chuẩn)'],
                                  ['easy', 'Easy (Xa hơn)'],
                                ] as const
                              ).map(([rating, label]) => (
                                <Button
                                  key={rating}
                                  variant={rating === 'good' ? 'primary' : 'secondary'}
                                  size="sm"
                                  data-testid={`srs-rate-${rating}`}
                                  disabled={reviewFlashcard.isPending}
                                  onClick={() =>
                                    reviewFlashcard.mutate({
                                      flashcardId: card.id,
                                      rating,
                                    })
                                  }
                                >
                                  {label}
                                </Button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            data-testid="srs-reveal-btn"
                            onClick={() => setRevealedCardId(card.id)}
                          >
                            <Eye className="h-4 w-4" />
                            <span>Lật mặt sau</span>
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>

            {cards.length > 0 ? (
              <Panel className="p-5">
                <h3 className="text-sm font-semibold text-ink">Toàn bộ thẻ của bạn ({cards.length})</h3>
                <ul className="mt-3 divide-y divide-border text-xs">
                  {cards.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2 py-2.5">
                      <span className="truncate font-medium text-ink">{c.front_text}</span>
                      <span className="shrink-0 text-muted">
                        Đến hạn: {formatDateVi(c.due_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Panel>
            ) : null}
          </div>

          {/* Create Flashcard Form (5 cols) */}
          <Panel className="space-y-3 p-5 lg:col-span-5">
            <h2 className="text-base font-semibold text-ink">Tạo thẻ Flashcard mới</h2>
            <p className="text-xs text-muted">
              Tự tay tóm tắt khái niệm hoặc lỗi sai từ bài thi giúp ghi nhớ sâu hơn nhiều lần so với
              sinh thẻ tự động hàng loạt.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (frontText.trim().length < 2 || backText.trim().length < 2) return;
                createFlashcard.mutate();
              }}
              className="space-y-3 pt-1"
            >
              <div>
                <label htmlFor="fc-deck" className="block text-xs font-medium text-ink">
                  Bộ thẻ (Deck)
                </label>
                <input
                  id="fc-deck"
                  value={deckName}
                  onChange={(e) => setDeckName(e.target.value)}
                  className="mt-1 min-h-[38px] w-full rounded-input border border-border bg-surface px-3 text-xs text-ink"
                />
              </div>
              <div>
                <label htmlFor="fc-front" className="block text-xs font-medium text-ink">
                  Mặt trước (Câu hỏi / Khái niệm)
                </label>
                <textarea
                  id="fc-front"
                  data-testid="flashcard-front-input"
                  rows={3}
                  required
                  value={frontText}
                  onChange={(e) => setFrontText(e.target.value)}
                  placeholder="Ví dụ: Sự khác nhau giữa % tăng trưởng và điểm phần trăm (bps)?"
                  className="mt-1 w-full rounded-input border border-border bg-surface p-2.5 text-xs text-ink"
                />
              </div>
              <div>
                <label htmlFor="fc-back" className="block text-xs font-medium text-ink">
                  Mặt sau (Đáp án / Công thức chuẩn)
                </label>
                <textarea
                  id="fc-back"
                  data-testid="flashcard-back-input"
                  rows={4}
                  required
                  value={backText}
                  onChange={(e) => setBackText(e.target.value)}
                  placeholder="Từ 12% lên 15% là +3 điểm % (300 bps), tương ứng tốc độ tăng +25%."
                  className="mt-1 w-full rounded-input border border-border bg-surface p-2.5 text-xs text-ink"
                />
              </div>
              <Button
                type="submit"
                data-testid="save-flashcard-btn"
                disabled={createFlashcard.isPending}
              >
                <Plus className="h-4 w-4" />
                <span>Thêm vào hàng đợi SRS</span>
              </Button>
            </form>
          </Panel>
        </div>
      )}
    </div>
  );
}
