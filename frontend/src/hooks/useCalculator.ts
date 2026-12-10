import { useCallback, useEffect, useRef, useState } from 'react';
import { calculate } from '../services/calculatorApi';
import type { BinaryOperation, CalculationRequest, CalculationResponse } from '../types/calculator';

const binaryKeys = {
  '+': 'add',
  '-': 'subtract',
  '*': 'multiply',
  '/': 'divide',
  '^': 'power',
  '%': 'percentage',
} as const satisfies Record<string, BinaryOperation>;

type BinaryKey = keyof typeof binaryKeys;
type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
export type CalculatorKey = Digit | BinaryKey | '.' | 'sqrt' | 'equals' | 'delete' | 'clear';

const symbols: Record<BinaryKey, string> = { '+': '+', '-': '−', '*': '×', '/': '÷', '^': '^', '%': '% of' };
const keyboardShortcuts: Record<string, CalculatorKey> = {
  Enter: 'equals', '=': 'equals', Backspace: 'delete', Escape: 'clear',
};

interface PendingOperation {
  left: string;
  key: BinaryKey;
}

interface InputState {
  entry: string;
  pending?: PendingOperation | undefined;
  answer?: CalculationResponse;
}

export interface HistoryEntry extends CalculationResponse {
  id: number;
}

const initialInput: InputState = { entry: '' };
const recentLimit = 8;

function isDigit(key: string): key is Digit {
  return /^[0-9]$/.test(key);
}

function isBinaryKey(key: string): key is BinaryKey {
  return Object.hasOwn(binaryKeys, key);
}

function readNumber(entry: string): number | undefined {
  if (entry === '' || entry === '-') return undefined;
  const value = Number(entry);
  return Number.isFinite(value) ? value : undefined;
}

function appendDigit(entry: string, digit: Digit | '.'): string {
  if (digit === '.') {
    if (entry.includes('.') || /e/i.test(entry)) return entry;
    return entry === '' || entry === '-' ? `${entry}0.` : `${entry}.`;
  }
  if (entry === '0' || entry === '-0') return entry.slice(0, -1) + digit;
  return entry + digit;
}

function describePending(pending: PendingOperation): string {
  return pending.key === '%' ? `${pending.left}% of` : `${pending.left} ${symbols[pending.key]}`;
}

export function useCalculator() {
  const [input, setInput] = useState<InputState>(initialInput);
  const [error, setError] = useState('');
  const [waitingExpression, setWaitingExpression] = useState<string>();
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const nextId = useRef(0);
  const inFlight = useRef<AbortController | null>(null);

  useEffect(() => () => inFlight.current?.abort(), []);

  const run = useCallback(async (
    request: CalculationRequest,
    expression: string,
    next?: BinaryKey,
    carry?: PendingOperation,
  ) => {
    const controller = new AbortController();
    inFlight.current = controller;
    setWaitingExpression(expression);
    try {
      const answer = await calculate(request, controller.signal);
      if (controller.signal.aborted) return;
      const previous = { ...answer, id: nextId.current++ };
      setHistory((items) => [previous, ...items].slice(0, recentLimit));
      const value = String(answer.result);
      if (next) {
        setInput({ entry: '', pending: { left: value, key: next } });
      } else {
        setInput({ entry: value, pending: carry, answer });
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof Error ? failure.message : 'Could not complete the calculation.');
      }
    } finally {
      if (inFlight.current === controller) {
        inFlight.current = null;
        setWaitingExpression(undefined);
      }
    }
  }, []);

  const press = useCallback((key: CalculatorKey) => {
    if (key === 'clear') {
      inFlight.current?.abort();
      inFlight.current = null;
      setWaitingExpression(undefined);
      setInput(initialInput);
      setError('');
      return;
    }
    if (inFlight.current) return;
    setError('');

    const { entry, pending, answer } = input;
    if (isDigit(key) || key === '.') {
      setInput({ pending, entry: appendDigit(answer ? '' : entry, key) });
      return;
    }
    if (key === 'delete') {
      setInput({ pending, entry: entry.slice(0, -1) });
      return;
    }

    const value = readNumber(entry);
    if (key === 'sqrt') {
      if (value === undefined) {
        setError('Enter a valid number to find its square root.');
      } else {
        void run({ operation: 'sqrt', a: value }, `sqrt(${entry})`, undefined, pending);
      }
      return;
    }

    if (isBinaryKey(key) && value === undefined && (entry === '' || entry === '-')) {
      if (key === '-' && entry === '') {
        setInput({ pending, entry: '-' });
      } else if (pending) {
        setInput({ entry: '', pending: { ...pending, key } });
      } else {
        setError('Enter a number first.');
      }
      return;
    }
    if (key === 'equals' && !pending) return;
    if (value === undefined) {
      setError(pending ? 'Enter a valid second number.' : 'Enter a valid number.');
      return;
    }
    if (!pending) {
      if (isBinaryKey(key)) setInput({ entry: '', pending: { left: entry, key } });
      return;
    }

    const left = readNumber(pending.left);
    if (left === undefined) {
      setError('Enter a valid first number.');
      return;
    }
    const next = isBinaryKey(key) ? key : undefined;
    void run({ operation: binaryKeys[pending.key], a: left, b: value }, `${describePending(pending)} ${entry}`, next);
  }, [input, run]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.isContentEditable || target?.closest('input, textarea, select')) return;
      // Keep native keyboard activation when a button has keyboard focus.
      if (event.key === 'Enter' && target?.matches('button:focus-visible, button[data-native-enter]')) return;

      const key = event.key;
      if (isDigit(key) || isBinaryKey(key) || key === '.') {
        event.preventDefault();
        press(key);
      } else if (Object.hasOwn(keyboardShortcuts, key)) {
        event.preventDefault();
        press(keyboardShortcuts[key]!);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [press]);

  const expression = waitingExpression ?? (input.pending
    ? [describePending(input.pending), input.entry].filter(Boolean).join(' ')
    : input.answer?.expression ?? '');

  return {
    press,
    expression,
    value: input.entry || input.pending?.left || '0',
    loading: waitingExpression !== undefined,
    error,
    history,
  };
}
