'use client';

import { useRef } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { ActionIcon, Button, Group, Stack, Text } from '@mantine/core';
import { NOTICE_IMAGE_ACCEPT, NOTICE_IMAGE_MAX_MB, NOTICE_MAX_IMAGES } from '@/lib/apartment-notice';

/** 이미 저장된 이미지(url)와 아직 올리지 않은 이미지(file)를 함께 다룬다 */
export type NoticeImageItem =
  | { kind: 'url'; url: string }
  | { kind: 'file'; file: File; previewUrl: string };

export function noticeImageKey(item: NoticeImageItem): string {
  return item.kind === 'url' ? item.url : item.previewUrl;
}

interface NoticeImagePickerProps {
  items: NoticeImageItem[];
  onAdd: (files: File[]) => void;
  onRemove: (key: string) => void;
  disabled?: boolean;
}

/** 공지 사진 선택 — 최대 2장, 앱에서 A4 세로 비율(210:297)로 보여준다 */
export function NoticeImagePicker({ items, onAdd, onRemove, disabled }: NoticeImagePickerProps): React.ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const isFull = items.length >= NOTICE_MAX_IMAGES;

  return (
    <Stack gap="xs">
      <Group gap="sm" align="flex-start">
        {items.map((item) => {
          const key = noticeImageKey(item);
          return (
            <div key={key} style={{ position: 'relative' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.kind === 'url' ? item.url : item.previewUrl}
                alt="공지 사진"
                style={{
                  width: 120,
                  aspectRatio: '210 / 297',
                  objectFit: 'cover',
                  borderRadius: 'var(--mantine-radius-md)',
                  background: 'var(--app-bg-subtle)',
                  display: 'block',
                }}
              />
              <ActionIcon
                size="sm"
                color="dark"
                variant="filled"
                radius="xl"
                style={{ position: 'absolute', top: 6, right: 6 }}
                aria-label="사진 삭제"
                disabled={disabled}
                onClick={() => onRemove(key)}
              >
                <X size={14} />
              </ActionIcon>
            </div>
          );
        })}
      </Group>
      <input
        ref={inputRef}
        type="file"
        accept={NOTICE_IMAGE_ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          onAdd(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
      <Group gap="sm">
        <Button
          variant="default"
          leftSection={<ImagePlus size={16} />}
          disabled={disabled || isFull}
          onClick={() => inputRef.current?.click()}
        >
          사진 추가 ({items.length}/{NOTICE_MAX_IMAGES})
        </Button>
      </Group>
      <Text size="sm" c="dimmed">
        최대 {NOTICE_MAX_IMAGES}장, A4 세로 비율(1:1.414)을 권장해요. JPG·PNG·WebP, 한 장당 {NOTICE_IMAGE_MAX_MB}MB 이하.
      </Text>
    </Stack>
  );
}
