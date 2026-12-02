"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  Bell,
  ChevronDown,
  MapPin,
  Menu,
  Phone,
  Scale,
  Shield,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";

interface FeatureItem {
  href: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const FEATURE_ITEMS: FeatureItem[] = [
  {
    href: "/safe-map",
    label: "Safer Routes",
    description: "Live safety mapping & route risk scoring",
    icon: MapPin,
  },
  {
    href: "/acoustic",
    label: "Acoustic AI",
    description: "Real-time distress audio & scream detection",
    icon: AudioLines,
  },
  {
    href: "/chatbot",
    label: "Legal AI",
    description: "Interactive legal rights & emergency advice",
    icon: Scale,
  },
  {
    href: "/guardian-dashboard",
    label: "Alerts",
    description: "Active incident feeds & safety notifications",
    icon: Bell,
  },
  {
    href: "/guardians",
    label: "Trusted Circle",
    description: "Manage emergency contacts & guardian circle",
    icon: Users,
  },
];

export function AppHeader() {
  const { user, isLoading, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const featuresRef = useRef<HTMLDivElement>(null);

  const isAdmin = user?.role === "admin" || user?.role === "authority";

  const closeMenu = () => {
    setMenuOpen(false);
    setFeaturesOpen(false);
  };

  // Close dropdown on click outside or escape key
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (featuresRef.current && !featuresRef.current.contains(event.target as Node)) {
        setFeaturesOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setFeaturesOpen(false);
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <>
      {/* Compact Emergency Ribbon */}
      <div className="emergency-ribbon" role="region" aria-label="National Emergency Hotline">
        <div className="page-width flex w-full items-center justify-center gap-2 text-center">
          <span className="opacity-95">For immediate emergencies in India:</span>
          <a
            href="tel:112"
            aria-label="Call India's national emergency number 112"
            className="inline-flex items-center gap-1 font-bold underline underline-offset-2 hover:opacity-90 transition-opacity"
          >
            <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Call 112</span>
            <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Main Site Header */}
      <header className="site-header">
        <div className="site-header__inner page-width">
          {/* Brand lockup */}
          <Link
            href="/"
            className="brand-lockup group"
            aria-label="ABHAYA home"
            onClick={closeMenu}
          >
            <span className="brand-mark" aria-hidden="true">
              <Shield />
              <span className="brand-mark__spark">+</span>
            </span>
            <span className="brand-name">
              <strong>ABHAYA</strong>
              <small>YOUR SAFETY, YOUR WAY</small>
            </span>
          </Link>

          {/* Desktop Navigation (Visible on lg: 1024px and up) */}
          <nav className="desktop-nav hidden lg:flex items-center gap-6 xl:gap-8 whitespace-nowrap" aria-label="Main navigation">
            <Link
              href="/#features"
              className="text-sm font-semibold text-[var(--color-muted-foreground)] hover:text-primary transition-colors py-1"
            >
              What it does
            </Link>
            <Link
              href="/#how-it-works"
              className="text-sm font-semibold text-[var(--color-muted-foreground)] hover:text-primary transition-colors py-1"
            >
              How it works
            </Link>

            {/* Accessible Features Dropdown */}
            <div ref={featuresRef} className="relative">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-muted-foreground)] hover:text-primary transition-colors py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md cursor-pointer"
                aria-expanded={featuresOpen}
                aria-haspopup="true"
                aria-controls="features-dropdown-menu"
                onClick={() => setFeaturesOpen((prev) => !prev)}
              >
                <span>Features</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${featuresOpen ? "rotate-180 text-primary" : ""}`}
                  aria-hidden="true"
                />
              </button>

              {featuresOpen && (
                <div
                  id="features-dropdown-menu"
                  role="menu"
                  aria-orientation="vertical"
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-80 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-2 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="px-3 py-1.5 text-[0.6875rem] font-bold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                    Safety Features & Tools
                  </div>
                  <div className="space-y-1">
                    {FEATURE_ITEMS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          role="menuitem"
                          onClick={() => setFeaturesOpen(false)}
                          className="flex items-start gap-3 rounded-lg p-2 hover:bg-[var(--color-brand-soft)] transition-colors group"
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-muted)] text-[var(--color-primary)] group-hover:bg-primary group-hover:text-primary-foreground transition-colors mt-0.5">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-[var(--color-foreground)] group-hover:text-primary transition-colors leading-tight">
                              {item.label}
                            </div>
                            <div className="text-xs text-[var(--color-muted-foreground)] leading-snug mt-0.5 whitespace-normal">
                              {item.description}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {isAdmin && (
              <Link
                href="/admin"
                className="text-sm font-semibold text-primary hover:underline transition-colors py-1"
              >
                Admin
              </Link>
            )}
          </nav>

          {/* Header Actions */}
          <div className="header-actions flex items-center gap-2.5 sm:gap-3">
            {isLoading ? (
              <span className="abhaya-skeleton h-9 w-20 rounded-lg" aria-label="Checking session" />
            ) : user ? (
              <div className="flex items-center gap-2">
                <span className="hidden xl:inline-block rounded-full bg-[var(--color-brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-primary)] max-w-[130px] truncate">
                  {user.full_name}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-1.5 text-xs font-semibold text-[var(--color-foreground)] hover:bg-[var(--color-accent)] hover:text-[var(--color-accent-foreground)] transition-colors cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="hidden lg:flex items-center gap-2">
                <Link
                  href="/login"
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-foreground)] hover:bg-[var(--color-muted)] transition-colors"
                >
                  Sign in
                </Link>
                {/* Forest-green background with clean WHITE text */}
                <Link
                  href="/register"
                  style={{ color: "#ffffff" }}
                  className="rounded-lg bg-[var(--color-brand-deep)] px-3.5 py-1.5 text-sm font-semibold !text-white text-white shadow-xs hover:bg-[var(--color-brand-deeper)] transition-colors"
                >
                  <span style={{ color: "#ffffff" }} className="!text-white text-white font-semibold">
                    Get started
                  </span>
                </Link>
              </div>
            )}

            {/* Exactly ONE clearly visible red SOS button (links to /sos page, does not trigger alert automatically) */}
            <Link
              href="/sos"
              style={{ color: "#ffffff" }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--color-safety)] px-3.5 py-1.5 text-sm font-bold !text-white text-white shadow-xs hover:opacity-90 active:scale-95 transition-all"
              aria-label="SOS emergency assist"
            >
              <span style={{ color: "#ffffff" }} className="!text-white text-white font-bold">
                SOS
              </span>
            </Link>

            {/* Mobile / Tablet Menu Toggle Button */}
            <button
              type="button"
              className="mobile-menu-toggle inline-flex lg:hidden p-1.5 text-[var(--color-foreground)] rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-muted)] transition-colors cursor-pointer"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {menuOpen && (
          <nav
            id="mobile-navigation"
            className="mobile-nav page-width abhaya-fade-in lg:hidden border border-[var(--color-border)] rounded-xl bg-[var(--color-card)] shadow-xl p-4 my-2"
            aria-label="Mobile navigation"
          >
            <div className="flex flex-col space-y-1">
              <Link
                href="/#features"
                onClick={closeMenu}
                className="px-3 py-2 text-sm font-semibold text-[var(--color-foreground)] hover:bg-[var(--color-brand-soft)] rounded-lg transition-colors"
              >
                What it does
              </Link>
              <Link
                href="/#how-it-works"
                onClick={closeMenu}
                className="px-3 py-2 text-sm font-semibold text-[var(--color-foreground)] hover:bg-[var(--color-brand-soft)] rounded-lg transition-colors"
              >
                How it works
              </Link>

              <div className="pt-2 pb-1">
                <span className="px-3 text-[0.6875rem] font-bold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                  Safety Features
                </span>
              </div>

              {FEATURE_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeMenu}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-[var(--color-foreground)] hover:bg-[var(--color-brand-soft)] transition-colors"
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--color-muted)] text-[var(--color-primary)]">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm leading-tight">{item.label}</div>
                      <div className="text-xs text-[var(--color-muted-foreground)]">{item.description}</div>
                    </div>
                  </Link>
                );
              })}

              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={closeMenu}
                  className="px-3 py-2 text-sm font-semibold text-primary hover:bg-[var(--color-brand-soft)] rounded-lg transition-colors"
                >
                  Admin
                </Link>
              )}

              {/* Account Section in Mobile Menu */}
              <div className="mt-3 border-t border-[var(--color-border)] pt-3">
                {user ? (
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-xs font-semibold text-[var(--color-foreground)] truncate">
                      {user.full_name}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        closeMenu();
                        void logout();
                      }}
                      className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-foreground)] hover:bg-[var(--color-accent)]"
                    >
                      Sign out
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Link
                      href="/login"
                      onClick={closeMenu}
                      className="flex items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-xs font-semibold text-[var(--color-foreground)] hover:bg-[var(--color-muted)] text-center transition-colors"
                    >
                      Sign in
                    </Link>
                    <Link
                      href="/register"
                      onClick={closeMenu}
                      style={{ color: "#ffffff" }}
                      className="flex items-center justify-center rounded-lg bg-[var(--color-brand-deep)] px-3 py-2 text-xs font-semibold !text-white text-white shadow-xs hover:bg-[var(--color-brand-deeper)] text-center transition-colors"
                    >
                      <span style={{ color: "#ffffff" }} className="!text-white text-white font-semibold">
                        Get started
                      </span>
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </nav>
        )}
      </header>

      {/* Unverified Email Banner */}
      {user && !user.is_email_verified && (
        <div
          role="status"
          className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-950"
        >
          <div className="page-width flex flex-wrap items-center justify-center gap-2 text-center">
            <span className="inline-flex items-center rounded-full bg-amber-200/80 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-900">
              Unverified email
            </span>
            <span>
              Your email ({user.email}) is not verified yet.
            </span>
            <Link
              href="/verify-email"
              className="inline-flex items-center rounded-md bg-amber-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800 transition-colors"
            >
              Verify email
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
