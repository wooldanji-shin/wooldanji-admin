import { use, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useAuthUser } from '@/components/auth-user-context';
import { uploadImageFile } from '@/lib/utils/upload-image';
import {
  NOTICE_BUCKET,
  NOTICE_DETAIL_COLUMNS,
  NOTICE_IMAGE_MAX_MB,
  NOTICE_MAX_IMAGES,
  NOTICE_TITLE_MAX,
  updateNotice,
  type NoticeDetail,
} from '@/lib/apartment-notice';
import { noticeImageKey, type NoticeImageItem } from '../../components/notice-image-picker';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** 저장 실패 원인을 한국어 안내로 바꾼다 */
function saveErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? '');
  if (message.includes('maximum allowed size')) return `사진은 한 장당 ${NOTICE_IMAGE_MAX_MB}MB 이하만 올릴 수 있어요.`;
  if (message.includes('mime type')) return '사진은 JPG·PNG·WebP만 올릴 수 있어요.';
  if (message.includes('INVALID_TARGET')) return '이 아파트에 없는 동이 대상에 들어 있어요.';
  if (message.includes('INVALID_IMAGE')) return '사진 경로가 올바르지 않아요. 사진을 다시 올려 주세요.';
  if (message === 'forbidden') return '저장하지 못했어요. 이 공지를 수정할 권한이 없어요.';
  return '저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
}

export function useNoticeEditPage(params: Promise<{ id: string }>) {
  const { id } = use(params);
  const router = useRouter();
  const authUser = useAuthUser();
  const [supabase] = useState(() => createClient());

  const [notice, setNotice] = useState<NoticeDetail | null>(null);
  const [buildingNumbers, setBuildingNumbers] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isImportant, setIsImportant] = useState(false);
  const [targetAll, setTargetAll] = useState(true);
  const [targets, setTargets] = useState<number[]>([]);
  const [endDate, setEndDate] = useState('');
  const [images, setImages] = useState<NoticeImageItem[]>([]);

  // 언마운트 때 미리보기 주소를 정리하려고 최신 목록을 ref로 들고 있는다
  const imagesRef = useRef(images);
  imagesRef.current = images;
  useEffect(() => () => {
    imagesRef.current.forEach((i) => i.kind === 'file' && URL.revokeObjectURL(i.previewUrl));
  }, []);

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
      const row = (data as NoticeDetail | null) ?? null;
      if (row) {
        const { data: buildings } = await supabase
          .from('apartment_buildings')
          .select('buildingNumber')
          .eq('apartmentId', row.apartmentId);
        setBuildingNumbers((buildings ?? []).map((b: { buildingNumber: number }) => b.buildingNumber));
        setTitle(row.title);
        setContent(row.content ?? '');
        setIsImportant(row.isImportant);
        setTargetAll(!row.targetBuildingNumbers || row.targetBuildingNumbers.length === 0);
        setTargets(row.targetBuildingNumbers ?? []);
        setEndDate(row.endDate ?? '');
        setImages(row.imageUrls.map((url) => ({ kind: 'url', url })));
      }
      setNotice(row);
      setLoading(false);
    };
    load();
  }, [supabase, id]);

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

  /** 입력 검사 — 문제가 있으면 안내 문구를 돌려준다 */
  const validate = (): string | null => {
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 1) return '제목을 입력해 주세요.';
    if (trimmedTitle.length > NOTICE_TITLE_MAX) return `제목은 ${NOTICE_TITLE_MAX}자 이하로 입력해 주세요.`;
    if (content.trim().length === 0 && images.length === 0) return '내용이나 사진 중 하나는 있어야 해요.';
    if (!targetAll && targets.length === 0) return '대상 동을 하나 이상 선택하거나 전체로 바꿔 주세요.';
    return null;
  };

  const save = async (): Promise<void> => {
    if (!notice || saving) return;
    const problem = validate();
    if (problem) {
      toast.error(problem);
      return;
    }

    setSaving(true);
    try {
      // 같은 ms에 파일명이 겹치지 않게 한 장씩 순서대로 올린다
      const imageUrls: string[] = [];
      for (const item of images) {
        imageUrls.push(
          item.kind === 'url'
            ? item.url
            : await uploadImageFile(item.file, { bucket: NOTICE_BUCKET, storagePath: notice.apartmentId }),
        );
      }

      await updateNotice(supabase, notice.id, authUser.id, {
        title: title.trim(),
        content: content.trim() === '' ? null : content.trim(),
        imageUrls,
        isImportant,
        // 전체는 null (빈 배열은 DB CHECK 위반)
        targetBuildingNumbers: targetAll ? null : Array.from(new Set(targets)).sort((a, b) => a - b),
        endDate: endDate === '' ? null : endDate,
      });
      toast.success('공지를 수정했어요.');
      router.push(`/admin/apartment-notices/${notice.id}`);
    } catch (err) {
      console.error('공지 수정 실패:', err);
      toast.error(saveErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return {
    notice,
    loading,
    saving,
    title,
    setTitle,
    content,
    setContent,
    isImportant,
    setIsImportant,
    targetAll,
    setTargetAll,
    targets,
    toggleTarget,
    buildingOptions,
    endDate,
    setEndDate,
    images,
    addImages,
    removeImage,
    save,
    goBack: () => router.push(`/admin/apartment-notices/${id}`),
    goList: () => router.push('/admin/apartment-notices'),
  };
}
