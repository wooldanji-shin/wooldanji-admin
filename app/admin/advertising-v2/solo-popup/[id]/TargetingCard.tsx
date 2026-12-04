'use client';

import { useEffect, useState } from 'react';
import { Button, Checkbox, Group, Modal, Paper, Radio, Select, Stack, Text, Title } from '@mantine/core';
import {
  AGE_GROUPS,
  HOUR_OPTIONS,
  targetingError,
  targetingSummary,
  toHm,
  type AgeGroup,
  type SoloTargeting,
} from '@/lib/ads/solo-popup-targeting';

const DEFAULT_START = '09:00';
const DEFAULT_END = '18:00';

interface Props {
  value: SoloTargeting;
  onSave: (next: SoloTargeting) => Promise<boolean>;
}

/** 노출 설정 수정 다이얼로그 — 상세 화면과 목록 표가 함께 쓴다 */
export function TargetingDialog({ opened, onClose, value, onSave }: Props & { opened: boolean; onClose: () => void }): React.ReactElement {
  const [timeMode, setTimeMode] = useState<'all' | 'custom'>('all');
  const [start, setStart] = useState(DEFAULT_START);
  const [end, setEnd] = useState(DEFAULT_END);
  const [ageMode, setAgeMode] = useState<'all' | 'custom'>('all');
  const [ages, setAges] = useState<AgeGroup[]>([]);
  const [saving, setSaving] = useState(false);

  // 열릴 때마다 저장된 값으로 초기화 (취소 후 다시 열면 이전 입력이 남지 않게)
  useEffect(() => {
    if (!opened) return;
    setTimeMode(value.displayStartTime ? 'custom' : 'all');
    setStart(toHm(value.displayStartTime) ?? DEFAULT_START);
    setEnd(toHm(value.displayEndTime) ?? DEFAULT_END);
    setAgeMode(value.targetAgeGroups ? 'custom' : 'all');
    setAges(value.targetAgeGroups ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  const draft: SoloTargeting = {
    displayStartTime: timeMode === 'custom' ? start : null,
    displayEndTime: timeMode === 'custom' ? end : null,
    targetAgeGroups: ageMode === 'custom' ? ages : null,
  };
  const invalid = targetingError(draft);

  const save = async () => {
    setSaving(true);
    const ok = await onSave(draft);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal opened={opened} onClose={onClose} title="노출 설정 수정" size="md">
        <Stack gap="lg">
          <Radio.Group label="노출 시간" value={timeMode} onChange={(v) => setTimeMode(v as 'all' | 'custom')}>
            <Stack gap="xs" mt="xs">
              <Radio value="all" label="전체 시간" />
              <Radio value="custom" label="시간 지정" />
              {timeMode === 'custom' && (
                <Group gap="xs" wrap="nowrap" pl="xl">
                  <Select data={HOUR_OPTIONS} value={start} onChange={(v) => v && setStart(v)} allowDeselect={false} w={120} />
                  <Text>~</Text>
                  <Select data={HOUR_OPTIONS} value={end} onChange={(v) => v && setEnd(v)} allowDeselect={false} w={120} />
                </Group>
              )}
              <Text size="xs" c="dimmed">
                설정한 시간에만 팝업이 노출됩니다. 종료 시간 정각부터는 노출되지 않으며, 시작보다 종료가 이르면 다음날 종료로 봅니다.
              </Text>
            </Stack>
          </Radio.Group>

          <Radio.Group label="대상 연령" value={ageMode} onChange={(v) => setAgeMode(v as 'all' | 'custom')}>
            <Stack gap="xs" mt="xs">
              <Radio value="all" label="전체 연령" />
              <Radio value="custom" label="연령 지정" />
              {ageMode === 'custom' && (
                <Checkbox.Group value={ages} onChange={(v) => setAges(v as AgeGroup[])}>
                  <Group gap="md" pl="xl">
                    {AGE_GROUPS.map((g) => <Checkbox key={g.value} value={g.value} label={g.label} />)}
                  </Group>
                </Checkbox.Group>
              )}
              <Text size="xs" c="dimmed">복수 선택할 수 있습니다.</Text>
              <Text size="xs" c="dimmed">출생연도를 입력하지 않은 회원에게는 연령을 지정한 광고가 보이지 않습니다.</Text>
            </Stack>
          </Radio.Group>

          <Text size="sm" c={invalid ? 'red' : undefined} fw={500}>
            {invalid ?? `설정 요약: ${targetingSummary(draft)}`}
          </Text>
        </Stack>
        <Group justify="flex-end" mt="lg">
          <Button variant="default" onClick={() => onClose()}>취소</Button>
          <Button onClick={save} disabled={!!invalid || saving} loading={saving}>저장</Button>
        </Group>
    </Modal>
  );
}

/** 노출 설정(시간·연령) 요약 카드 + 수정 다이얼로그 */
export function TargetingCard({ value, onSave }: Props): React.ReactElement {
  const [opened, setOpened] = useState(false);
  return (
    <Paper withBorder radius="md" p="lg">
      <Group justify="space-between" mb="md">
        <Title order={4}>노출 설정</Title>
        <Button variant="default" size="xs" onClick={() => setOpened(true)}>수정</Button>
      </Group>
      <Text fw={500}>{targetingSummary(value)}</Text>
      <TargetingDialog opened={opened} onClose={() => setOpened(false)} value={value} onSave={onSave} />
    </Paper>
  );
}
