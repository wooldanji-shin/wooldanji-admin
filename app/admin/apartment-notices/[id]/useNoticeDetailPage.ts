import { use, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useAuthUser } from '@/components/auth-user-context';
import { confirmModal } from '@/components/confirm-modal';
import { NOTICE_DETAIL_COLUMNS, setNoticeHidden, type NoticeDetail } from '@/lib/apartment-notice';

const LIST_PATH = '/admin/apartment-notices';

export function useNoticeDetailPage(params: Promise<{ id: string }>) {
  const { id } = use(params);
  const router = useRouter();
  const authUser = useAuthUser();
  const [supabase] = useState(() => createClient());
  const [notice, setNotice] = useState<NoticeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [lightbox, setLightbox] = useState<{ index: number } | null>(null);

  const load = useCallback(async (): Promise<void> => {
    const { data, error } = await (supabase as any)
      .from('apartment_notices')
      .select(NOTICE_DETAIL_COLUMNS)
      .eq('id', id)
      .maybeSingle();
    if (error) {
      console.error('공지 조회 실패:', error);
      toast.error('공지를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
    // 권한 없는 공지는 RLS로 0행이라 '없음'과 구분되지 않는다
    setNotice((data as NoticeDetail | null) ?? null);
    setLoading(false);
  }, [supabase, id]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleHidden = useCallback(async (): Promise<void> => {
    if (!notice || busy) return;
    const hide = !notice.deletedAt;
    const ok = await confirmModal({
      title: hide ? '공지를 숨길까요?' : '공지를 복구할까요?',
      message: hide
        ? '주민 화면에서 숨겨요. 언제든 복구할 수 있어요.'
        : "다시 보이게 해요. 종료일이 지났다면 '종료' 탭으로 가요.",
      confirmLabel: hide ? '숨기기' : '복구',
      danger: hide,
    });
    if (!ok) return;

    setBusy(true);
    try {
      await setNoticeHidden(supabase, notice.id, authUser.id, hide);
      toast.success(hide ? '공지를 숨겼어요.' : '공지를 복구했어요.');
      await load();
    } catch (err) {
      console.error('공지 숨김/복구 실패:', err);
      toast.error('변경하지 못했어요. 권한을 확인하고 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }, [notice, busy, supabase, authUser.id, load]);

  return {
    notice,
    loading,
    busy,
    lightbox,
    openLightbox: (index: number) => setLightbox({ index }),
    closeLightbox: () => setLightbox(null),
    setLightboxIndex: (index: number) => setLightbox({ index }),
    toggleHidden,
    goList: () => router.push(LIST_PATH),
    goEdit: () => router.push(`${LIST_PATH}/${id}/edit`),
  };
}
