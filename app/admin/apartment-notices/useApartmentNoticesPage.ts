import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useAuthUser } from '@/components/auth-user-context';
import { confirmModal } from '@/components/confirm-modal';
import {
  NOTICE_LIST_COLUMNS,
  kstToday,
  noticeTab,
  setNoticeHidden,
  type NoticeRow,
  type NoticeTab,
} from '@/lib/apartment-notice';
import { useNoticeApartments } from './useNoticeApartments';

export const PAGE_SIZE = 20;

export function useApartmentNoticesPage() {
  const router = useRouter();
  const authUser = useAuthUser();
  const [supabase] = useState(() => createClient());
  const apartments = useNoticeApartments();

  const [rows, setRows] = useState<NoticeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [apartmentFilter, setApartmentFilterState] = useState<string | null>(null);
  const [tab, setTabState] = useState<NoticeTab>('live');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    let query = (supabase as any)
      .from('apartment_notices')
      .select(NOTICE_LIST_COLUMNS)
      .order('isImportant', { ascending: false })
      .order('publishedAt', { ascending: false });
    if (apartmentFilter) query = query.eq('apartmentId', apartmentFilter);

    const { data, error } = await query;
    if (error) {
      console.error('공지 목록 조회 실패:', error);
      toast.error('공지 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    } else {
      setRows((data ?? []) as NoticeRow[]);
    }
    setLoading(false);
  }, [supabase, apartmentFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const today = kstToday();

  const tabCounts = useMemo(() => {
    const counts: Record<NoticeTab, number> = { live: 0, ended: 0, draft: 0, hidden: 0 };
    rows.forEach((r) => { counts[noticeTab(r, today)] += 1; });
    return counts;
  }, [rows, today]);

  // 임시저장 글은 게시일이 의미 없어 마지막 수정이 최근인 순으로 보여준다
  const filtered = useMemo(() => {
    const inTab = rows.filter((r) => noticeTab(r, today) === tab);
    return tab === 'draft' ? [...inTab].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : inTab;
  }, [rows, tab, today]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleHidden = useCallback(async (row: NoticeRow): Promise<void> => {
    if (busyId) return;
    const hide = !row.deletedAt;
    const ok = await confirmModal({
      title: hide ? '공지를 숨길까요?' : '공지를 복구할까요?',
      message: hide
        ? `"${row.title}" 공지를 주민 화면에서 숨겨요. 언제든 복구할 수 있어요.`
        : `"${row.title}" 공지를 다시 보이게 해요. 종료일이 지났다면 '종료' 탭으로 가요.`,
      confirmLabel: hide ? '숨기기' : '복구',
      danger: hide,
    });
    if (!ok) return;

    setBusyId(row.id);
    try {
      await setNoticeHidden(supabase, row.id, authUser.id, hide);
      toast.success(hide ? '공지를 숨겼어요.' : '공지를 복구했어요.');
      await load();
    } catch (err) {
      console.error('공지 숨김/복구 실패:', err);
      toast.error('변경하지 못했어요. 권한을 확인하고 다시 시도해 주세요.');
    } finally {
      setBusyId(null);
    }
  }, [busyId, supabase, authUser.id, load]);

  return {
    loading,
    apartments,
    apartmentFilter,
    setApartmentFilter: (v: string | null) => { setApartmentFilterState(v); setPage(1); },
    tab,
    setTab: (t: NoticeTab) => { setTabState(t); setPage(1); },
    tabCounts,
    pageRows,
    page,
    setPage,
    totalPages,
    busyId,
    toggleHidden,
    openNew: () => router.push('/admin/apartment-notices/new'),
    openDetail: (id: string) => router.push(`/admin/apartment-notices/${id}`),
    openEdit: (id: string) => router.push(`/admin/apartment-notices/${id}/edit`),
  };
}
