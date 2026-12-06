'use client';

import { Checkbox, Group, Paper, SegmentedControl, Stack, Switch, Text, TextInput, Textarea, Title, Button } from '@mantine/core';
import {
  NOTICE_AUTHOR_LABEL,
  NOTICE_TITLE_MAX,
  type NoticeAuthorType,
} from '@/lib/apartment-notice';
import { NoticeImagePicker } from './notice-image-picker';
import type { NoticeFormState } from './useNoticeForm';

const AUTHOR_OPTIONS = (Object.keys(NOTICE_AUTHOR_LABEL) as NoticeAuthorType[]).map((value) => ({
  value,
  label: NOTICE_AUTHOR_LABEL[value],
}));

/** 공지 등록·수정이 함께 쓰는 입력 영역 (제목·내용·사진 / 게시자 / 노출 설정) */
export function NoticeForm({ form }: { form: NoticeFormState }): React.ReactElement {
  const f = form;
  return (
    <>
      <Paper radius="md" p="lg">
        <Stack gap="md">
          <TextInput
            label="제목"
            value={f.title}
            maxLength={NOTICE_TITLE_MAX}
            onChange={(e) => f.setTitle(e.currentTarget.value)}
            disabled={f.saving}
            description={`${f.title.trim().length}/${NOTICE_TITLE_MAX}자`}
          />
          <Textarea
            label="내용"
            value={f.content}
            onChange={(e) => f.setContent(e.currentTarget.value)}
            autosize
            minRows={6}
            disabled={f.saving}
          />
          <Stack gap={4}>
            <Text size="sm" fw={500}>사진</Text>
            <NoticeImagePicker items={f.images} onAdd={f.addImages} onRemove={f.removeImage} disabled={f.saving} />
          </Stack>
        </Stack>
      </Paper>

      <Paper radius="md" p="lg">
        <Stack gap="md">
          <Title order={4}>게시자 구분</Title>
          <SegmentedControl
            value={f.authorType}
            onChange={(v) => f.setAuthorType(v as NoticeAuthorType)}
            data={AUTHOR_OPTIONS}
            disabled={f.saving}
            w="fit-content"
          />
          <Text size="sm" c="dimmed">주민에게는 항상 '관리사무소'로 표시돼요. 이 구분은 관리자 화면에서만 보여요.</Text>
        </Stack>
      </Paper>

      <Paper radius="md" p="lg">
        <Stack gap="md">
          <Title order={4}>노출 설정</Title>
          <Switch
            label="중요 공지"
            description="목록과 팝업에서 맨 위에 나와요."
            checked={f.isImportant}
            onChange={(e) => f.setIsImportant(e.currentTarget.checked)}
            disabled={f.saving}
          />
          <Stack gap="xs">
            <Switch
              label="전체 동에 공지"
              checked={f.targetAll}
              onChange={(e) => f.setTargetAll(e.currentTarget.checked)}
              disabled={f.saving}
            />
            {!f.targetAll && (
              <Group gap="md">
                {f.buildingOptions.map((b) => (
                  <Checkbox
                    key={b}
                    label={`${b}동`}
                    checked={f.targets.includes(b)}
                    onChange={() => f.toggleTarget(b)}
                    disabled={f.saving}
                  />
                ))}
              </Group>
            )}
          </Stack>
          <Stack gap={4}>
            <Text size="sm" fw={500}>종료일</Text>
            <Group gap="sm" align="flex-end">
              <TextInput
                type="date"
                value={f.endDate}
                onChange={(e) => f.setEndDate(e.currentTarget.value)}
                disabled={f.saving}
                aria-label="종료일"
              />
              <Button variant="default" onClick={() => f.setEndDate('')} disabled={f.saving || f.endDate === ''}>
                종료일 없음
              </Button>
            </Group>
            <Text size="sm" c="dimmed">
              {f.endDate === '' ? '종료일 없이 계속 노출돼요.' : '선택한 날짜 당일까지 노출되고 다음 날부터 사라져요.'}
            </Text>
          </Stack>
        </Stack>
      </Paper>
    </>
  );
}
