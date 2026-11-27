"use client";

import Link from "next/link";
import React, { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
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
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        {authLoading ? (
          <div className="abhaya-card rounded-2xl p-6 space-y-3">
            <Skeleton className="h-8 w-56" label="Loading chatbot" />
            <Skeleton className="h-32 w-full" label="Loading conversation" />
          </div>
        ) : !user ? (
          <section className="abhaya-card rounded-2xl p-8 text-center sm:p-10">
            <div
              className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{ background: "#f5f0ea", color: "var(--color-walnut-brown)" }}
            >
              <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
              </svg>
            </div>
            <h1 className="text-2xl font-extrabold text-[var(--color-forest-ink)]">
              Legal &amp; Safety Assistant
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--color-forest-ink-muted)]">
              Sign in to ask questions grounded in verified Indian legal statutes, Zero FIR procedures, and emergency helplines.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/login" className="btn btn-primary px-6">
                Sign in
              </Link>
              <Link href="/register" className="btn btn-outline px-6">
                Create account
              </Link>
            </div>
          </section>
        ) : (
          <section className="abhaya-card rounded-2xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--color-sand-divider)" }}>
              <div className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{ background: "#f5f0ea", color: "var(--color-walnut-brown)" }}
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
                  </svg>
                </span>
                <div>
                  <h1 className="text-2xl font-extrabold text-[var(--color-forest-ink)]">
                    Legal &amp; Safety RAG Assistant
                  </h1>
                  <p className="text-xs text-[var(--color-forest-ink-muted)]">
                    Source-grounded legal guidance &amp; helplines (statute-verified citations).
                  </p>
                </div>
              </div>
              <div>
                <label htmlFor="chat-lang" className="sr-only">
                  Language
                </label>
                <select
                  id="chat-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as "en" | "hi")}
                  className="min-h-[40px] rounded-lg border border-[var(--color-stone-border)] bg-white px-3 text-xs font-semibold text-[var(--color-forest-ink)]"
                >
                  <option value="en">English (EN)</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-[var(--color-info)] bg-[var(--color-info-tint)] px-4 py-3 text-xs text-[var(--color-forest-ink)]">
              ℹ️ <strong>Informational guidance only</strong> — not formal legal representation. For immediate danger in India, call <strong className="underline">112</strong> or Women Helpline <strong className="underline">181</strong>.
            </div>

            {error && (
              <div role="alert" className="alert-error mt-4">
                {error}
              </div>
            )}

            {/* Chat message thread */}
            <div className="mt-6 space-y-4 min-h-[260px] max-h-[500px] overflow-y-auto pr-1">
              {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <p className="text-sm font-semibold text-[var(--color-forest-ink)]">
                    Ask questions about safety rights and procedures
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)] max-w-md">
                    Examples: &ldquo;Can I file a Zero FIR at any police station?&rdquo;, &ldquo;What are my rights if harassed online?&rdquo;, or &ldquo;How do domestic violence helplines operate?&rdquo;
                  </p>
                </div>
              )}
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-2xl p-4 text-sm leading-relaxed transition-all ${
                    msg.role === "user"
                      ? "ml-auto max-w-[85%] bg-[var(--color-sage-green)] text-white shadow-sm"
                      : "border border-[var(--color-stone-border)] bg-[var(--color-warm-cream)] text-[var(--color-forest-ink)] shadow-xs"
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="mt-3.5 space-y-2 border-t border-[var(--color-stone-border)] pt-2.5">
                      <p className="text-xs font-bold text-[var(--color-walnut-brown)] uppercase tracking-wider">
                        Verified Legal Sources:
                      </p>
                      {msg.citations.map((c) => (
                        <div
                          key={c.source_id}
                          className="rounded-xl bg-[var(--color-white)] p-2.5 text-xs shadow-xs border border-[var(--color-sand-divider)]"
                        >
                          <p className="font-bold text-[var(--color-forest-ink)]">
                            [{c.source_id}] {c.title} — {c.section}
                          </p>
                          <p className="mt-1 text-[var(--color-forest-ink-muted)] leading-normal">{c.excerpt}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {msg.disclaimer && (
                    <p className="mt-2 text-[11px] text-[var(--color-forest-ink-muted)] italic">
                      {msg.disclaimer}
                    </p>
                  )}
                </div>
              ))}
              {sending && (
                <div className="rounded-2xl border border-[var(--color-stone-border)] bg-[var(--color-surface-raised)] p-4 space-y-2">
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
                className="flex-1 min-h-[46px] rounded-xl px-4 py-2.5 text-base"
                style={{ border: "1px solid var(--color-stone-border)" }}
              />
              <button
                type="submit"
                disabled={sending}
                className="btn btn-amber min-h-[46px] px-6 text-sm"
              >
                {sending ? "Sending..." : "Ask AI"}
              </button>
            </form>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
