'use client';

import { useEffect, useState, type ReactElement } from 'react';
import { Group, Paper, ScrollArea, Skeleton, Stack, Table, Text } from '@mantine/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { fetchDoorOpenDaily, kstDateString, type DoorOpenDailyRow } from '@/lib/door-open-daily';

const RECENT_DAYS = 30;
const TABLE_MAX_HEIGHT = 320;

/** 아파트 상세 — 어제 문 연 횟수 + 최근 30일 일별 */
export function DoorOpenDailyCard({ apartmentId }: { apartmentId: string }): ReactElement {
  const [rows, setRows] = useState<DoorOpenDailyRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchDoorOpenDaily(createClient() as unknown as SupabaseClient, {
      days: RECENT_DAYS,
      apartmentId,
    })
      .then((data) => active && setRows(data))
      .catch((e) => {
        console.error('Failed to fetch door open daily:', e);
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [apartmentId]);

  return (
    <Paper withBorder radius="md" p="lg">
      <Stack gap="md">
        <Group justify="space-between" align="flex-end">
          <Stack gap={2}>
            <Text fw={600}>일별 문 연 횟수</Text>
            <Text size="xs" c="dimmed">
              한국 시간 0~24시 기준 · 2026년 12월부터 기록 · 탈퇴해도 줄지 않음
            </Text>
          </Stack>
          <YesterdaySummary rows={rows} />
        </Group>
        <DailyTable rows={rows} failed={failed} />
      </Stack>
    </Paper>
  );
}

function YesterdaySummary({ rows }: { rows: DoorOpenDailyRow[] | null }): ReactElement {
  const yesterday = kstDateString(-1);
  const count = rows?.find((r) => r.date === yesterday)?.count ?? 0;
  return (
    <Stack gap={0} align="flex-end">
      <Text size="sm" c="dimmed">어제</Text>
      {rows === null ? (
        <Skeleton height={28} width={80} />
      ) : (
        <Text fz="1.5rem" fw={700} c="blue">{count.toLocaleString()}회</Text>
      )}
    </Stack>
  );
}

function DailyTable({
  rows,
  failed,
}: {
  rows: DoorOpenDailyRow[] | null;
  failed: boolean;
}): ReactElement {
  if (failed) return <Text size="sm" c="red">일별 기록을 불러오지 못했어요</Text>;
  if (rows === null) return <Skeleton height={120} />;
  if (rows.length === 0) return <Text size="sm" c="dimmed">아직 기록이 없어요</Text>;

  return (
    <ScrollArea.Autosize mah={TABLE_MAX_HEIGHT}>
      <Table striped>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>날짜</Table.Th>
            <Table.Th ta="right">문 연 횟수</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((r) => (
            <Table.Tr key={r.date}>
              <Table.Td>{r.date}</Table.Td>
              <Table.Td ta="right" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {r.count.toLocaleString()}회
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea.Autosize>
  );
}
