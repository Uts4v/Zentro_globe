import {
  type CSSProperties,
  type FormEvent,
  type PointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  RotateCw,
  Send,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { LandingFooter, LandingHeader } from "@/features/dashboard/components/LandingNavigation";
import landingStyles from "@/features/dashboard/components/public-landing.css?raw";
import themeStyles from "@/features/dashboard/components/landing-theme.css?raw";
import "@/features/dashboard/components/landing-play.css";
import { Reveal } from "@/features/dashboard/components/LandingReveal";
import { ZentroWriting } from "@/features/dashboard/components/ZentroWriting";
import { submitContactForm } from "../api/contact";
import "./contact-page.css";

const QUICK_SUBJECTS = [
  "Product Demo",
  "POS & Thermal Printing",
  "Pricing & Subscriptions",
  "Partnership Inquiry",
  "Technical Support",
] as const;

const CONTACT_FAQ = [
  [
    "How quickly does the Zentro team reply?",
    "Our support and onboarding specialists in Kathmandu reply to all inquiries within 1 business day — and urgent POS questions during service hours are prioritized right away.",
  ],
  [
    "Can you help migrate our existing café menu and printers?",
    "Yes. Share your printed menu or current POS setup in your message and our team can walk you through AI menu scanning, KOT routing, and Windows/Mac thermal printer installation.",
  ],
  [
    "Do you offer plans for multi-outlet brands or franchises?",
    "Yes — Zentro supports multi-branch brands, consolidated reporting, and custom volume pricing for restaurant groups and hotel chains across Nepal and India.",
  ],
  [
    "Can we book a live walkthrough before signing up?",
    "Absolutely. Pick “Product Demo” in the form above and tell us your preferred time — we'll show you counter billing, table QR ordering, and loyalty rewards live.",
  ],
] as const;

const PHONE_REGEX = /^[0-9+\-().\s]{6,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface FormValues {
  full_name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  website: string; // invisible honeypot
}

type FormErrors = Partial<Record<keyof Omit<FormValues, "website">, string>>;

const INITIAL_VALUES: FormValues = {
  full_name: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
  website: "",
};

function validateForm(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  const name = values.full_name.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();
  const subject = values.subject.trim();
  const message = values.message.trim();

  if (!name) errors.full_name = "Please enter your full name.";
  else if (name.length < 2) errors.full_name = "Full name must be at least 2 characters.";
  else if (name.length > 120) errors.full_name = "Full name cannot exceed 120 characters.";

  if (!email) errors.email = "Please enter your email address.";
  else if (!EMAIL_REGEX.test(email)) errors.email = "Please enter a valid email address.";

  if (phone && !PHONE_REGEX.test(phone)) {
    errors.phone = "Please enter a valid phone number (e.g. +977 9862279973).";
  }

  if (!subject) errors.subject = "Please enter a subject.";
  else if (subject.length < 3) errors.subject = "Subject must be at least 3 characters.";
  else if (subject.length > 160) errors.subject = "Subject cannot exceed 160 characters.";

  if (!message) errors.message = "Please enter your message.";
  else if (message.length < 10) {
    errors.message = "Please include at least 10 characters so our team can help you.";
  } else if (message.length > 4000) {
    errors.message = "Message cannot exceed 4,000 characters.";
  }

  return errors;
}

export function ContactPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const subjectInputRef = useRef<HTMLInputElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  // Scroll progress bar + subtle Zentro watermark sync — identical to PublicLandingScreen
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const phone = window.matchMedia("(max-width: 800px), (pointer: coarse)");
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      if (!phone.matches) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        el.style.setProperty("--drift", `${Math.min(60, Math.max(0, y * 0.12))}px`);
        el.style.setProperty("--page", String(max > 0 ? Math.min(1, Math.max(0, y / max)) : 0));
      }
      setScrolled(y > 12);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("resize", onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // Live form readiness indicator (4 required fields)
  const completedRequired = useMemo(() => {
    let count = 0;
    if (values.full_name.trim().length >= 2) count += 1;
    if (EMAIL_REGEX.test(values.email.trim())) count += 1;
    if (values.subject.trim().length >= 3) count += 1;
    if (values.message.trim().length >= 10) count += 1;
    return count;
  }, [values.full_name, values.email, values.subject, values.message]);

  const handleCardTilt = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === "touch" || cardFlipped) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - 0.5) * -12}deg`);
    e.currentTarget.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 16}deg`);
  };

  const resetCardTilt = (e: PointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty("--rx", "0deg");
    e.currentTarget.style.setProperty("--ry", "0deg");
  };

  function updateField<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (field !== "website") {
      const errorKey = field as keyof FormErrors;
      if (errors[errorKey]) {
        setErrors((prev) => ({ ...prev, [errorKey]: undefined }));
      }
    }
    if (serverError) setServerError(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;

    const validationErrors = validateForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setServerError("Please review the highlighted fields before sending.");
      return;
    }

    setErrors({});
    setServerError(null);
    setSubmitting(true);

    try {
      const response = await submitContactForm({
        full_name: values.full_name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        subject: values.subject.trim(),
        message: values.message.trim(),
        website: values.website,
      });
      const msg =
        response?.detail ||
        "Thank you for reaching out! Your message has been sent to our team.";
      setSubmittedMessage(msg);
      setValues(INITIAL_VALUES);
      toast.success("Message sent to Zentro Support");
    } catch (err: unknown) {
      const typedErr = err as Error & { status?: number };
      const message =
        typedErr?.status === 429
          ? "You have sent several messages recently. Please wait a bit or email support@zentroloyalty.app directly."
          : typedErr?.message ||
          "We could not send your message right now. Please try again or email support@zentroloyalty.app.";
      setServerError(message);
      toast.error("Could not send message");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div ref={rootRef} className="zt-site flex min-h-dvh flex-col">
      <style>{themeStyles.split("\n")[0] + landingStyles + themeStyles}</style>

      {/* Scroll progress bar matching homepage */}
      <div
        aria-hidden
        className="zt-progress fixed inset-x-0 top-0 z-50 h-0.5 origin-left"
        style={{ transform: "scaleX(var(--page, 0))" }}
      />

      <a
        href="#contact-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-[#1f8a5b] focus:px-4 focus:py-3 focus:text-white"
      >
        Skip to main content
      </a>

      <ZentroWriting />
      <LandingHeader scrolled={scrolled} />

      <main id="contact-main" tabIndex={-1} className="flex-1">
        {/* Inset Deep-Emerald Hero with Flowing SVG Waves & 3D Tilt Contact Card */}
        <section className="zh zc-hero" aria-labelledby="contact-hero-title">
          <div className="zh-bg" aria-hidden="true">
            {[0, 1].map((layer) => (
              <svg key={layer} viewBox="0 0 2880 600" preserveAspectRatio="none">
                {Array.from({ length: 9 }, (_, i) => (
                  <path
                    key={i}
                    d={`M0 ${200 + i * 26} q180 ${-150 + i * 9} 360 0 t360 0 t360 0 t360 0 t360 0 t360 0 t360 0 t360 0`}
                  />
                ))}
              </svg>
            ))}
          </div>

          <div className="zc-hero-grid">
            <div className="zc-hero-copy">
              <span className="zc-eyebrow">
                <span className="zc-eyebrow-dot" aria-hidden="true" />
                Hospitality Support Desk
              </span>
              <h1 id="contact-hero-title">Let&apos;s Talk About Your Business</h1>
              <p>
                Running a café, bakery, or full-service restaurant? Reach out to the Zentro team
                for live product walkthroughs, POS &amp; printer setup, multi-outlet partnerships,
                or day-to-day support.
              </p>
              <div className="zc-hero-actions">
                <a
                  href="#contact-form"
                  className="zt-button zh-dark"
                  onClick={() => {
                    window.setTimeout(() => subjectInputRef.current?.focus(), 420);
                  }}
                >
                  Write to our team <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </a>
                <a href="tel:+9779862279973" className="zt-button zh-light">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  +977 9862279973
                </a>
              </div>
              <ul className="zc-hero-proof">
                <li>Replies within 1 business day</li>
                <li>Kathmandu-based team</li>
                <li>Direct email to support@zentroloyalty.app</li>
              </ul>
            </div>

            {/* Interactive 3D Tilt & Flip Zentro Contact Card */}
            <div className="zc-card-stage">
              <button
                type="button"
                className={`zc-biz-card ${cardFlipped ? "is-flipped" : ""}`}
                onPointerMove={handleCardTilt}
                onPointerLeave={resetCardTilt}
                onClick={() => setCardFlipped((f) => !f)}
                aria-label="Zentro Contact Card. Press to flip for quick details."
              >
                <span className="zc-biz-face">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <small className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#a7d7b8]">
                        Zentro Support Pass
                      </small>
                      <strong className="mt-1 block text-xl font-extrabold tracking-tight text-white">
                        Zentro Globe
                      </strong>
                    </div>
                    <span className="zc-biz-badge">&lt; 24h reply</span>
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-white/90">
                    <div className="flex items-center gap-2.5">
                      <Mail className="h-4 w-4 shrink-0 text-[#d2e823]" aria-hidden="true" />
                      <span className="truncate font-semibold">support@zentroloyalty.app</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Phone className="h-4 w-4 shrink-0 text-[#d2e823]" aria-hidden="true" />
                      <span className="font-semibold">+977 9862279973</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <MapPin className="h-4 w-4 shrink-0 text-[#d2e823]" aria-hidden="true" />
                      <span>Kathmandu, Nepal</span>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-[11px] text-white/65">
                      <span>Direct Hospitality Desk</span>
                      <span>Nepal &amp; India</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15">
                      <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-[#c8a86a] to-[#d2e823]" />
                    </div>
                  </div>
                </span>

                <span className="zc-biz-face zc-biz-back">
                  <span className="zh-qr" aria-hidden="true" />
                  <div>
                    <strong className="block text-base font-extrabold text-[#d2e823]">
                      Kathmandu, Nepal
                    </strong>
                    <small className="mt-1 block text-xs text-white/80">
                      support@zentroloyalty.app &bull; +977 9862279973
                    </small>
                  </div>
                </span>
              </button>
              <span className="zc-card-hint">
                <RotateCw className="h-3.5 w-3.5 text-[#d2e823]" aria-hidden="true" />
                Move cursor to tilt &bull; click card to flip
              </span>
            </div>
          </div>
        </section>

        {/* Tactile Contact Channels + Contact Form Section */}
        <section
          id="contact-form"
          className="zt-wrap zt-band"
          aria-labelledby="contact-form-heading"
        >
          <div className="zc-main-grid">
            {/* Left Column: Direct Channels (bold homepage colour blocks) */}
            <div className="zc-channel-stack">
              <Reveal>
                <h2 className="font-display text-3xl font-black tracking-[-0.04em] text-[#14261d] sm:text-4xl">
                  Direct channels
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5f6f66]">
                  Email, call, or write using the form — every inquiry lands directly with our
                  Kathmandu team.
                </p>
              </Reveal>

              <Reveal delay={60}>
                <a
                  href="mailto:support@zentroloyalty.app"
                  className="zc-channel-card zc-channel-card--email"
                >
                  <span className="zc-channel-icon" aria-hidden="true">
                    <Mail className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="zc-channel-label">Support Email</div>
                    <div className="zc-channel-value">support@zentroloyalty.app</div>
                    <div className="zc-channel-sub">Click to open your mail app</div>
                  </div>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 opacity-75" aria-hidden="true" />
                </a>
              </Reveal>

              <Reveal delay={120}>
                <a
                  href="tel:+9779862279973"
                  className="zc-channel-card zc-channel-card--phone"
                >
                  <span className="zc-channel-icon" aria-hidden="true">
                    <Phone className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="zc-channel-label">Phone</div>
                    <div className="zc-channel-value">+977 9862279973</div>
                    <div className="zc-channel-sub">Tap to call our team directly</div>
                  </div>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 opacity-75" aria-hidden="true" />
                </a>
              </Reveal>

              <Reveal delay={180}>
                <div className="zc-channel-card zc-channel-card--location">
                  <span className="zc-channel-icon" aria-hidden="true">
                    <MapPin className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="zc-channel-label">Location</div>
                    <div className="zc-channel-value">Kathmandu, Nepal</div>
                    <div className="zc-channel-sub">
                      Supporting cafés &amp; restaurants across Nepal and India
                    </div>
                  </div>
                </div>
              </Reveal>

              <Reveal delay={230}>
                <div className="zc-promise-card">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[#d2e823]" aria-hidden="true" />
                    <h3>How we help your venue launch</h3>
                  </div>
                  <ul className="zc-promise-list">
                    <li>
                      <span className="zc-promise-dot" aria-hidden="true" />
                      <span>Guided POS, KOT routing, and thermal printer setup</span>
                    </li>
                    <li>
                      <span className="zc-promise-dot" aria-hidden="true" />
                      <span>AI menu digitization, table QR codes, and loyalty programs</span>
                    </li>
                    <li>
                      <span className="zc-promise-dot" aria-hidden="true" />
                      <span>Multi-outlet brands, GST/VAT reporting, and custom partnerships</span>
                    </li>
                  </ul>
                </div>
              </Reveal>
            </div>

            {/* Right Column: Elevated Contact Form Card */}
            <Reveal delay={90}>
              <div className="zc-form-card">
                <div className="mb-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2
                      id="contact-form-heading"
                      className="font-display text-2xl font-black tracking-[-0.03em] text-[#14261d] sm:text-3xl"
                    >
                      Send us a message
                    </h2>
                    {!submittedMessage && (
                      <span className="rounded-full bg-[#eef4ed] px-3 py-1 font-mono text-[11px] font-bold text-[#254f1a]">
                        {completedRequired}/4 required ready
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm text-[#5f6f66]">
                    Tell us about your café or restaurant and we&apos;ll reply straight to your
                    inbox.
                  </p>
                  {!submittedMessage && (
                    <div className="zc-meter" aria-hidden="true">
                      <div
                        className="zc-meter-fill"
                        style={{ width: `${Math.max(8, (completedRequired / 4) * 100)}%` }}
                      />
                    </div>
                  )}
                </div>

                {submittedMessage ? (
                  <div role="status" aria-live="polite" className="zc-success">
                    {Array.from({ length: 20 }, (_, i) => (
                      <i
                        key={i}
                        aria-hidden="true"
                        className="zc-confetti"
                        style={{ "--i": i } as CSSProperties}
                      />
                    ))}
                    <div className="zc-success-stamp mx-auto">
                      <Check className="h-8 w-8 stroke-[3]" aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 font-display text-2xl font-black tracking-tight text-[#d2e823]">
                      Message delivered!
                    </h3>
                    <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-white/90">
                      {submittedMessage}
                    </p>
                    <p className="mt-2 text-xs text-[#bfe8d2]">
                      Sent to support@zentroloyalty.app with your direct reply-to address.
                    </p>
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setSubmittedMessage(null)}
                        className="zt-button zh-dark cursor-pointer"
                      >
                        Send another message
                      </button>
                      <Link to="/" className="zt-button zh-light">
                        Back to homepage
                      </Link>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="space-y-5">
                    {serverError && (
                      <div
                        role="alert"
                        className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800"
                      >
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                          aria-hidden="true"
                        />
                        <span>{serverError}</span>
                      </div>
                    )}

                    {/* Invisible honeypot field for spam bots */}
                    <div className="sr-only" aria-hidden="true">
                      <label htmlFor="contact-website">Website</label>
                      <input
                        id="contact-website"
                        name="website"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={values.website}
                        onChange={(e) => updateField("website", e.target.value)}
                      />
                    </div>

                    {/* Quick-Topic Interactive Pills */}
                    <div>
                      <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-[#5f6f66]">
                        Quick topics
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {QUICK_SUBJECTS.map((topic) => {
                          const active = values.subject === topic;
                          return (
                            <button
                              key={topic}
                              type="button"
                              aria-pressed={active}
                              onClick={() => updateField("subject", topic)}
                              className="zc-topic-chip"
                            >
                              {topic}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="contact-full-name"
                          className="mb-1.5 block text-sm font-bold text-[#14261d]"
                        >
                          Full Name <span className="text-[#dc2626]">*</span>
                        </label>
                        <input
                          id="contact-full-name"
                          name="full_name"
                          type="text"
                          autoComplete="name"
                          required
                          maxLength={120}
                          placeholder="e.g. Aarav Shrestha"
                          value={values.full_name}
                          onChange={(e) => updateField("full_name", e.target.value)}
                          aria-invalid={Boolean(errors.full_name)}
                          aria-describedby={
                            errors.full_name ? "contact-full-name-error" : undefined
                          }
                          className="zc-input"
                        />
                        {errors.full_name && (
                          <p
                            id="contact-full-name-error"
                            className="mt-1.5 text-xs font-semibold text-red-600"
                          >
                            {errors.full_name}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="contact-email"
                          className="mb-1.5 block text-sm font-bold text-[#14261d]"
                        >
                          Email Address <span className="text-[#dc2626]">*</span>
                        </label>
                        <input
                          id="contact-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          required
                          maxLength={254}
                          placeholder="you@yourcafe.com"
                          value={values.email}
                          onChange={(e) => updateField("email", e.target.value)}
                          aria-invalid={Boolean(errors.email)}
                          aria-describedby={errors.email ? "contact-email-error" : undefined}
                          className="zc-input"
                        />
                        {errors.email && (
                          <p
                            id="contact-email-error"
                            className="mt-1.5 text-xs font-semibold text-red-600"
                          >
                            {errors.email}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="contact-phone"
                          className="mb-1.5 block text-sm font-bold text-[#14261d]"
                        >
                          Phone Number{" "}
                          <span className="text-xs font-normal text-[#5f6f66]">(optional)</span>
                        </label>
                        <input
                          id="contact-phone"
                          name="phone"
                          type="tel"
                          autoComplete="tel"
                          maxLength={30}
                          placeholder="+977 98XXXXXXXX"
                          value={values.phone}
                          onChange={(e) => updateField("phone", e.target.value)}
                          aria-invalid={Boolean(errors.phone)}
                          aria-describedby={errors.phone ? "contact-phone-error" : undefined}
                          className="zc-input"
                        />
                        {errors.phone && (
                          <p
                            id="contact-phone-error"
                            className="mt-1.5 text-xs font-semibold text-red-600"
                          >
                            {errors.phone}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="contact-subject"
                          className="mb-1.5 block text-sm font-bold text-[#14261d]"
                        >
                          Subject <span className="text-[#dc2626]">*</span>
                        </label>
                        <input
                          ref={subjectInputRef}
                          id="contact-subject"
                          name="subject"
                          type="text"
                          required
                          maxLength={160}
                          placeholder="How can we help?"
                          value={values.subject}
                          onChange={(e) => updateField("subject", e.target.value)}
                          aria-invalid={Boolean(errors.subject)}
                          aria-describedby={errors.subject ? "contact-subject-error" : undefined}
                          className="zc-input"
                        />
                        {errors.subject && (
                          <p
                            id="contact-subject-error"
                            className="mt-1.5 text-xs font-semibold text-red-600"
                          >
                            {errors.subject}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label
                          htmlFor="contact-message"
                          className="block text-sm font-bold text-[#14261d]"
                        >
                          Message <span className="text-[#dc2626]">*</span>
                        </label>
                        <span className="font-mono text-[11px] text-[#5f6f66]">
                          {values.message.length}/4000
                        </span>
                      </div>
                      <textarea
                        id="contact-message"
                        name="message"
                        required
                        rows={5}
                        maxLength={4000}
                        placeholder="Tell us about your café or restaurant, number of outlets, or how we can help..."
                        value={values.message}
                        onChange={(e) => updateField("message", e.target.value)}
                        aria-invalid={Boolean(errors.message)}
                        aria-describedby={errors.message ? "contact-message-error" : undefined}
                        className="zc-input resize-y leading-relaxed"
                      />
                      {errors.message && (
                        <p
                          id="contact-message-error"
                          className="mt-1.5 text-xs font-semibold text-red-600"
                        >
                          {errors.message}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-center sm:justify-between">
                      <p className="flex items-center gap-2 text-xs text-[#5f6f66]">
                        <ShieldCheck
                          className="h-4 w-4 shrink-0 text-[#254f1a]"
                          aria-hidden="true"
                        />
                        <span>
                          Delivered securely to{" "}
                          <strong className="text-[#14261d]">support@zentroloyalty.app</strong>
                        </span>
                      </p>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="zt-button zt-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            Sending message…
                          </>
                        ) : (
                          <>
                            <Send className="h-4 w-4" aria-hidden="true" />
                            Send Message
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </Reveal>
          </div>
        </section>

        {/* Contact FAQ Band matching homepage .zp-faq colour-block & spring accordion */}
        <section className="zp-faq" aria-labelledby="contact-faq-title">
          <div className="zt-wrap zp-faq-inner">
            <Reveal>
              <h2 className="zt-heading" id="contact-faq-title">
                Quick answers before you write
              </h2>
            </Reveal>
            {CONTACT_FAQ.map(([question, answer]) => (
              <details key={question} name="zc-faq">
                <summary>
                  {question}
                  <Plus size={20} aria-hidden="true" />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Bottom CTA Strip matching homepage .zp-signup lime & forest energy */}
        <section className="zp-signup" aria-labelledby="contact-cta-title">
          <div>
            <h2 id="contact-cta-title">Want to try Zentro right now?</h2>
            <p>
              Launch your café or restaurant workspace free in minutes — or keep exploring how
              Zentro runs counter billing, QR ordering, and loyalty together.
            </p>
            <div className="zp-actions">
              <Link
                to="/auth/merchant/signup"
                search={{ redirect: undefined }}
                className="zp-btn zp-primary"
              >
                Launch your store free <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link to="/" className="zp-btn">
                <CheckCircle2 size={16} aria-hidden="true" />
                Explore Zentro
              </Link>
            </div>
          </div>
          <div className="zp-tent" aria-hidden="true">
            <strong>Zentro Desk</strong>
            <div className="zp-qr" />
            <span>Kathmandu, Nepal</span>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
