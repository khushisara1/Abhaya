"use client";

import React from "react";
import { COUNTRY_CODES, stripNonDigits } from "@/lib/validation";

interface PhoneInputProps {
  id?: string;
  countryCode: string;
  onCountryCodeChange: (code: string) => void;
  digits: string;
  onDigitsChange: (digits: string) => void;
  error?: string | null;
  disabled?: boolean;
}

export function PhoneInput({
  id = "reg-phone",
  countryCode,
  onCountryCodeChange,
  digits,
  onDigitsChange,
  error,
  disabled = false,
}: PhoneInputProps) {
  const maxLength = countryCode === "+91" ? 10 : 14;
  const errorId = `${id}-error`;

  return (
    <div>
      <div className="flex gap-2">
        <label htmlFor={`${id}-country`} className="sr-only">
          Country code
        </label>
        <select
          id={`${id}-country`}
          value={countryCode}
          disabled={disabled}
          onChange={(e) => onCountryCodeChange(e.target.value)}
          className="min-h-[44px] shrink-0 rounded-lg px-2.5 py-2 text-sm font-medium"
          style={{
            border: `1px solid ${error ? "#b91c1c" : "var(--color-stone-border)"}`,
            backgroundColor: "var(--color-white)",
            color: "var(--color-forest-ink)",
          }}
        >
          {COUNTRY_CODES.map((opt) => (
            <option key={opt.code} value={opt.code}>
              {opt.label}
            </option>
          ))}
        </select>

        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={maxLength}
          disabled={disabled}
          placeholder={countryCode === "+91" ? "9876543210" : "Phone number"}
          value={digits}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => onDigitsChange(stripNonDigits(e.target.value).slice(0, maxLength))}
          className="w-full min-h-[44px] rounded-lg px-3.5 py-2.5 text-base"
          style={{
            border: `1px solid ${error ? "#b91c1c" : "var(--color-stone-border)"}`,
          }}
        />
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
