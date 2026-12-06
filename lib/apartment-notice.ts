// 관리사무소 공지 — 목록·상세·수정 화면이 함께 쓰는 타입과 규칙
//
// 신규·수정 저장은 RPC admin_upsert_apartment_notice 로만 한다(isDraft·authorType·publishedAt 은 직접 UPDATE 불가).
// 숨김/복구(deletedAt)만 직접 UPDATE.
// 테이블 정의·RLS: flutter 레포 supabase/migrations/20261203_100000_apartment_notice_tables.sql

import type { createClient } from '@/lib/supabase/client';

type SupabaseBrowserClient = ReturnType<typeof createClient>;

export const NOTICE_BUCKET = 'apartment-notices';
export const NOTICE_MAX_IMAGES = 2;
/** DB CHECK(apartment_notices.title)와 같은 상한 — 푸시 본문이 제목이라 100자 */
export const NOTICE_TITLE_MAX = 100;
/** 버킷 file_size_limit(5MB)과 같은 값 — 초과 업로드는 버킷이 거절한다 */
export const NOTICE_IMAGE_MAX_MB = 5;
/** 변환 없이 올라가도 버킷이 받는 형식만 고른다 */
export const NOTICE_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';

export interface NoticeRow {
  id: string;
  apartmentId: string;
  title: string;
  isImportant: boolean;
  /** null = 전체 동 */
  targetBuildingNumbers: number[] | null;
  publishedAt: string;
  /** KST 날짜(YYYY-MM-DD), 이 날짜 당일까지 노출. null = 기한 없음 */
  endDate: string | null;
  viewCount: number;
  /** 임시저장 글 — 주민에게 안 보이고 푸시도 안 나간 상태 */
  isDraft: boolean;
  /** 게시자 구분. 주민 앱에는 항상 '관리사무소'로 표시된다 */
  authorType: NoticeAuthorType;
  /** 마지막 수정 시각 — 임시저장 글은 게시일 대신 이걸 보여준다 */
  updatedAt: string;
  /** 숨김(관리자) 또는 작성자 삭제 */
  deletedAt: string | null;
  apartments: { name: string } | null;
  /** 게시자(createdBy). 탈퇴하면 FK SET NULL 로 null */
  author: { name: string | null } | null;
}

export interface NoticeDetail extends NoticeRow {
  content: string | null;
  imageUrls: string[];
  /** 마지막으로 바꾼 사람(updatedBy) — 앱 작성자 수정·관리자 수정·숨김 모두 기록 */
  editor: { name: string | null } | null;
}

export type NoticeTab = 'live' | 'ended' | 'draft' | 'hidden';

export type NoticeAuthorType = 'APT_ADMIN' | 'WOOLDANJI_ADMIN';

export const NOTICE_AUTHOR_LABEL: Record<NoticeAuthorType, string> = {
  APT_ADMIN: '아파트관리자',
  WOOLDANJI_ADMIN: '울단지관리자',
};

/** 신규 기본값 — 공지는 원래 아파트 관리사무소 이름으로 나가는 글이고, DB 기본값·앱 작성도 같은 값 */
export const NOTICE_DEFAULT_AUTHOR_TYPE: NoticeAuthorType = 'APT_ADMIN';

/** 목록 조회용 컬럼 — 본문·이미지는 상세에서만 */
export const NOTICE_LIST_COLUMNS =
  'id, apartmentId, title, isImportant, targetBuildingNumbers, publishedAt, endDate, viewCount, isDraft, authorType, updatedAt, deletedAt, apartments:apartmentId(name), author:user!apartment_notices_createdBy_fkey(name)';
// user FK 가 createdBy·updatedBy 두 개라 제약 이름으로 어느 쪽인지 지정한다
export const NOTICE_DETAIL_COLUMNS = `${NOTICE_LIST_COLUMNS}, content, imageUrls, editor:user!apartment_notices_updatedBy_fkey(name)`;

/** 게시자·수정자 이름 — 회원이 탈퇴해 연결이 끊기면 null */
export function formatPerson(person: { name: string | null } | null): string {
  if (!person) return '탈퇴한 회원';
  return person.name?.trim() || '이름 없음';
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 오늘 날짜(KST, YYYY-MM-DD) — 종료일 비교 기준. toISOString은 UTC라 쓰지 않는다 */
export function kstToday(): string {
  return new Date(Date.now() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 숨김 > 임시저장 > 종료(종료일이 오늘 이전) > 게시중. 종료일 당일까지는 게시중 */
export function noticeTab(notice: Pick<NoticeRow, 'deletedAt' | 'endDate' | 'isDraft'>, today: string): NoticeTab {
  if (notice.deletedAt) return 'hidden';
  if (notice.isDraft) return 'draft';
  if (notice.endDate && notice.endDate < today) return 'ended';
  return 'live';
}

export function formatTarget(targets: number[] | null): string {
  if (!targets || targets.length === 0) return '전체';
  return targets.map((n) => `${n}동`).join(', ');
}

export function formatPublishedAt(iso: string): string {
  return new Date(iso).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' });
}

export function formatEndDate(endDate: string | null): string {
  return endDate ? endDate.replaceAll('-', '. ') : '-';
}

/** admin_upsert_apartment_notice 에 넘기는 저장 내용 */
export interface NoticeSavePayload {
  apartmentId: string;
  title: string;
  content: string | null;
  imageUrls: string[];
  isImportant: boolean;
  /** null = 전체 동 (빈 배열은 DB가 INVALID_TARGET 으로 거절) */
  targetBuildingNumbers: number[] | null;
  /** YYYY-MM-DD, null = 기한 없음 */
  endDate: string | null;
  authorType: NoticeAuthorType;
  isDraft: boolean;
  /** 없으면 신규 */
  id?: string;
}

/**
 * 공지 신규·수정 저장 — 상태 전이는 RPC가 정한다.
 * 신규 게시·임시→게시 때만 주민에게 푸시가 나가고, 게시된 글 수정은 푸시 없음.
 * 게시된 글을 임시저장으로 되돌리면 INVALID_STATE. 오류는 error.message 에 코드 문자열이 담긴다.
 */
export async function saveNotice(supabase: SupabaseBrowserClient, payload: NoticeSavePayload): Promise<string> {
  const { data, error } = await (supabase as any).rpc('admin_upsert_apartment_notice', {
    p_apartment_id: payload.apartmentId,
    p_title: payload.title,
    p_content: payload.content,
    p_image_urls: payload.imageUrls,
    p_is_important: payload.isImportant,
    p_target_building_numbers: payload.targetBuildingNumbers,
    p_end_date: payload.endDate,
    p_author_type: payload.authorType,
    p_is_draft: payload.isDraft,
    p_id: payload.id ?? null,
  });
  if (error) throw error;
  return data as string;
}

/**
 * 숨김/복구용 UPDATE. RLS로 막히면 에러 없이 0행이 바뀌므로 결과 행으로 성공을 확인한다.
 * patch에는 UPDATE 허용 컬럼(deletedAt 등)만 넣는다 — 허용 밖 컬럼이 하나라도 있으면 문 전체가 permission denied.
 * updatedAt은 트리거가 없어 여기서 직접 넣는다.
 */
export async function updateNotice(
  supabase: SupabaseBrowserClient,
  noticeId: string,
  userId: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const { data, error } = await (supabase as any)
    .from('apartment_notices')
    .update({ ...patch, updatedAt: new Date().toISOString(), updatedBy: userId })
    .eq('id', noticeId)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('forbidden');
}

/** 숨김 = deletedAt 채움, 복구 = 비움 (작성자 삭제와 같은 컬럼) */
export function setNoticeHidden(
  supabase: SupabaseBrowserClient,
  noticeId: string,
  userId: string,
  hidden: boolean,
): Promise<void> {
  return updateNotice(supabase, noticeId, userId, { deletedAt: hidden ? new Date().toISOString() : null });
}
