import { expect, test } from 'vitest';
import { type Task, bucket, repeatLabel, source } from './Tasks';

const now = new Date('2026-12-19T10:00:00');
const t = (o: Partial<Task>): Task => ({
  id: '1', title: 'x', description: '', status: 'todo', priority: 'normal', assignee_user_id: null, due_at: null,
  completed_at: null, recurrence_rule: '', ref_type: '', source_event: null, created_at: '', ...o,
});

test('bucket sorts tasks into today, overdue and later', () => {
  expect(bucket(t({ due_at: '2026-12-19T18:00:00' }), now)).toBe('today');
  expect(bucket(t({ due_at: '2026-12-19T08:00:00' }), now)).toBe('today'); // earlier today is not overdue yet
  expect(bucket(t({ due_at: '2026-12-18T18:00:00' }), now)).toBe('overdue');
  expect(bucket(t({ due_at: '2026-12-22T09:00:00' }), now)).toBe('later');
  expect(bucket(t({}), now)).toBe('later');
  expect(bucket(t({ status: 'done', completed_at: '2026-12-19T09:00:00' }), now)).toBe('today');
  expect(bucket(t({ status: 'done', completed_at: '2026-12-17T09:00:00' }), now)).toBeNull();
  expect(bucket(t({ status: 'cancelled', due_at: '2026-12-19T18:00:00' }), now)).toBeNull();
});

test('source names where a task came from', () => {
  expect(source(t({ ref_type: 'core.approval', source_event: 'e' })).label).toBe('Auto · approval');
  expect(source(t({ ref_type: 'inventory.itemsetting' })).label).toBe('Auto · stock');
  expect(source(t({ ref_type: 'accounting.document' })).label).toBe('Auto · payment');
  expect(source(t({ recurrence_rule: 'FREQ=WEEKLY' })).label).toBe('Recurring');
  expect(source(t({})).label).toBe('Manual');
});

test('repeatLabel reads the RRULE subset', () => {
  expect(repeatLabel('FREQ=DAILY')).toBe('daily');
  expect(repeatLabel('FREQ=WEEKLY;INTERVAL=2')).toBe('every 2 weeks');
  expect(repeatLabel('nonsense')).toBe('');
});
