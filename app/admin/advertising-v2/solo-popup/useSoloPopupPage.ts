'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { setAutoApproveModification } from '@/lib/ads/auto-approve';
import { confirmModal } from '@/components/confirm-modal';
import { useDebounce } from '@/hooks/use-debounce';
import { useApartmentLookup } from '@/lib/hooks/useLookups';
import type { ApartmentOption } from '@/components/apartment-combobox';
import type { SoloPeriodUnit, SoloPopupStatus } from '@/lib/ads/solo-popup';
import type { SoloTargeting } from '@/lib/ads/solo-popup-targeting';
import { readApiErrorMessage } from '@/lib/utils/api-error';

export interface SoloPopupRow extends SoloTargeting {
  id: string;
  partnerId: string;
  baseAdId: string | null;
  title: string;
  status: SoloPopupStatus;
  paymentStatus: 'unpaid' | 'paid';
  periodUnit: SoloPeriodUnit;
  periodCount: number;
  weeks: number;
  totalAmount: number;
  approvedDiscountRate: number | null;
  discountedTotalAmount: number | null;
  modificationStatus: string | null;
  autoApproveModification: boolean;
  /** 관리자 '첫 화면' 체크 — 문열림 단독 팝업 맨 앞 카드로 노출 */
  isDoorPopupFirst: boolean;
  startedAt: string | null;
  endedAt: string | null;
  salesRepName: string | null;
  partnerBusinessName: string;
  impressions: number;
  clicks: number;
  /** 홈 프리미엄 추천 섹션 (위 2개는 문열림 팝업) */
  homeImpressions: number;
  homeClicks: number;
  /** 노출 아파트 — 앱 노출과 같은 기준(연결된 기본광고의 현재 아파트) */
  apartments: { apartmentId: string; apartmentName: string }[];
  /** 연결된 기본광고 제목 — 검색용 */
  baseAdTitle: string;
}

/** 필터 탭 — 수정 심사는 running + modificationStatus=pending */
export type SoloStatusFilter = 'all' | 'running' | 'pending' | 'modification' | 'approved' | 'ended' | 'rejected';

const PAGE_SIZE = 20;

function matchesFilter(row: SoloPopupRow, filter: SoloStatusFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'modification') return row.modificationStatus === 'pending';
  return row.status === filter;
}

export function useSoloPopupPage() {
  const router = useRouter();
  const [rows, setRows] = useState<SoloPopupRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilterState] = useState<SoloStatusFilter>('all');
  const [searchTerm, setSearchTermState] = useState('');
  const debouncedSearch = useDebounce(searchTerm);
  const [page, setPage] = useState(1);
  const supabase = useMemo(() => createClient(), []);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [apartmentFilter, setApartmentFilterState] = useState<string | null>(null);
  const allApartments = useApartmentLookup() as ApartmentOption[];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // 신규 테이블이라 생성 타입에 없어 any 캐스팅
      const db = createClient() as any;
      const { data, error } = await db
        .from('solo_popup_ads_v2')
        .select(
          'id, "partnerId", "baseAdId", title, status, "paymentStatus", "periodUnit", "periodCount", weeks, "totalAmount", "approvedDiscountRate", "discountedTotalAmount", "modificationStatus", "autoApproveModification", "isDoorPopupFirst", "displayStartTime", "displayEndTime", "targetAgeGroups", "startedAt", "endedAt", sales_reps:salesRepId(name)'
        )
        .order('createdAt', { ascending: false });
      if (error) throw error;

      const ads = (data ?? []) as any[];
      const partnerIds = [...new Set(ads.map((a) => a.partnerId))];
      const adIds = ads.map((a) => a.id);
      const baseAdIds = [...new Set(ads.map((a) => a.baseAdId).filter(Boolean))];

      const [{ data: partners }, { data: stats }, { data: baseAdApartments }, { data: baseAds }] = await Promise.all([
        partnerIds.length
          ? db.from('partner_users').select('id, businessName').in('id', partnerIds)
          : Promise.resolve({ data: [] }),
        adIds.length
          ? db
              .from('solo_popup_ad_analytics_v2')
              .select('"soloPopupAdId", "impressionCount", "primaryClickCount", "secondaryClickCount", "homeImpressionCount", "homeClickCount"')
              .in('soloPopupAdId', adIds)
          : Promise.resolve({ data: [] }),
        baseAdIds.length
          ? db
              .from('advertisement_apartments_v2')
              .select('"advertisementId", "apartmentId", apartments:apartmentId(name)')
              .in('advertisementId', baseAdIds)
          : Promise.resolve({ data: [] }),
        baseAdIds.length
          ? db.from('advertisements_v2').select('id, title').in('id', baseAdIds)
          : Promise.resolve({ data: [] }),
      ]);

      const baseAdTitles = new Map<string, string>((baseAds ?? []).map((b: any) => [b.id, b.title ?? '']));

      const apartmentsByBaseAd = new Map<string, { apartmentId: string; apartmentName: string }[]>();
      for (const r of (baseAdApartments ?? []) as any[]) {
        const list = apartmentsByBaseAd.get(r.advertisementId) ?? [];
        list.push({ apartmentId: r.apartmentId, apartmentName: r.apartments?.name ?? '-' });
        apartmentsByBaseAd.set(r.advertisementId, list);
      }

      const names = new Map<string, string>((partners ?? []).map((p: any) => [p.id, p.businessName]));
      const sums = new Map<string, { imp: number; clk: number; homeImp: number; homeClk: number }>();
      for (const s of (stats ?? []) as any[]) {
        const cur = sums.get(s.soloPopupAdId) ?? { imp: 0, clk: 0, homeImp: 0, homeClk: 0 };
        cur.imp += s.impressionCount;
        cur.clk += s.primaryClickCount + s.secondaryClickCount;
        cur.homeImp += s.homeImpressionCount;
        cur.homeClk += s.homeClickCount;
        sums.set(s.soloPopupAdId, cur);
      }

      setRows(
        ads.map((a) => ({
          ...a,
          salesRepName: a.sales_reps?.name ?? null,
          partnerBusinessName: names.get(a.partnerId) ?? '-',
          impressions: sums.get(a.id)?.imp ?? 0,
          clicks: sums.get(a.id)?.clk ?? 0,
          homeImpressions: sums.get(a.id)?.homeImp ?? 0,
          homeClicks: sums.get(a.id)?.homeClk ?? 0,
          apartments: a.baseAdId ? apartmentsByBaseAd.get(a.baseAdId) ?? [] : [],
          baseAdTitle: a.baseAdId ? baseAdTitles.get(a.baseAdId) ?? '' : '',
        }))
      );
    } catch (err) {
      console.error('단독 팝업 광고 목록 조회 실패:', err);
      toast.error('목록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // 아파트 필터는 상태별 개수에도 반영되도록 상태 필터보다 먼저 적용한다
  const bySearch = useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase();
    const byApartment = apartmentFilter
      ? rows.filter((r) => r.apartments.some((apt) => apt.apartmentId === apartmentFilter))
      : rows;
    if (!term) return byApartment;
    return byApartment.filter(
      (r) =>
        r.partnerBusinessName.toLowerCase().includes(term) ||
        r.title.toLowerCase().includes(term) ||
        r.baseAdTitle.toLowerCase().includes(term)
    );
  }, [rows, debouncedSearch, apartmentFilter]);

  const statusCounts = useMemo(() => {
    const filters: SoloStatusFilter[] = ['all', 'running', 'pending', 'modification', 'approved', 'ended', 'rejected'];
    return Object.fromEntries(
      filters.map((f) => [f, bySearch.filter((r) => matchesFilter(r, f)).length])
    ) as Record<SoloStatusFilter, number>;
  }, [bySearch]);

  const filtered = useMemo(
    () => bySearch.filter((r) => matchesFilter(r, statusFilter)),
    [bySearch, statusFilter]
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleToggleAutoApprove = useCallback(async (row: SoloPopupRow, next: boolean) => {
    if (togglingId) return;
    setTogglingId(row.id);
    const ok = await setAutoApproveModification(supabase, 'solo_popup_ads_v2', row.id, next);
    if (ok) setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, autoApproveModification: next } : r)));
    setTogglingId(null);
  }, [supabase, togglingId]);

  // 첫 화면 토글 — 선택 로직은 DB 함수(get_door_popup_payload)에 있어 앱 릴리스 없이 즉시 반영된다
  const handleToggleDoorPopupFirst = useCallback(async (row: SoloPopupRow, next: boolean) => {
    if (togglingId) return;
    if (next && !(await confirmFirstScreenConflicts(row, rows))) return;
    setTogglingId(row.id);
    const { error } = await (supabase as any)
      .from('solo_popup_ads_v2')
      .update({ isDoorPopupFirst: next })
      .eq('id', row.id);
    setTogglingId(null);

    if (error) {
      console.error('첫 화면 설정 변경 실패:', error);
      toast.error('첫 화면 설정 변경에 실패했습니다.');
      return;
    }
    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, isDoorPopupFirst: next } : r)));
    toast.success(next ? '문열림 팝업 첫 화면에 노출합니다.' : '첫 화면 노출을 해제했습니다.');
  }, [supabase, togglingId, rows]);

  /** 노출 설정 저장 (상세 화면과 같은 라우트) — 성공하면 표의 해당 행만 갱신 */
  const saveTargeting = useCallback(async (id: string, next: SoloTargeting): Promise<boolean> => {
    const res = await fetch(`/api/advertising-v2/solo-popup/${id}/targeting`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
    if (!res.ok) {
      toast.error((await readApiErrorMessage(res)) ?? '노출 설정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return false;
    }
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...next } : r)));
    toast.success('노출 설정을 저장했습니다.');
    return true;
  }, []);

  return {
    loading,
    statusFilter,
    setStatusFilter: (f: SoloStatusFilter) => { setStatusFilterState(f); setPage(1); },
    searchTerm,
    setSearchTerm: (v: string) => { setSearchTermState(v); setPage(1); },
    apartmentFilter,
    setApartmentFilter: (v: string | null) => { setApartmentFilterState(v); setPage(1); },
    allApartments,
    statusCounts,
    pageRows,
    page,
    setPage,
    totalPages,
    handleToggleAutoApprove,
    handleToggleDoorPopupFirst,
    saveTargeting,
    togglingId,
    handleRowClick: (id: string) => router.push(`/admin/advertising-v2/solo-popup/${id}`),
  };
}

/** 같은 아파트에 이미 진행 중인 '첫 화면' 단독 팝업 — 아파트별 1줄씩 */
export function findFirstScreenConflicts(row: SoloPopupRow, rows: SoloPopupRow[]): string[] {
  const myApartments = new Set(row.apartments.map((a) => a.apartmentId));
  const lines: string[] = [];
  for (const other of rows) {
    if (other.id === row.id || other.status !== 'running' || !other.isDoorPopupFirst) continue;
    for (const apt of other.apartments) {
      if (!myApartments.has(apt.apartmentId)) continue;
      lines.push(`· ${apt.apartmentName}: ${other.title} (${other.partnerBusinessName})`);
    }
  }
  return lines;
}

/** 겹치면 경고 후 사용자 선택 (막지는 않음 — 같이 걸면 그 아파트에서 둘 중 랜덤) */
async function confirmFirstScreenConflicts(row: SoloPopupRow, rows: SoloPopupRow[]): Promise<boolean> {
  const conflicts = findFirstScreenConflicts(row, rows);
  if (conflicts.length === 0) return true;
  return confirmModal({
    title: '같은 아파트에 첫 화면 팝업이 있어요',
    message: `${conflicts.join('\n')}\n\n같이 켜면 이 아파트들에서는 첫 화면 팝업끼리 랜덤으로 나와요. 그래도 켤까요?`,
    confirmLabel: '그래도 켜기',
  });
}
