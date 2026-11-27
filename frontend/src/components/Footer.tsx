import Link from "next/link";
import { Shield } from "lucide-react";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="page-width footer-main">
        <div className="footer-brand">
          <Link href="/" className="brand-lockup" aria-label="ABHAYA home">
            <span className="brand-mark" aria-hidden="true">
              <Shield />
              <span className="brand-mark__spark">+</span>
            </span>
            <span className="brand-name">
              <strong>ABHAYA</strong>
              <small>YOUR SAFETY, YOUR WAY</small>
            </span>
          </Link>
          <p>Safety that listens, sees, and speaks — before you have to ask.</p>
        </div>
        <div className="footer-links">
          <div>
            <strong>Explore</strong>
            <Link href="/#features">What it does</Link>
            <Link href="/#how-it-works">How it works</Link>
            <Link href="/sos">Live SOS</Link>
            <Link href="/safe-map">Safer Routes</Link>
            <Link href="/chatbot">Legal AI</Link>
            <Link href="/guardians">Trusted Circle</Link>
          </div>
          <div>
            <strong>In an emergency</strong>
            <a href="tel:112">India emergency · 112</a>
            <a href="tel:181">Women’s helpline · 181</a>
            <a href="tel:1091">Distress helpline · 1091</a>
            <a href="tel:100">Police · 100</a>
          </div>
          <div>
            <strong>Legal &amp; Safety</strong>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms &amp; Disclaimers</Link>
          </div>
        </div>
      </div>
      <div className="page-width footer-bottom">
        <span>© {new Date().getFullYear()} ABHAYA · Personal Safety Platform · Built by Khushi Saraswat</span>
        <span>Assistive safety platform. In immediate danger, always call 112.</span>
      </div>
    </footer>
  );
}
