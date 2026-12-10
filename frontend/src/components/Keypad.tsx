import type { CalculatorKey } from '../hooks/useCalculator';

interface Key {
  value: CalculatorKey;
  text: string;
  label?: string;
  tone?: 'operator' | 'utility' | 'clear' | 'equals';
}

const keys: Key[] = [
  { value: 'clear', text: 'AC', label: 'Clear all', tone: 'clear' },
  { value: 'delete', text: '⌫', label: 'Backspace', tone: 'utility' },
  { value: 'sqrt', text: '√x', label: 'Square root', tone: 'utility' },
  { value: '/', text: '÷', label: 'Divide', tone: 'operator' },
  { value: '7', text: '7' },
  { value: '8', text: '8' },
  { value: '9', text: '9' },
  { value: '*', text: '×', label: 'Multiply', tone: 'operator' },
  { value: '4', text: '4' },
  { value: '5', text: '5' },
  { value: '6', text: '6' },
  { value: '-', text: '−', label: 'Subtract', tone: 'operator' },
  { value: '1', text: '1' },
  { value: '2', text: '2' },
  { value: '3', text: '3' },
  { value: '+', text: '+', label: 'Add', tone: 'operator' },
  { value: '^', text: 'xʸ', label: 'Power', tone: 'utility' },
  { value: '0', text: '0' },
  { value: '.', text: '.', label: 'Decimal point' },
  { value: '%', text: '%', label: 'Percentage', tone: 'operator' },
  { value: 'equals', text: '=', label: 'Equals', tone: 'equals' },
];

interface KeypadProps {
  disabled: boolean;
  onPress: (key: CalculatorKey) => void;
}

export function Keypad({ disabled, onPress }: KeypadProps) {
  return (
    <div className="keypad" role="group" aria-label="Calculator keypad">
      {keys.map(({ value, text, label, tone }) => (
        <button
          key={value}
          className={tone ? `key key--${tone}` : 'key'}
          type="button"
          aria-label={label}
          disabled={disabled && value !== 'clear'}
          onClick={(event) => {
            // Pointer use returns focus to the page so Enter is an equals shortcut.
            // Keyboard activation leaves focus on the key for further navigation.
            if (event.detail > 0) event.currentTarget.blur();
            onPress(value);
          }}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
