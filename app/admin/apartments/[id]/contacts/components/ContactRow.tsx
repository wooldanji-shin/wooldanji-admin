'use client';

import React, { memo } from 'react';
import { ActionIcon, Badge, Group, Switch, Table, Text } from '@mantine/core';
import { Edit, GripVertical, Trash2 } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { formatContactPhone, summarizeHours } from '../contactUtils';
import type { ApartmentContact } from '../types';

interface ContactRowProps {
  contact: ApartmentContact;
  onEdit: (contact: ApartmentContact) => void;
  onDelete: (contact: ApartmentContact) => void;
  onToggleActive: (contact: ApartmentContact) => void;
}

// 드래그 가능한 연락처 테이블 행
function ContactRowBase({ contact, onEdit, onDelete, onToggleActive }: ContactRowProps): React.JSX.Element {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: contact.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <Table.Tr ref={setNodeRef} style={style} {...attributes}>
      <Table.Td w={48}>
        <Group className="cursor-grab active:cursor-grabbing" {...listeners} aria-label="순서 변경">
          <GripVertical size={16} color="var(--mantine-color-dimmed)" />
        </Group>
      </Table.Td>
      <Table.Td fw={500}>
        <Group gap="xs" wrap="nowrap">
          {contact.name}
          {contact.isOffice && <Badge variant="light" color="blue">관리사무소 대표</Badge>}
        </Group>
      </Table.Td>
      <Table.Td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
        {formatContactPhone(contact.phoneNumber)}
      </Table.Td>
      <Table.Td maw={260}>
        <Text size="sm" c="dimmed" lineClamp={1}>{summarizeHours(contact.hoursText)}</Text>
      </Table.Td>
      <Table.Td>
        <Switch
          checked={contact.isActive}
          onChange={() => onToggleActive(contact)}
          aria-label={`${contact.name} 노출`}
        />
      </Table.Td>
      <Table.Td>
        <Group gap={4} justify="flex-end" wrap="nowrap">
          <ActionIcon variant="subtle" color="gray" onClick={() => onEdit(contact)} aria-label="수정">
            <Edit size={16} />
          </ActionIcon>
          <ActionIcon variant="subtle" color="red" onClick={() => onDelete(contact)} aria-label="삭제">
            <Trash2 size={16} />
          </ActionIcon>
        </Group>
      </Table.Td>
    </Table.Tr>
  );
}

export const ContactRow = memo(ContactRowBase);
