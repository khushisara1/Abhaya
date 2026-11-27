"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioLines,
  Check,
  Footprints,
  Languages,
  MapPin,
  MessageCircle,
  Pause,
  Play,
  Scale,
  Shield,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";

const languages = [
  "English",
  "Hindi",
  "Bengali",
  "Tamil",
  "Telugu",
  "Kannada",
  "Malayalam",
  "Marathi",
  "Gujarati",
  "Punjabi",
  "Urdu",
  "Odia",
];

const capabilities = [
  {
    icon: AudioLines,
    title: "A call for help, heard",
    detail:
      "On-device acoustic detection can recognize distress patterns, even when reaching for a phone isn't possible.",
    label: "Hands-free detection",
    tone: "feature-mark--lime",
    href: "/acoustic",
  },
  {
    icon: MapPin,
    title: "A safer way through",
    detail:
      "Thoughtful route suggestions help you steer clear of reported hotspots and make informed choices.",
    label: "Safer routes",
    tone: "feature-mark--blue",
    href: "/safe-map",
  },
  {
    icon: UsersRound,
    title: "Your people, in the loop",
    detail:
      "Keep a trusted circle close with live location sharing and check-ins during emergencies, strictly on your terms.",
    label: "Trusted circle",
    tone: "feature-mark--coral",
    href: "/guardians",
  },
  {
    icon: Languages,
    title: "Guidance that speaks your language",
    detail:
      "Find clear, practical safety and legal guidance in English, Hindi, and regional languages that feel natural to you.",
    label: "Multilingual",
    tone: "feature-mark--violet",
    href: "/chatbot",
  },
  {
    icon: Scale,
    title: "Know where you stand",
    detail:
      "Source-grounded answers help make important rights, Zero FIR procedures, and legal steps easier to understand.",
    label: "Legal guidance",
    tone: "feature-mark--amber",
    href: "/chatbot",
  },
  {
    icon: MessageCircle,
    title: "Live alerts & dashboard",
    detail:
      "A dedicated real-time dashboard lets trusted guardians monitor active SOS alerts, coordinates, and battery level.",
    label: "Live guardian alerts",
    tone: "feature-mark--green",
    href: "/guardian-dashboard",
  },
];

const steps = [
  {
    icon: UsersRound,
    number: "01",
    title: "Choose your circle",
    detail: "Decide who you trust and connect them as your emergency guardians with customized permissions.",
  },
  {
    icon: ShieldCheck,
    number: "02",
    title: "Make it yours",
    detail: "Enable on-device acoustic detection and set your safety preferences with total privacy control.",
  },
  {
    icon: Footprints,
    number: "03",
    title: "Move with confidence",
    detail: "Compare risk-scored routes before walking and trigger immediate SOS whenever you need support.",
  },
];

export default function HomePage() {
  const [previewRunning, setPreviewRunning] = useState(false);
  const [routeMode, setRouteMode] = useState<"safer" | "quickest">("safer");
  const [selectedLanguage, setSelectedLanguage] = useState("English");

  return (
    <div className="app-frame flex min-h-screen flex-col">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <AppHeader />

      <main id="main-content" className="flex-1">
        {/* ── Hero Section ──────────────────────────────────── */}
        <section className="hero" aria-labelledby="hero-title">
          <div
            className="hero-image"
            role="img"
            aria-label="A woman walking confidently on a bright city sidewalk at dusk"
          />
          <div className="hero-content page-width">
            <div className="hero-copy">
              <p className="eyebrow eyebrow--light">
                <span className="eyebrow-dot" /> A little more peace of mind
              </p>
              <h1 id="hero-title">Safety shouldn&apos;t need a free hand.</h1>
              <p className="hero-lede">
                Meet personal safety that listens for distress, helps you find a safer way, and keeps
                the people you trust close.
              </p>
              <div className="hero-actions">
                <Button asChild size="lg" className="hero-cta">
                  <Link href="/register">
                    Get started free <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
                <Link className="hero-secondary" href="/sos">
                  Open Live SOS <ArrowRight aria-hidden="true" />
                </Link>
              </div>
              <div className="hero-footnote">
                <ShieldCheck aria-hidden="true" />
                <span>Built around privacy, choice, and your trusted circle.</span>
              </div>
            </div>
            <div className="hero-caption" aria-hidden="true">
              <span>ABHAYA</span>
              <span>Personal safety, one step ahead.</span>
            </div>
          </div>
        </section>

        {/* ── Intro Band ────────────────────────────────────── */}
        <section className="intro-band" aria-label="ABHAYA in brief">
          <div className="page-width intro-band__inner">
            <p>Support that stays ready</p>
            <span className="intro-divider" aria-hidden="true" />
            <p>Safer routes, not guesswork</p>
            <span className="intro-divider" aria-hidden="true" />
            <p>Guidance in 12 languages</p>
          </div>
        </section>

        {/* ── Interactive Preview Console Section ───────────── */}
        <section className="preview-section section-pad" id="preview" aria-labelledby="preview-title">
          <div className="page-width preview-layout">
            <div className="preview-copy">
              <p className="eyebrow">
                <span className="eyebrow-dot" /> A look inside
              </p>
              <h2 id="preview-title">Your safety, in one thoughtful place.</h2>
              <p className="section-lede">
                A clearer picture of the journey ahead, the people beside you, and the support you can
                reach for.
              </p>

              <div className="preview-feature-list">
                <div className="preview-feature">
                  <span className="preview-feature__icon">
                    <ShieldCheck aria-hidden="true" />
                  </span>
                  <div>
                    <strong>Privacy comes first</strong>
                    <p>Distress detection is designed to process strictly on your device.</p>
                  </div>
                </div>
                <div className="preview-feature">
                  <span className="preview-feature__icon">
                    <UsersRound aria-hidden="true" />
                  </span>
                  <div>
                    <strong>Your circle, your choice</strong>
                    <p>You choose who can see your updates and when you share them.</p>
                  </div>
                </div>
              </div>

              <p className="demo-disclaimer">
                <span className="demo-disclaimer__dot" /> Interactive safety preview below. It demonstrates the platform interface.
              </p>
            </div>

            <div className="preview-console" aria-label="ABHAYA sample safety dashboard">
              <div className="console-topbar">
                <div className="console-brand">
                  <span className="console-brand__mark">
                    <Shield aria-hidden="true" />
                  </span>
                  <span>
                    <strong>My safety</strong>
                    <small>PERSONAL PREVIEW</small>
                  </span>
                </div>
                <span className="demo-state" aria-live="polite">
                  <span className={previewRunning ? "demo-state__dot is-running" : "demo-state__dot"} />
                  {previewRunning ? "Preview on" : "Preview only"}
                </span>
              </div>

              <div className="console-map-head">
                <div>
                  <span className="console-kicker">SAMPLE JOURNEY</span>
                  <strong>Park Street, Kolkata</strong>
                </div>
                <Link href="/safe-map" className="map-chip hover:text-primary transition-colors">
                  <MapPin aria-hidden="true" /> Open Safe Map ↗
                </Link>
              </div>

              <div className={`map-canvas map-canvas--${routeMode}`}>
                <svg
                  className="route-map"
                  viewBox="0 0 720 380"
                  role="img"
                  aria-labelledby="sample-map-title sample-map-description"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <title id="sample-map-title">Illustrative route preview in Kolkata</title>
                  <desc id="sample-map-description">
                    A sample map showing a suggested safer path between two points. It is not live navigation.
                  </desc>
                  <path className="map-park" d="M408 0h312v122H573l-69-30-96 15z" />
                  <path
                    className="map-block"
                    d="M0 0h147l25 92-41 63H0zM218 0h97l28 88-56 52-94-48zM0 219l97-37 47 76-33 122H0zM183 207l101-28 33 90-56 111H142l27-111zM511 178l89-30 120 54v178H548l-29-91z"
                  />
                  <path
                    className="map-road map-road--major"
                    d="M-30 173C95 148 140 194 228 174s142-55 238-33 151 71 284 24"
                  />
                  <path
                    className="map-road"
                    d="M168-25c-16 84 1 124 31 182s40 102 19 252M330-18c-24 79-19 121 8 177s33 106 18 250M497-30c-14 76 8 120 41 181s26 116 6 252M-22 299c126-53 182-37 271-3s167 51 272 5 124-48 228-29"
                  />
                  <path
                    className="map-road map-road--small"
                    d="M40 89c85 19 122 22 183 8m101 4c78 29 120 25 203 4M63 241c66-19 115-27 179-10m166 116c33-37 70-61 126-75M574 116c33 3 62 12 96 31"
                  />
                  <circle className="map-risk" cx="517" cy="108" r="34" />
                  <circle className="map-risk-dot" cx="517" cy="108" r="5" />
                  <path
                    className="map-route map-route--safer"
                    d="M94 300c59-44 97-53 148-37s86 32 121 2 65-42 96-26 60 39 85 12 27-42 48-73"
                  />
                  <path
                    className="map-route map-route--quickest"
                    d="M94 300c64-64 111-100 176-111s117 5 174-31 81-39 150-50"
                  />
                  <circle className="map-origin-halo" cx="94" cy="300" r="14" />
                  <circle className="map-origin" cx="94" cy="300" r="6" />
                  <g className="map-destination" transform="translate(592 178)">
                    <path d="M0-15c-9 0-16 7-16 16 0 12 16 28 16 28S16 13 16 1C16-8 9-15 0-15z" />
                    <circle cx="0" cy="1" r="5" />
                  </g>
                  <text className="map-label" x="54" y="276">
                    START
                  </text>
                  <text className="map-label" x="557" y="158">
                    DESTINATION
                  </text>
                  <text className="map-place" x="289" y="70">
                    Maidan
                  </text>
                  <text className="map-place" x="530" y="320">
                    Park Street
                  </text>
                </svg>
                <div className="map-route-summary">
                  <span className="map-route-summary__icon">
                    <ShieldCheck aria-hidden="true" />
                  </span>
                  <span>
                    <small>{routeMode === "safer" ? "SUGGESTED ROUTE" : "QUICKEST ROUTE"}</small>
                    <strong>
                      {routeMode === "safer" ? "12 min · better-lit streets" : "9 min · main road"}
                    </strong>
                  </span>
                </div>
                <span className="map-attribution">Illustrative map preview</span>
              </div>

              <div className="console-controls">
                <div className="route-choice" role="group" aria-label="Choose a sample route">
                  <Button
                    type="button"
                    size="sm"
                    variant={routeMode === "safer" ? "default" : "outline"}
                    aria-pressed={routeMode === "safer"}
                    onClick={() => setRouteMode("safer")}
                  >
                    <ShieldCheck aria-hidden="true" /> Safer
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={routeMode === "quickest" ? "default" : "outline"}
                    aria-pressed={routeMode === "quickest"}
                    onClick={() => setRouteMode("quickest")}
                  >
                    Quickest
                  </Button>
                </div>
                <Button
                  type="button"
                  size="sm"
                  className="preview-toggle"
                  aria-pressed={previewRunning}
                  onClick={() => setPreviewRunning((running) => !running)}
                >
                  {previewRunning ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                  {previewRunning ? "Pause preview" : "Try safety preview"}
                </Button>
              </div>
              {previewRunning && (
                <p className="preview-live-note" role="status">
                  <Check aria-hidden="true" /> Demo preview active — no real sensor or alert is triggered.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* ── Features Section ──────────────────────────────── */}
        <section className="features-section section-pad" id="features" aria-labelledby="features-title">
          <div className="page-width">
            <div className="section-heading">
              <div>
                <p className="eyebrow">
                  <span className="eyebrow-dot" /> Thoughtful by design
                </p>
                <h2 id="features-title">A little more ready for real life.</h2>
              </div>
              <p className="section-lede section-lede--aside">
                One connected set of safety tools, designed to make informed, safer choices effortless.
              </p>
            </div>

            <div className="capability-grid">
              {capabilities.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Link href={feature.href} key={feature.title} className="capability-item group block text-inherit no-underline">
                    <div className="capability-item__top">
                      <span className={`feature-mark ${feature.tone}`}>
                        <Icon aria-hidden="true" />
                      </span>
                      <span className="feature-label">{feature.label}</span>
                    </div>
                    <h3>{feature.title}</h3>
                    <p>{feature.detail}</p>
                    <span className="capability-rule" aria-hidden="true" />
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── How It Works Section ──────────────────────────── */}
        <section className="how-section section-pad" id="how-it-works" aria-labelledby="how-title">
          <div className="page-width how-layout">
            <div className="how-intro">
              <p className="eyebrow eyebrow--light">
                <span className="eyebrow-dot" /> Made to feel simple
              </p>
              <h2 id="how-title">Safety should fit into your life.</h2>
              <p>Start with the people and choices that matter to you. The rest can grow around them.</p>
              <Button asChild size="lg" className="how-cta">
                <Link href="/register">
                  Create your account <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
            <div className="steps-list">
              {steps.map((step) => {
                const Icon = step.icon;
                return (
                  <article className="step-row" key={step.number}>
                    <span className="step-number">{step.number}</span>
                    <span className="step-icon">
                      <Icon aria-hidden="true" />
                    </span>
                    <div className="step-copy">
                      <h3>{step.title}</h3>
                      <p>{step.detail}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── Language Section ──────────────────────────────── */}
        <section className="language-section section-pad" id="languages" aria-labelledby="languages-title">
          <div className="page-width language-layout">
            <div className="language-intro">
              <p className="eyebrow">
                <span className="eyebrow-dot" /> Your words matter
              </p>
              <h2 id="languages-title">Safety guidance that feels like yours.</h2>
              <p className="section-lede">
                Clear, grounded answers in the language you choose — because understanding should never
                be another barrier.
              </p>
            </div>
            <div className="language-demo">
              <div className="language-demo__top">
                <span className="language-demo__icon">
                  <Languages aria-hidden="true" />
                </span>
                <div>
                  <small>YOUR GUIDANCE, YOUR LANGUAGE</small>
                  <strong>Start where you feel comfortable.</strong>
                </div>
              </div>
              <label htmlFor="guidance-language">Choose a language</label>
              <select
                id="guidance-language"
                value={selectedLanguage}
                onChange={(event) => setSelectedLanguage(event.currentTarget.value)}
              >
                {languages.map((language) => (
                  <option key={language} value={language}>
                    {language}
                  </option>
                ))}
              </select>
              <p className="language-selection" aria-live="polite">
                <Check aria-hidden="true" /> Showing sample guidance in <strong>{selectedLanguage}</strong>
              </p>
              <p className="language-disclaimer">
                Grounded legal and helpline answers available in English, Hindi, and regional languages via the Legal AI assistant.
              </p>
            </div>
          </div>
        </section>

        {/* ── Closing Section ───────────────────────────────── */}
        <section className="closing-section" aria-labelledby="closing-title">
          <div className="page-width closing-content">
            <div className="closing-mark" aria-hidden="true">
              <ShieldCheck />
            </div>
            <div className="closing-copy">
              <p className="eyebrow eyebrow--light">ABHAYA · BUILT FOR SAFETY</p>
              <h2 id="closing-title">A little more confidence, wherever you go.</h2>
            </div>
            <Button asChild size="lg" className="closing-cta">
              <Link href="/register">
                Get started with ABHAYA <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
