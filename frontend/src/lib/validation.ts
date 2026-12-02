export interface CountryCodeOption {
  code: string;
  label: string;
  country: string;
}

export const COUNTRY_CODES: CountryCodeOption[] = [
  { code: "+91", label: "IN +91", country: "India" },
  { code: "+1", label: "US/CA +1", country: "United States / Canada" },
  { code: "+44", label: "UK +44", country: "United Kingdom" },
  { code: "+61", label: "AU +61", country: "Australia" },
  { code: "+65", label: "SG +65", country: "Singapore" },
  { code: "+971", label: "AE +971", country: "UAE" },
  { code: "+49", label: "DE +49", country: "Germany" },
  { code: "+81", label: "JP +81", country: "Japan" },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmailFormat(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) {
    return "Email address is required.";
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return "Enter a valid email address (e.g. name@domain.com).";
  }
  return null;
}

export function stripNonDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function validatePhoneDigits(countryCode: string, rawDigits: string): string | null {
  const digits = stripNonDigits(rawDigits);
  if (!digits) {
    return null;
  }

  if (countryCode === "+91") {
    if (digits.length !== 10) {
      return "Indian mobile numbers must be exactly 10 digits.";
    }
    if (!/^[6-9]/.test(digits)) {
      return "Indian mobile numbers must start with 6, 7, 8, or 9.";
    }
    return null;
  }

  const dialDigits = stripNonDigits(countryCode);
  const totalDigits = dialDigits.length + digits.length;
  if (digits.length < 6 || totalDigits < 8 || totalDigits > 15) {
    return "Enter a valid phone number for the selected country code.";
  }
  return null;
}

export function buildE164Phone(countryCode: string, rawDigits: string): string | undefined {
  const digits = stripNonDigits(rawDigits);
  if (!digits) {
    return undefined;
  }
  return `${countryCode}${digits}`;
}

export interface FastApiValidationItem {
  loc?: Array<string | number>;
  msg?: string;
}

export function parseFastApiValidationErrors(detail: unknown): {
  message: string;
  fieldErrors: Record<string, string>;
} {
  if (typeof detail === "string" && detail.trim()) {
    return { message: detail, fieldErrors: {} };
  }

  if (Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {};
    const messages: string[] = [];

    for (const item of detail as FastApiValidationItem[]) {
      const rawMsg = typeof item?.msg === "string" ? item.msg : "Invalid value.";
      const cleanMsg = rawMsg.replace(/^Value error,\s*/i, "").trim();
      const locParts = Array.isArray(item?.loc) ? item.loc : [];
      const fieldKey = [...locParts]
        .reverse()
        .find(
          (part): part is string =>
            typeof part === "string" && !["body", "query", "path", "header"].includes(part)
        );

      if (fieldKey && !fieldErrors[fieldKey]) {
        fieldErrors[fieldKey] = cleanMsg;
      }
      if (cleanMsg) {
        messages.push(cleanMsg);
      }
    }

    return {
      message: messages[0] ?? "Request failed. Please check your input and try again.",
      fieldErrors,
    };
  }

  return {
    message: "Request failed. Please check your input and try again.",
    fieldErrors: {},
  };
}
