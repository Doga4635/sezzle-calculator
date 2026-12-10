import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calculate } from '../services/calculatorApi';
import type { CalculationResponse } from '../types/calculator';
import { useCalculator } from './useCalculator';
import type { CalculatorKey } from './useCalculator';

vi.mock('../services/calculatorApi', () => ({ calculate: vi.fn() }));
const calculateMock = vi.mocked(calculate);

function setupCalculator() {
  const { result } = renderHook(useCalculator);
  return {
    result,
    press: (...keys: CalculatorKey[]) => {
      for (const key of keys) act(() => result.current.press(key));
    },
  };
}

describe('useCalculator', () => {
  beforeEach(() => calculateMock.mockReset());

  it('builds signed decimals, rejects duplicates, and deletes the last character', () => {
    const { result, press } = setupCalculator();
    press('-', '.', '5', '.', '4', 'delete');

    expect(result.current.value).toBe('-0.5');
    expect(calculateMock).not.toHaveBeenCalled();
  });

  it('validates missing operands before sending a request', () => {
    const { result, press } = setupCalculator();
    press('3', '*', 'equals');
    expect(result.current.error).toBe('Enter a valid second number.');
    press('clear', 'sqrt');
    expect(result.current.error).toBe('Enter a valid number to find its square root.');
    expect(calculateMock).not.toHaveBeenCalled();
  });

  it('evaluates a power followed by another operation using the previous result', async () => {
    calculateMock
      .mockResolvedValueOnce({ operation: 'power', result: 8, expression: '2 ^ 3' })
      .mockResolvedValueOnce({ operation: 'add', result: 9, expression: '8 + 1' });
    const { result, press } = setupCalculator();

    press('2', '^', '3', '+');
    expect(calculateMock).toHaveBeenNthCalledWith(1, { operation: 'power', a: 2, b: 3 }, expect.any(AbortSignal));
    await waitFor(() => expect(result.current.expression).toBe('8 +'));

    press('1', 'equals');
    expect(calculateMock).toHaveBeenNthCalledWith(2, { operation: 'add', a: 8, b: 1 }, expect.any(AbortSignal));
    await waitFor(() => expect(result.current.value).toBe('9'));
    expect(result.current.history.map((item) => item.result)).toEqual([9, 8]);

    press('7');
    expect(result.current.value).toBe('7');
    expect(result.current.expression).toBe('');
  });

  it('sends a unary request and keeps the result as the right-hand operand', async () => {
    calculateMock
      .mockResolvedValueOnce({ operation: 'sqrt', result: 4, expression: 'sqrt(16)' })
      .mockResolvedValueOnce({ operation: 'add', result: 13, expression: '9 + 4' });
    const { result, press } = setupCalculator();

    press('9', '+', '1', '6', 'sqrt');
    expect(calculateMock).toHaveBeenNthCalledWith(1, { operation: 'sqrt', a: 16 }, expect.any(AbortSignal));
    await waitFor(() => expect(result.current.expression).toBe('9 + 4'));

    press('equals');
    await waitFor(() => expect(result.current.value).toBe('13'));
    expect(calculateMock).toHaveBeenNthCalledWith(2, { operation: 'add', a: 9, b: 4 }, expect.any(AbortSignal));
  });

  it('cancels on clear and discards a late result', async () => {
    let finish!: (result: CalculationResponse) => void;
    calculateMock.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const { result, press } = setupCalculator();

    press('2', '+', '3', 'equals');
    expect(result.current.loading).toBe(true);
    expect(result.current.expression).toBe('2 + 3');
    press('clear');

    expect(calculateMock.mock.calls[0]?.[1]?.aborted).toBe(true);
    expect(result.current.loading).toBe(false);
    await act(async () => finish({ operation: 'add', result: 5, expression: '2 + 3' }));
    expect(result.current.value).toBe('0');
    expect(result.current.history).toEqual([]);
  });
});
