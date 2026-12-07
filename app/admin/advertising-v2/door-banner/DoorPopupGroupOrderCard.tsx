'use client';

import { useEffect, useState, type ReactElement } from 'react';
import { toast } from 'sonner';
import { Button, Group, NumberInput, Paper, Skeleton, Stack, Table, Text, Title } from '@mantine/core';
import { createClient } from '@/lib/supabase/client';

/** DB door_popup_groups 행 — 번호 작은 묶음 먼저, 같은 번호끼리는 섞임, 묶음 안은 항상 랜덤 */
interface DoorPopupGroup {
  key: string;
  label: string;
  rank: number;
}

// DB CHECK 와 같은 범위
const RANK_MIN = 1;
const RANK_MAX = 99;
// 화면 표시 순서 (번호와 무관하게 고정)
const DISPLAY_ORDER = ['first', 'notice', 'benefit', 'priority', 'solo', 'filler'];

function sortForDisplay(groups: DoorPopupGroup[]): DoorPopupGroup[] {
  return [...groups].sort((a, b) => DISPLAY_ORDER.indexOf(a.key) - DISPLAY_ORDER.indexOf(b.key));
}

function parseRank(value: string): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= RANK_MIN && n <= RANK_MAX ? n : null;
}

/** 문열림 팝업 묶음 순서 — 최고관리자만 저장 가능 (RLS) */
export function DoorPopupGroupOrderCard(): ReactElement {
  const [supabase] = useState(() => createClient());
  const [groups, setGroups] = useState<DoorPopupGroup[] | null>(null);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (supabase as any)
      .from('door_popup_groups')
      .select('key, label, rank')
      .then(({ data, error }: { data: DoorPopupGroup[] | null; error: unknown }) => {
        if (error) {
          console.error('door_popup_groups 조회 실패:', error);
          toast.error('팝업 묶음 순서를 불러오지 못했습니다.');
          setGroups([]);
          return;
        }
        const sorted = sortForDisplay(data ?? []);
        setGroups(sorted);
        setInputs(Object.fromEntries(sorted.map((g) => [g.key, String(g.rank)])));
      });
  }, [supabase]);

  const handleSave = async () => {
    if (!groups || saving) return;
    const changed = groups.filter((g) => inputs[g.key] !== String(g.rank));
    if (changed.length === 0) {
      toast.info('바뀐 번호가 없습니다.');
      return;
    }
    // 칸 하나라도 비어 있으면 아무것도 저장하지 않는다 (해당 칸 아래에 오류 표시)
    if (groups.some((g) => parseRank(inputs[g.key]) === null)) {
      toast.error(`번호를 모두 ${RANK_MIN}~${RANK_MAX} 사이로 입력해 주세요. 아무것도 저장되지 않았습니다.`);
      return;
    }

    setSaving(true);
    try {
      for (const g of changed) {
        const rank = parseRank(inputs[g.key])!;
        // RLS 로 막히면 에러 없이 0행이 바뀌므로 결과 행으로 확인한다
        const { data, error } = await (supabase as any)
          .from('door_popup_groups')
          .update({ rank, updatedAt: new Date().toISOString() })
          .eq('key', g.key)
          .select('key');
        if (error) throw error;
        if (!data || data.length === 0) throw new Error('forbidden');
      }
      setGroups((prev) => prev?.map((g) => ({ ...g, rank: parseRank(inputs[g.key]) ?? g.rank })) ?? prev);
      toast.success('팝업 묶음 순서를 저장했습니다.');
    } catch (err) {
      console.error('팝업 묶음 순서 저장 실패:', err);
      toast.error(
        err instanceof Error && err.message === 'forbidden'
          ? '최고관리자만 변경할 수 있습니다.'
          : '저장에 실패했습니다. 잠시 후 다시 시도해 주세요.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Paper withBorder radius="md" p="lg">
      <Stack gap={4}>
        <Title order={4}>팝업 묶음 순서</Title>
        <Text size="sm" c="dimmed">
          번호가 작은 묶음부터 나와요. 같은 번호끼리는 서로 섞이고, 묶음 안의 팝업은 항상 랜덤으로 돌아요.
          모두 같은 번호면 전부 랜덤이에요.
        </Text>
        <Text size="xs" c="dimmed">
          번호는 {RANK_MIN}~{RANK_MAX} 사이로만 넣을 수 있어요. 맨 앞에 두려면 1, 맨 뒤에 두려면 큰 번호를 넣어 주세요.
        </Text>
        <Text size="xs" c="dimmed">
          관리사무소 공지는 공지를 켜 둔 단지에만 나와요. 쿠폰 목록처럼 카드 1장 안에 공지 목록(최대 5개)으로 묶여 나오고, 최대 카드 수에는 포함되지 않아요.
        </Text>
        <Text size="xs" c="dimmed">
          새 앱 버전부터 적용돼요. 구버전 앱은 기존 순서(첫 화면 → 팝업 우선 → 나머지)로 나와요.
        </Text>
      </Stack>

      {groups === null ? (
        <Skeleton h={160} mt="md" />
      ) : (
        <Table mt="md" verticalSpacing="xs">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>묶음</Table.Th>
              <Table.Th w={128}>번호</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {groups.map((g) => (
              <Table.Tr key={g.key}>
                <Table.Td>{g.label}</Table.Td>
                <Table.Td>
                  {/* strict: 0·음수·소수·100 이상은 입력 자체가 안 된다 */}
                  <NumberInput
                    min={RANK_MIN}
                    max={RANK_MAX}
                    clampBehavior="strict"
                    allowNegative={false}
                    allowDecimal={false}
                    hideControls
                    value={inputs[g.key] ?? ''}
                    onChange={(value) => setInputs((prev) => ({ ...prev, [g.key]: String(value) }))}
                    error={parseRank(inputs[g.key] ?? '') === null ? `${RANK_MIN}~${RANK_MAX}` : undefined}
                    disabled={saving}
                    aria-label={`${g.label} 번호`}
                  />
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}

      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={handleSave} disabled={saving || !groups?.length}>
          저장
        </Button>
      </Group>
    </Paper>
  );
}
