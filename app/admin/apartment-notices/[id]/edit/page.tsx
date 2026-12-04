'use client';

import { Button, Checkbox, Group, Paper, Stack, Switch, Text, TextInput, Textarea, Title } from '@mantine/core';
import { PageShell } from '@/components/page-shell';
import { HeaderTitle } from '@/components/header-title';
import { DetailSkeleton } from '@/components/skeletons';
import { NOTICE_TITLE_MAX } from '@/lib/apartment-notice';
import { NoticeImagePicker } from '../../components/notice-image-picker';
import { useNoticeEditPage } from './useNoticeEditPage';

export default function ApartmentNoticeEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): React.ReactElement {
  const p = useNoticeEditPage(params);

  if (p.loading) return <DetailSkeleton sections={2} />;

  if (!p.notice) {
    return (
      <PageShell>
        <HeaderTitle title="공지 수정" onBack={p.goList} />
        <Paper radius="md" py={48} px="lg">
          <Text ta="center" c="dimmed">공지를 찾을 수 없거나 수정할 권한이 없어요.</Text>
        </Paper>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <HeaderTitle title="공지 수정" onBack={p.goBack} />
      <Text c="dimmed">{p.notice.apartments?.name ?? ''}</Text>

      <Paper radius="md" p="lg">
        <Stack gap="md">
          <TextInput
            label="제목"
            value={p.title}
            maxLength={NOTICE_TITLE_MAX}
            onChange={(e) => p.setTitle(e.currentTarget.value)}
            disabled={p.saving}
            description={`${p.title.trim().length}/${NOTICE_TITLE_MAX}자`}
          />
          <Textarea
            label="내용"
            value={p.content}
            onChange={(e) => p.setContent(e.currentTarget.value)}
            autosize
            minRows={6}
            disabled={p.saving}
          />
          <Stack gap={4}>
            <Text size="sm" fw={500}>사진</Text>
            <NoticeImagePicker
              items={p.images}
              onAdd={p.addImages}
              onRemove={p.removeImage}
              disabled={p.saving}
            />
          </Stack>
        </Stack>
      </Paper>

      <Paper radius="md" p="lg">
        <Stack gap="md">
          <Title order={4}>노출 설정</Title>
          <Switch
            label="중요 공지"
            description="목록과 팝업에서 맨 위에 나와요."
            checked={p.isImportant}
            onChange={(e) => p.setIsImportant(e.currentTarget.checked)}
            disabled={p.saving}
          />
          <Stack gap="xs">
            <Switch
              label="전체 동에 공지"
              checked={p.targetAll}
              onChange={(e) => p.setTargetAll(e.currentTarget.checked)}
              disabled={p.saving}
            />
            {!p.targetAll && (
              <Group gap="md">
                {p.buildingOptions.map((b) => (
                  <Checkbox
                    key={b}
                    label={`${b}동`}
                    checked={p.targets.includes(b)}
                    onChange={() => p.toggleTarget(b)}
                    disabled={p.saving}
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
                value={p.endDate}
                onChange={(e) => p.setEndDate(e.currentTarget.value)}
                disabled={p.saving}
                aria-label="종료일"
              />
              <Button variant="default" onClick={() => p.setEndDate('')} disabled={p.saving || p.endDate === ''}>
                종료일 없음
              </Button>
            </Group>
            <Text size="sm" c="dimmed">
              {p.endDate === '' ? '종료일 없이 계속 노출돼요.' : '선택한 날짜 당일까지 노출되고 다음 날부터 사라져요.'}
            </Text>
          </Stack>
        </Stack>
      </Paper>

      <Group justify="flex-end">
        <Button variant="default" onClick={p.goBack} disabled={p.saving}>취소</Button>
        <Button onClick={p.save} loading={p.saving}>저장</Button>
      </Group>
    </PageShell>
  );
}
