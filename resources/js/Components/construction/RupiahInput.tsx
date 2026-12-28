import * as React from 'react';
import { cn } from '@/lib/utils';

export interface RupiahInputProps
    extends Omit<
        React.InputHTMLAttributes<HTMLInputElement>,
        'type' | 'value' | 'onChange' | 'min' | 'max'
    > {
    value: number | null | undefined;
    onValueChange: (val: number) => void;
    min?: number;
    max?: number;
    allowNegative?: boolean;
    hidePrefix?: boolean;
}

export function RupiahInput({
    value,
    onValueChange,
    min,
    max,
    allowNegative = false,
    hidePrefix = false,
    className,
    placeholder,
    ...rest
}: RupiahInputProps) {
    const numeric = Number(value ?? 0);
    const isValid = Number.isFinite(numeric);
    const rounded = isValid ? Math.round(numeric) : 0;
    const isNeg = allowNegative && rounded < 0;
    const formatted = `${isNeg ? '-' : ''}${hidePrefix ? '' : 'Rp '}${Math.abs(rounded).toLocaleString('id-ID')}`;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value;
        const negativeTyped = allowNegative && raw.trim().startsWith('-');
        const digits = raw.replace(/[^\d]/g, '');

        if (!digits) {
            onValueChange(0);
            return;
        }

        let parsed = Number(digits);
        if (!Number.isFinite(parsed)) {
            parsed = 0;
        }
        if (negativeTyped) {
            parsed = -parsed;
        }
        if (!allowNegative && parsed < 0) {
            parsed = 0;
        }
        if (max !== undefined && parsed > max) {
            parsed = max;
        }

        onValueChange(parsed);
    };

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
        // Select number smoothly if zero so user can type immediately without deleting "0"
        if (rounded === 0) {
            const target = e.currentTarget;
            window.requestAnimationFrame(() => {
                const start = hidePrefix ? 0 : 3;
                target.setSelectionRange(start, target.value.length);
            });
        }
        rest.onFocus?.(e);
    };

    return (
        <input
            {...rest}
            type="text"
            inputMode="numeric"
            value={formatted}
            onChange={handleChange}
            onFocus={handleFocus}
            placeholder={placeholder ?? (hidePrefix ? '0' : 'Rp 0')}
            data-min={min}
            className={cn('font-num', className)}
        />
    );
}
