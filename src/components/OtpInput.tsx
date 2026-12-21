import React, { useRef } from 'react';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  hasError?: boolean;
  autoFocus?: boolean;
  onComplete?: (code: string) => void;
}

const DIGITS = 6;

export const OtpInput: React.FC<OtpInputProps> = ({
  value,
  onChange,
  disabled = false,
  hasError = false,
  autoFocus = true,
  onComplete,
}) => {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const chars = Array.from({ length: DIGITS }, (_, i) => value[i] || '');

  const focusIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(DIGITS - 1, idx));
    inputsRef.current[clamped]?.focus();
    inputsRef.current[clamped]?.select();
  };

  const updateValue = (nextDigits: string[]) => {
    const joined = nextDigits.join('').replace(/\D/g, '').slice(0, DIGITS);
    onChange(joined);
    if (joined.length === DIGITS && onComplete) {
      onComplete(joined);
    }
  };

  const handleChange = (index: number, raw: string) => {
    if (disabled) return;
    const onlyDigits = raw.replace(/\D/g, '');
    if (!onlyDigits) {
      const next = [...chars];
      next[index] = '';
      updateValue(next);
      return;
    }

    // Handle multi-digit typing / mobile autofill inside a single input
    if (onlyDigits.length > 1) {
      const next = [...chars];
      for (let i = 0; i < onlyDigits.length && index + i < DIGITS; i += 1) {
        next[index + i] = onlyDigits[i];
      }
      updateValue(next);
      focusIndex(Math.min(DIGITS - 1, index + onlyDigits.length));
      return;
    }

    const next = [...chars];
    next[index] = onlyDigits;
    updateValue(next);
    if (index < DIGITS - 1) {
      focusIndex(index + 1);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (e.key === 'Backspace') {
      if (chars[index]) {
        const next = [...chars];
        next[index] = '';
        updateValue(next);
      } else if (index > 0) {
        const next = [...chars];
        next[index - 1] = '';
        updateValue(next);
        focusIndex(index - 1);
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      focusIndex(index - 1);
      e.preventDefault();
    } else if (e.key === 'ArrowRight' && index < DIGITS - 1) {
      focusIndex(index + 1);
      e.preventDefault();
    }
  };

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, DIGITS);
    if (!pasted) return;
    e.preventDefault();
    const startAt = pasted.length === DIGITS ? 0 : index;
    const next = [...chars];
    for (let i = 0; i < pasted.length && startAt + i < DIGITS; i += 1) {
      next[startAt + i] = pasted[i];
    }
    updateValue(next);
    focusIndex(Math.min(DIGITS - 1, startAt + pasted.length - 1));
  };

  return (
    <div
      className="flex items-center justify-center gap-2 sm:gap-2.5"
      role="group"
      aria-label="6-digit verification code"
    >
      {chars.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputsRef.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          autoFocus={autoFocus && index === 0}
          maxLength={DIGITS}
          disabled={disabled}
          value={digit}
          aria-label={`Digit ${index + 1} of ${DIGITS}`}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={(e) => handlePaste(index, e)}
          onFocus={(e) => e.currentTarget.select()}
          className={`w-10 h-12 sm:w-12 sm:h-14 text-center text-xl sm:text-2xl font-bold font-mono rounded-lg border bg-[var(--nl-bg-app)] text-[var(--nl-text-primary)] transition-colors focus:outline-none focus:ring-2 disabled:opacity-50 ${
            hasError
              ? 'border-red-500 focus:border-red-500 focus:ring-red-500/30'
              : digit
              ? 'border-sky-500 focus:border-sky-400 focus:ring-sky-500/30'
              : 'border-[var(--nl-border)] focus:border-sky-500 focus:ring-sky-500/30'
          }`}
        />
      ))}
    </div>
  );
};
