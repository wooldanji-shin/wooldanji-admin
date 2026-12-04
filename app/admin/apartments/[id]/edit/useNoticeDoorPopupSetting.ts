import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { saveNoticeDoorPopupEnabled, warnIfNoVisibleNotice } from '@/lib/apartment-notice-door-popup';

/** 아파트별 '공지 문열림 팝업' 설정 — 토글하면 바로 저장한다 (행이 없으면 꺼짐) */
export function useNoticeDoorPopupSetting(apartmentId: string) {
  const [supabase] = useState(() => createClient());
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async (): Promise<void> => {
      const { data, error } = await (supabase as any)
        .from('apartment_notice_settings')
        .select('doorPopupEnabled')
        .eq('apartmentId', apartmentId)
        .maybeSingle();
      if (error) {
        console.error('공지 팝업 설정 조회 실패:', error);
        toast.error('공지 문열림 팝업 설정을 불러오지 못했어요.');
      }
      setEnabled(data?.doorPopupEnabled === true);
      setLoading(false);
    };
    load();
  }, [supabase, apartmentId]);

  const toggle = useCallback(async (next: boolean): Promise<void> => {
    if (saving) return;
    setSaving(true);
    const ok = await saveNoticeDoorPopupEnabled(supabase, apartmentId, next);
    setSaving(false);

    if (!ok) {
      toast.error('설정을 저장하지 못했어요. 권한을 확인하고 다시 시도해 주세요.');
      return;
    }
    setEnabled(next);
    toast.success(next ? '공지를 문열림 팝업에 함께 띄워요.' : '공지 문열림 팝업을 껐어요.');
    if (next) await warnIfNoVisibleNotice(supabase, apartmentId);
  }, [supabase, apartmentId, saving]);

  return { enabled, loading, saving, toggle };
}
