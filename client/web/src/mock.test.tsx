import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { Mock, csvOf, fromIso, parseCsv, toIso } from './mock';
import { monthGrid, weekOf } from './pages/sales/Meetings';

test('date and csv helpers round-trip', () => {
  expect(toIso('16 Dec', 2026)).toBe('2026-12-16');
  expect(fromIso('2026-12-16')).toBe('16 Dec');
  expect(parseCsv(csvOf([['Name', 'Note'], ['Joshi, Gifts', 'said "yes"']]))).toEqual([['Name', 'Note'], ['Joshi, Gifts', 'said "yes"']]);
});

test('calendar weeks start on Monday and the month grid covers the month', () => {
  const week = weekOf(new Date(2026, 11, 19)); // Saturday
  expect(week[0].getDate()).toBe(14);
  expect(week[6].getDate()).toBe(20);
  const grid = monthGrid(new Date(2026, 11, 1));
  expect(grid).toHaveLength(42);
  expect(grid[0].getDay()).toBe(1);
  expect(grid.some((d) => d.getMonth() === 11 && d.getDate() === 31)).toBe(true);
});

test('Mock switches tabs, flips switches and approves a row', () => {
  const pill = { display: 'inline-block', padding: '3px 9px', borderRadius: '999px' };
  render(
    <Mock className="dz">
      <h1>Leave</h1>
      <div><button aria-pressed="true" style={{ color: 'white' }}>Today</button><button style={{ color: 'grey' }}>Week</button></div>
      <button role="switch" aria-checked="true" aria-label="Reminders"><span style={{ right: '3px' }} /></button>
      <table>
        <thead><tr><th>Name</th><th>Status</th><th /></tr></thead>
        <tbody>
          <tr><td>Asha</td><td><span style={pill}>Pending</span></td><td><button>Reject</button><button>Approve</button></td></tr>
        </tbody>
      </table>
    </Mock>,
  );
  fireEvent.click(screen.getByText('Week'));
  expect(screen.getByText('Week')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('Today')).toHaveAttribute('aria-pressed', 'false');

  fireEvent.click(screen.getByRole('switch'));
  expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');

  fireEvent.click(screen.getByText('Approve'));
  expect(screen.getByText('Approved')).toBeInTheDocument();
  expect(screen.getByText('Reject')).not.toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('Asha: approved.');
});
