import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/EventBus';

interface TestEvents {
  count: { value: number };
  ping: undefined;
}

describe('EventBus', () => {
  it('ruft Abonnenten mit der Payload auf', () => {
    const bus = new EventBus<TestEvents>();
    const listener = vi.fn();
    bus.on('count', listener);

    bus.emit('count', { value: 3 });

    expect(listener).toHaveBeenCalledWith({ value: 3 });
  });

  it('ignoriert Ereignisse ohne Abonnenten', () => {
    const bus = new EventBus<TestEvents>();
    expect(() => {
      bus.emit('ping', undefined);
    }).not.toThrow();
  });

  it('entfernt Abonnenten über die zurückgegebene Funktion', () => {
    const bus = new EventBus<TestEvents>();
    const listener = vi.fn();
    const unsubscribe = bus.on('count', listener);

    unsubscribe();
    bus.emit('count', { value: 1 });

    expect(listener).not.toHaveBeenCalled();
  });

  it('trennt Ereignisse voneinander', () => {
    const bus = new EventBus<TestEvents>();
    const listener = vi.fn();
    bus.on('ping', listener);

    bus.emit('count', { value: 1 });

    expect(listener).not.toHaveBeenCalled();
  });
});
