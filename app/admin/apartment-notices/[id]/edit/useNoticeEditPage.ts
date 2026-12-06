import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { NOTICE_DETAIL_COLUMNS, type NoticeDetail } from '@/lib/apartment-notice';

const LIST_PATH = '/admin/apartment-notices';

/** 수정 화면 — 기존 공지를 읽어 오는 일만 한다 (폼 상태·저장은 useNoticeForm) */
export function useNoticeEditPage(params: Promise<{ id: string }>) {
  const { id } = use(params);
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [notice, setNotice] = useState<NoticeDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async (): Promise<void> => {
      const { data, error } = await (supabase as any)
        .from('apartment_notices')
        .select(NOTICE_DETAIL_COLUMNS)
        .eq('id', id)
        .maybeSingle();
      if (error) {
        console.error('공지 조회 실패:', error);
        toast.error('공지를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
      }
      setNotice((data as NoticeDetail | null) ?? null);
      setLoading(false);
    };
    load();
  }, [supabase, id]);

  return {
    notice,
    loading,
    goBack: () => router.push(`${LIST_PATH}/${id}`),
    goList: () => router.push(LIST_PATH),
  };
}
