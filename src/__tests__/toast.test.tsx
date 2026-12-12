import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, render, renderHook } from '@testing-library/react-native';
import { ToastProvider, useToast } from '../contexts/ToastContext';

function Buttons() {
  const toast = useToast();
  return (
    <>
      {(['showToast', 'showSuccess', 'showError', 'showInfo'] as const).map((name) => (
        <Text key={name} onPress={() => toast[name](`message ${name}`)}>
          {name}
        </Text>
      ))}
    </>
  );
}

describe('toasts', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it.each(['showToast', 'showSuccess', 'showError', 'showInfo'])('%s displays then hides a message', (name) => {
    const screen = render(
      <ToastProvider>
        <Buttons />
      </ToastProvider>
    );
    fireEvent.press(screen.getByText(name));
    expect(screen.getByText(`message ${name}`)).toBeTruthy();
    act(() => {
      jest.advanceTimersByTime(4000);
    });
    expect(screen.queryByText(`message ${name}`)).toBeNull();
  });

  it('requires the provider', () => {
    expect(() => renderHook(() => useToast())).toThrow('within a ToastProvider');
  });
});
