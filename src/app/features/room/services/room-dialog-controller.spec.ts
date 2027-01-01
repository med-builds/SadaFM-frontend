import { describe, expect, it } from 'vitest';
import { idleWarningDialogData } from './room-dialog-controller';

describe('idleWarningDialogData', () => {
  it('offers the first 5-minute extension', () => {
    expect(idleWarningDialogData(5)).toEqual({
      title: 'Still around?',
      message:
        "You're alone in here. Tap Stay live within 60 seconds to keep it open for 5 more minutes.",
      confirmLabel: 'Stay live',
    });
  });

  it('offers the second 10-minute extension', () => {
    expect(idleWarningDialogData(10).message).toContain('10 more minutes');
    expect(idleWarningDialogData(10).confirmLabel).toBe('Stay live');
  });

  it('shows closing copy with no Stay live action when no extension is left', () => {
    const data = idleWarningDialogData(0);
    expect(data.title).toBe('Room closing soon');
    expect(data.message).toContain('close in 60 seconds');
    expect(data.confirmLabel).not.toBe('Stay live');
  });
});
