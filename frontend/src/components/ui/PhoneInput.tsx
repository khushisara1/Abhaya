"use client";

import React from "react";

export const COUNTRY_CODES = [
  { code: "+91", label: "IN (+91)" },
  { code: "+1", label: "US/CA (+1)" },
  { code: "+44", label: "UK (+44)" },
  { code: "+61", label: "AU (+61)" },
  { code: "+971", label: "UAE (+971)" },
  { code: "+65", label: "SG (+65)" },
  { code: "+49", label: "DE (+49)" },
  { code: "+81", label: "JP (+81)" },
] as const;

export function validateLocalPhoneDigits(countryCode: string, digits: string): string | null {
  if (!digits) return null; // optional when empty
  if (!/^\d{10}$/.test(digits)) {
    return "Enter an exact 10-digit phone number.";
  }
  if (countryCode === "+91" && !/^[6-9]\d{9}$/.test(digits)) {
    return "Indian (+91) mobile numbers must start with digits 6–9.";
  }
  return null;
}

export function buildE164Phone(countryCode: string, digits: string): string | undefined {
  const cleaned = digits.replace(/\D/g, "");
  if (!cleaned) return undefined;
  return `${countryCode}${cleaned}`;
}

interface PhoneInputProps {
  id: string;
  countryCode: string;
  digits: string;
  onCountryCodeChange: (code: string) => void;
  onDigitsChange: (digits: string) => void;
  error?: string | null;
  required?: boolean;
  label?: string;
}

export function PhoneInput({
  id,
  countryCode,
  digits,
  onCountryCodeChange,
  onDigitsChange,
  error,
  required = false,
  label = "Phone number (optional, for WhatsApp & SOS alerts)",
}: PhoneInputProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-[var(--color-forest-ink)]"
      >
        {label}
      </label>
      <div className="mt-1 flex gap-2">
        <label htmlFor={`${id}-country`} className="sr-only">
          Country dial code
        </label>
        <select
          id={`${id}-country`}
          value={countryCode}
          onChange={(e) => onCountryCodeChange(e.target.value)}
          className="min-h-[44px] shrink-0 rounded-lg border border-[var(--color-stone-border)] bg-[var(--color-white)] px-2.5 py-2 text-sm font-medium text-[var(--color-forest-ink)]"
        >
          {COUNTRY_CODES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>

        <input
          id={id}
          type="tel"
          inputMode="numeric"
          maxLength={10}
          required={required}
          placeholder="9876543210"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          value={digits}
          onChange={(e) => onDigitsChange(e.target.value.replace(/\D/g, "").slice(0, 10))}
          className="min-h-[44px] w-full rounded-lg border border-[var(--color-stone-border)] bg-[var(--color-white)] px-3 py-2 text-base text-[var(--color-forest-ink)]"
        />
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs font-medium text-[var(--color-error)]">
          {error}
        </p>
      )}
    </div>
  );
}
