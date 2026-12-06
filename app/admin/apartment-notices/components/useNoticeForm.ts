import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { confirmModal } from '@/components/confirm-modal';
import { uploadImageFile } from '@/lib/utils/upload-image';
import {
  NOTICE_BUCKET,
  NOTICE_DEFAULT_AUTHOR_TYPE,
  NOTICE_IMAGE_MAX_MB,
  NOTICE_MAX_IMAGES,
  NOTICE_TITLE_MAX,
  formatTarget,
  saveNotice,
  type NoticeAuthorType,
  type NoticeDetail,
} from '@/lib/apartment-notice';
import { noticeImageKey, type NoticeImageItem } from './notice-image-picker';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** 저장 실패 원인을 한국어 안내로 바꾼다 (RPC 오류 코드는 error.message 에 문자열로 담긴다) */
function saveErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? '');
  if (message.includes('maximum allowed size')) return `사진은 한 장당 ${NOTICE_IMAGE_MAX_MB}MB 이하만 올릴 수 있어요.`;
  if (message.includes('mime type')) return '사진은 JPG·PNG·WebP만 올릴 수 있어요.';
  if (message.includes('INVALID_TITLE')) return `제목은 1~${NOTICE_TITLE_MAX}자로 입력해 주세요.`;
  if (message.includes('INVALID_BODY')) return '게시하려면 내용이나 사진 중 하나는 있어야 해요.';
  if (message.includes('INVALID_TARGET')) return '이 아파트에 없는 동이 대상에 들어 있어요.';
  if (message.includes('INVALID_IMAGE')) return '사진 경로가 올바르지 않아요. 사진을 다시 올려 주세요.';
  if (message.includes('INVALID_END_DATE')) return '종료일이 오늘보다 이전이에요. 오늘 이후 날짜로 바꿔 주세요.';
  if (message.includes('DUPLICATE_RECENT')) return '방금 같은 제목의 공지를 게시했어요. 중복 게시를 막기 위해 잠시 후 다시 시도해 주세요.';
  if (message.includes('INVALID_STATE')) return '이미 게시된 공지는 임시저장으로 되돌릴 수 없어요.';
  if (message.includes('INVALID_AUTHOR_TYPE')) return '게시자 구분 값이 올바르지 않아요.';
  if (message.includes('NOT_FOUND')) return '공지를 찾을 수 없어요. 숨김 상태라면 복구한 뒤 수정해 주세요.';
  if (message.includes('FORBIDDEN')) return '저장하지 못했어요. 이 아파트의 공지를 쓸 권한이 없어요.';
  return '저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
}

interface UseNoticeFormOptions {
  /** 신규는 선택한 아파트(없으면 null), 수정은 공지의 아파트 */
  apartmentId: string | null;
  /** 수정일 때만 — 기존 공지 */
  notice?: NoticeDetail;
}

/** 공지 등록·수정이 함께 쓰는 폼 상태와 저장 로직 */
export function useNoticeForm({ apartmentId, notice }: UseNoticeFormOptions) {
  const [supabase] = useState(() => createClient());
  const [saving, setSaving] = useState(false);
  const [buildingNumbers, setBuildingNumbers] = useState<number[]>([]);

  const [title, setTitle] = useState(notice?.title ?? '');
  const [content, setContent] = useState(notice?.content ?? '');
  const [isImportant, setIsImportant] = useState(notice?.isImportant ?? false);
  const [authorType, setAuthorType] = useState<NoticeAuthorType>(notice?.authorType ?? NOTICE_DEFAULT_AUTHOR_TYPE);
  const [targetAll, setTargetAll] = useState(!notice?.targetBuildingNumbers?.length);
  const [targets, setTargets] = useState<number[]>(notice?.targetBuildingNumbers ?? []);
  const [endDate, setEndDate] = useState(notice?.endDate ?? '');
  const [images, setImages] = useState<NoticeImageItem[]>(
    () => (notice?.imageUrls ?? []).map((url) => ({ kind: 'url', url })),
  );

  // 언마운트 때 미리보기 주소를 정리하려고 최신 목록을 ref로 들고 있는다
  const imagesRef = useRef(images);
  imagesRef.current = images;
  useEffect(() => () => {
    imagesRef.current.forEach((i) => i.kind === 'file' && URL.revokeObjectURL(i.previewUrl));
  }, []);

  // 아파트가 바뀌면 그 아파트의 동 목록을 다시 읽는다 (늦게 도착한 이전 응답은 버린다)
  useEffect(() => {
    if (!apartmentId) {
      setBuildingNumbers([]);
      return;
    }
    let cancelled = false;
    supabase
      .from('apartment_buildings')
      .select('buildingNumber')
      .eq('apartmentId', apartmentId)
      .then(({ data }) => {
        if (!cancelled) setBuildingNumbers((data ?? []).map((b: { buildingNumber: number }) => b.buildingNumber));
      });
    return () => { cancelled = true; };
  }, [supabase, apartmentId]);

  // 이미 대상에 들어 있는 동이 아파트 동 목록에서 빠졌어도 선택지에 남겨 조용히 사라지지 않게 한다
  const buildingOptions = useMemo(
    () => Array.from(new Set([...buildingNumbers, ...targets])).sort((a, b) => a - b),
    [buildingNumbers, targets],
  );

  const addImages = (files: File[]): void => {
    const valid = files.filter((f) => ALLOWED_IMAGE_TYPES.includes(f.type));
    if (valid.length < files.length) toast.error('JPG·PNG·WebP 사진만 올릴 수 있어요.');
    const room = NOTICE_MAX_IMAGES - images.length;
    if (valid.length > room) toast.error(`사진은 최대 ${NOTICE_MAX_IMAGES}장까지 올릴 수 있어요.`);
    const added: NoticeImageItem[] = valid
      .slice(0, Math.max(room, 0))
      .map((file) => ({ kind: 'file', file, previewUrl: URL.createObjectURL(file) }));
    if (added.length > 0) setImages((prev) => [...prev, ...added]);
  };

  // 뺀 사진은 storage에서 지우지 않는다 (고아 파일은 수용 — 설계 1.5)
  const removeImage = (key: string): void => {
    setImages((prev) => {
      const target = prev.find((i) => noticeImageKey(i) === key);
      if (target?.kind === 'file') URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => noticeImageKey(i) !== key);
    });
  };

  const toggleTarget = (building: number): void => {
    setTargets((prev) => (prev.includes(building) ? prev.filter((b) => b !== building) : [...prev, building]));
  };

  /** 신규에서 아파트를 바꾸면 이전 아파트의 동 선택은 의미가 없으므로 비운다 */
  const resetTargets = (): void => {
    setTargets([]);
    setTargetAll(true);
  };

  /** 이미 올린 사진(url)은 이전 아파트 폴더에 있어 새 아파트로 저장하면 서버가 거절하므로 뺀다 (아직 안 올린 파일은 유지) */
  const dropUploadedImages = (): void => {
    setImages((prev) => prev.filter((i) => i.kind === 'file'));
  };

  /** 입력 검사 — 임시저장은 제목(과 대상 동)만, 게시는 내용이나 사진까지 */
  const validate = (isDraft: boolean): string | null => {
    if (!apartmentId) return '아파트를 선택해 주세요.';
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 1) return '제목을 입력해 주세요.';
    if (trimmedTitle.length > NOTICE_TITLE_MAX) return `제목은 ${NOTICE_TITLE_MAX}자 이하로 입력해 주세요.`;
    if (!targetAll && targets.length === 0) return '대상 동을 하나 이상 선택하거나 전체로 바꿔 주세요.';
    if (!isDraft && content.trim().length === 0 && images.length === 0) return '내용이나 사진 중 하나는 있어야 해요.';
    return null;
  };

  /** 신규 게시·임시→게시일 때만 주민 푸시가 나간다 */
  const sendsPush = (isDraft: boolean): boolean => !isDraft && (!notice || notice.isDraft);

  const confirmPush = (): Promise<boolean> =>
    confirmModal({
      title: '공지를 게시할까요?',
      message: `게시하면 대상 주민(${formatTarget(targetAll ? null : targets)})에게 알림이 가요.\n게시한 뒤에는 임시저장으로 되돌릴 수 없어요.`,
      confirmLabel: '게시',
    });

  /** 사진을 한 장씩 올려 URL 목록으로 만든다 (같은 ms에 파일명이 겹치지 않게 순서대로) */
  const uploadImages = async (targetApartmentId: string): Promise<string[]> => {
    const urls: string[] = [];
    for (const item of images) {
      urls.push(
        item.kind === 'url'
          ? item.url
          : await uploadImageFile(item.file, { bucket: NOTICE_BUCKET, storagePath: targetApartmentId }),
      );
    }
    return urls;
  };

  /**
   * 저장. 성공하면 공지 id, 검증 실패·취소·오류면 null.
   * 업로드 뒤 RPC가 실패해도 올린 사진은 URL 항목으로 바꿔 두어 재시도 때 중복 업로드하지 않는다.
   */
  const submit = async (isDraft: boolean): Promise<string | null> => {
    if (saving) return null;
    const problem = validate(isDraft);
    if (problem) {
      toast.error(problem);
      return null;
    }
    if (!apartmentId) return null;
    if (sendsPush(isDraft) && !(await confirmPush())) return null;

    setSaving(true);
    try {
      const imageUrls = await uploadImages(apartmentId);
      setImages((prev) => {
        prev.forEach((i) => i.kind === 'file' && URL.revokeObjectURL(i.previewUrl));
        return imageUrls.map((url) => ({ kind: 'url', url }));
      });
      const id = await saveNotice(supabase, {
        id: notice?.id,
        apartmentId,
        title: title.trim(),
        content: content.trim() === '' ? null : content.trim(),
        imageUrls,
        isImportant,
        targetBuildingNumbers: targetAll ? null : Array.from(new Set(targets)).sort((a, b) => a - b),
        endDate: endDate === '' ? null : endDate,
        authorType,
        isDraft,
      });
      toast.success(isDraft ? '임시저장했어요.' : notice && !notice.isDraft ? '공지를 수정했어요.' : '공지를 게시했어요.');
      return id;
    } catch (err) {
      console.error('공지 저장 실패:', err);
      toast.error(saveErrorMessage(err));
      return null;
    } finally {
      setSaving(false);
    }
  };

  return {
    saving,
    title, setTitle,
    content, setContent,
    isImportant, setIsImportant,
    authorType, setAuthorType,
    targetAll, setTargetAll,
    targets, toggleTarget, resetTargets, dropUploadedImages,
    buildingOptions,
    endDate, setEndDate,
    images, addImages, removeImage,
    submit,
  };
}

export type NoticeFormState = ReturnType<typeof useNoticeForm>;
