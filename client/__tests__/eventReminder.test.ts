import { describe, test, expect } from '@jest/globals';
import { reminderFor } from '../src/utils/eventReminder';

describe('reminderFor', () => {
  const now = new Date(2026, 11, 30, 10, 0);
  test('còn xa thì nhắc 08:00 hôm trước', () => {
    expect(reminderFor('2027-01-05', now)).toEqual({ at: new Date(2027, 0, 4, 8, 0), when: 'eve' });
  });
  test('sự kiện ngày mai mà đã quá 08:00 thì nhắc sáng mai', () => {
    expect(reminderFor('2026-12-31', now)).toEqual({ at: new Date(2026, 11, 31, 7, 0), when: 'day' });
  });
  test('sự kiện hôm nay đã quá giờ thì không nhắc', () => {
    expect(reminderFor('2026-12-30', now)).toBeNull();
  });
});
