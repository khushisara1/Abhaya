"use client";

import Link from "next/link";
import React, { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiError, apiRequest } from "@/services/api";

interface LegalCitation {
  source_id: string;
  title: string;
  section: string;
  jurisdiction: string;
  excerpt: string;
}

interface ChatbotResponse {
  answer: string;
  language: string;
  grounded: boolean;
  citations: LegalCitation[];
  disclaimer: string;
  provider: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  citations?: LegalCitation[];
  disclaimer?: string;
}

export default function ChatbotPage() {
  const { user, accessToken, isLoading: authLoading } = useAuth();
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !query.trim()) return;
    const text = query.trim();
    setQuery("");
    setError(null);
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text }]);
    setSending(true);

    try {
      const res = await apiRequest<ChatbotResponse>(
        "/chatbot/query",
        {
          method: "POST",
          body: JSON.stringify({ query: text, language }),
        },
        accessToken
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.answer,
          citations: res.citations,
          disclaimer: res.disclaimer,
        },
      ]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reach legal assistant.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        {authLoading ? (
          <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 space-y-3">
            <Skeleton className="h-8 w-56" label="Loading chatbot" />
            <Skeleton className="h-32 w-full" label="Loading conversation" />
          </div>
        ) : !user ? (
          <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
            <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
              Multilingual Legal &amp; Safety Assistant
            </h1>
            <p className="mt-2 text-sm text-[var(--color-forest-ink-muted)]">
              Sign in to ask questions grounded in verified Indian legal provisions and safety
              helplines.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-sage-green)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)]"
            >
              Sign in
            </Link>
          </section>
        ) : (
          <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
                  Legal &amp; Safety RAG Assistant
                </h1>
                <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                  Source-grounded legal rights &amp; emergency guidance (never fabricates statutes).
                </p>
              </div>
              <div>
                <label htmlFor="chat-lang" className="sr-only">
                  Language
                </label>
                <select
                  id="chat-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as "en" | "hi")}
                  className="min-h-[44px] rounded-lg border border-[var(--color-stone-border)] bg-white px-3 text-sm font-medium text-[var(--color-forest-ink)]"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-[var(--color-info)] bg-[#eef4f9] px-4 py-3 text-xs text-[var(--color-forest-ink)]">
              Informational guidance only—not formal legal representation. For immediate danger in
              India, call <strong>112</strong> or Women Helpline <strong>181</strong>.
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-[var(--color-error)] bg-[#fdf3f2] px-4 py-3 text-sm text-[var(--color-error)]"
              >
                {error}
              </div>
            )}

            <div className="mt-5 space-y-4 min-h-[220px]">
              {messages.length === 0 && (
                <p className="text-sm text-[var(--color-forest-ink-muted)]">
                  Try asking: &ldquo;Can I file a Zero FIR at any police station?&rdquo; or
                  &ldquo;What laws cover stalking or workplace harassment?&rdquo;
                </p>
              )}
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl p-4 text-sm ${
                    msg.role === "user"
                      ? "ml-auto max-w-[85%] bg-[var(--color-sage-tint)] text-[var(--color-forest-ink)]"
                      : "border border-[var(--color-stone-border)] bg-[var(--color-warm-cream)] text-[var(--color-forest-ink)]"
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-[var(--color-stone-border)] pt-2">
                      <p className="text-xs font-semibold text-[var(--color-walnut-brown)]">
                        Verified Sources:
                      </p>
                      {msg.citations.map((c) => (
                        <div
                          key={c.source_id}
                          className="rounded-lg bg-[var(--color-white)] p-2 text-xs"
                        >
                          <p className="font-semibold">
                            [{c.source_id}] {c.title} — {c.section}
                          </p>
                          <p className="mt-0.5 text-[var(--color-forest-ink-muted)]">{c.excerpt}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {msg.disclaimer && (
                    <p className="mt-2 text-[11px] text-[var(--color-forest-ink-muted)]">
                      {msg.disclaimer}
                    </p>
                  )}
                </div>
              ))}
              {sending && (
                <div className="rounded-xl border border-[var(--color-stone-border)] p-4 space-y-2">
                  <Skeleton className="h-4 w-3/4" label="Generating grounded answer" />
                  <Skeleton className="h-4 w-1/2" label="Generating grounded answer" />
                </div>
              )}
            </div>

            <form onSubmit={handleSend} className="mt-5 flex flex-col gap-2 sm:flex-row">
              <label htmlFor="chat-input" className="sr-only">
                Ask a legal or safety question
              </label>
              <input
                id="chat-input"
                type="text"
                required
                placeholder={
                  language === "hi"
                    ? "अपना कानूनी या सुरक्षा प्रश्न पूछें..."
                    : "Ask a legal or safety question..."
                }
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="flex-1 min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 py-2 text-base text-[var(--color-forest-ink)]"
              />
              <button
                type="submit"
                disabled={sending}
                className="min-h-[44px] rounded-lg bg-[var(--color-amber-glow)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)] disabled:opacity-60"
              >
                {sending ? "Sending..." : "Ask"}
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
