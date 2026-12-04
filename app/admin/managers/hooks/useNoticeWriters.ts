import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { Manager, UseNoticeWritersDeps, UseNoticeWritersReturn } from '../types';

const writerKey = (userId: string, apartmentId: string): string => `${userId}:${apartmentId}`;

/**
 * '공지 작성' 권한 — apartment_notice_writers 행이 있으면 앱에서 공지를 쓸 수 있다.
 * 켤 수 있는 조건은 DB 함수 apt_notice_is_writer 와 같다(승인 완료 + 소속 아파트 + 그 아파트 APARTMENT 범위).
 */
export function useNoticeWriters({
  supabase,
  authUserId,
  roles,
  apartments,
}: UseNoticeWritersDeps): UseNoticeWritersReturn {
  const [writerKeys, setWriterKeys] = useState<Set<string>>(new Set());
  const [pendingUserIds, setPendingUserIds] = useState<string[]>([]);

  const fetchWriters = useCallback(async (): Promise<void> => {
    const { data, error } = await (supabase as any)
      .from('apartment_notice_writers')
      .select('userId, apartmentId');
    if (error) {
      console.error('공지 작성 권한 조회 실패:', error);
      toast.error('공지 작성 권한을 불러오지 못했어요.');
      return;
    }
    setWriterKeys(new Set((data ?? []).map((w: { userId: string; apartmentId: string }) => writerKey(w.userId, w.apartmentId))));
  }, [supabase]);

  useEffect(() => {
    fetchWriters();
  }, [fetchWriters]);

  const isOnlyManager = roles.includes('MANAGER') && !roles.includes('SUPER_ADMIN');
  const managedApartmentIds = useMemo(() => new Set(apartments.map((a) => a.id)), [apartments]);

  const isWriter = useCallback(
    (m: Manager): boolean => !!m.apartmentId && writerKeys.has(writerKey(m.id, m.apartmentId)),
    [writerKeys],
  );

  const blockedReason = useCallback((m: Manager): string | null => {
    if (m.approvalStatus !== 'approve') return '승인된 관리자만 지정할 수 있어요.';
    if (!m.apartmentId) return '소속 아파트가 없어요.';
    const hasApartmentScope = m.admin_scopes?.some(
      (s) => s.scopeLevel === 'APARTMENT' && s.apartmentId === m.apartmentId,
    );
    if (!hasApartmentScope) return "소속 아파트 전체('아파트' 범위) 관리자만 지정할 수 있어요.";
    if (isOnlyManager && !managedApartmentIds.has(m.apartmentId)) return '담당 아파트의 관리자만 지정할 수 있어요.';
    return null;
  }, [isOnlyManager, managedApartmentIds]);

  const toggle = useCallback(async (m: Manager, next: boolean): Promise<void> => {
    const apartmentId = m.apartmentId;
    if (!apartmentId || pendingUserIds.includes(m.id)) return;
    setPendingUserIds((prev) => [...prev, m.id]);

    // RLS로 막히면 에러 없이 0행이라 결과 행으로 확인한다
    const table = (supabase as any).from('apartment_notice_writers');
    const { data, error } = next
      ? await table.insert({ userId: m.id, apartmentId, grantedBy: authUserId }).select('userId')
      : await table.delete().eq('userId', m.id).eq('apartmentId', apartmentId).select('userId');

    // 이미 켜져 있던 경우(23505)는 원하는 상태이므로 성공으로 본다
    const alreadyOn = error?.code === '23505';
    if ((error && !alreadyOn) || (!error && (!data || data.length === 0) && !alreadyOn)) {
      console.error('공지 작성 권한 변경 실패:', error);
      toast.error('권한을 바꾸지 못했어요. 이미 바뀌었거나 권한이 없을 수 있어요.');
      await fetchWriters();
    } else {
      setWriterKeys((prev) => {
        const nextKeys = new Set(prev);
        if (next) nextKeys.add(writerKey(m.id, apartmentId));
        else nextKeys.delete(writerKey(m.id, apartmentId));
        return nextKeys;
      });
      toast.success(next ? `${m.name || '관리자'}님이 앱에서 공지를 쓸 수 있어요.` : '공지 작성 권한을 해제했어요.');
    }
    setPendingUserIds((prev) => prev.filter((id) => id !== m.id));
  }, [supabase, authUserId, pendingUserIds, fetchWriters]);

  return useMemo(
    () => ({ isWriter, blockedReason, toggle, pendingUserIds }),
    [isWriter, blockedReason, toggle, pendingUserIds],
  );
}
