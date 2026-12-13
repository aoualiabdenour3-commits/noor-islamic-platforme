import {
  ArrowLeft,
  BookOpen,
  Headphones,
  HeartHandshake,
  MoonStar,
  Sparkles,
  Sprout,
} from "lucide-react";
import { Link } from "react-router-dom";
import LandingPreview from "../components/LandingPreview";
import LanguageToggle from "../components/LanguageToggle";
import TopoBackground from "../components/TopoBackground";
import { useLanguage } from "../i18n/LanguageContext";
import { getFaq } from "../i18n";

const landingPointerEnabled =
  typeof window !== "undefined" &&
  typeof navigator !== "undefined" &&
  !window.matchMedia("(pointer: coarse)").matches;

function renderFaqAnswer(answer: string) {
  return answer.split(/(Quran\.com|AlAdhan)/g).map((part, index) =>
    part === "Quran.com" || part === "AlAdhan" ? (
      <bdi lang="en" key={`${part}-${index}`}>
        {part}
      </bdi>
    ) : (
      part
    ),
  );
}

export default function LandingPage() {
  const { language, t } = useLanguage();
  const faq = getFaq(language);
  const features = [
    {
      icon: BookOpen,
      title: t("featureQuranTitle"),
      text: t("featureQuranText"),
      tone: "green",
      href: "/quran",
    },
    {
      icon: Headphones,
      title: t("featureAudioTitle"),
      text: t("featureAudioText"),
      tone: "gold",
      href: "/recitations",
    },
    {
      icon: Sparkles,
      title: t("featureLearnTitle"),
      text: t("featureLearnText"),
      tone: "rose",
      href: "/learn",
    },
    {
      icon: MoonStar,
      title: t("featurePrayerTitle"),
      text: t("featurePrayerText"),
      tone: "sand",
      href: "/prayer",
    },
  ];
  const faqStructuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
  const content = (
    <div className="landing-page" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
      <a className="landing-skip-link" href="#landing-main">
        {t("landingSkip")}
      </a>
      <header className="landing-nav">
        <a className="landing-brand" href="#top" aria-label={t("landingBrandLabel")}>
          <img
            src="/noor-logo.png"
            alt=""
            width="44"
            height="44"
            {...({ fetchpriority: "high" } as Record<string, string>)}
          />
          <span>نور</span>
        </a>
        <nav aria-label={t("landingNavLabel")}>
          <a href="#about">{t("landingAboutNav")}</a>
          <a href="#features">{t("landingFeaturesNav")}</a>
          <a href="#preview">{t("landingPreviewNav")}</a>
          <a href="#faq">{t("landingFaqNav")}</a>
          <Link to="/assistant">{t("assistantNav")}</Link>
          <Link to="/support">{t("supportNav")}</Link>
        </nav>
        <LanguageToggle />
        <Link className="landing-nav-cta" to="/dashboard">
          {t("landingOpenApp")} <ArrowLeft size={15} />
        </Link>
      </header>

      <main id="landing-main" className="landing-main">
        <section className="landing-hero" id="top">
          <div className="landing-hero-copy">
            <span className="landing-eyebrow">
              <span /> {t("landingHeroEyebrow")}
            </span>
            <h1>{t("landingHeroTitle")}</h1>
            <p>{t("landingHeroDescription")}</p>
            <div className="landing-actions">
              <Link className="landing-button landing-button-primary" to="/dashboard">
                {t("landingGetStarted")} <ArrowLeft size={17} />
              </Link>
              <a className="landing-button landing-button-secondary" href="#features">
                {t("landingDiscoverFeatures")}
              </a>
            </div>
            <p className="landing-reassurance">{t("landingNoAccount")}</p>
          </div>
          <div className="landing-hero-art" aria-hidden="true">
            <div className="landing-art-glow" />
            <div className="landing-art-orbit landing-art-orbit-one" />
            <div className="landing-art-orbit landing-art-orbit-two" />
            <div className="landing-art-moon">☾</div>
            <div className="landing-art-dome">
              <span />
            </div>
            <div className="landing-art-minaret landing-art-minaret-one" />
            <div className="landing-art-minaret landing-art-minaret-two" />
            <span className="landing-art-star star-one">✦</span>
            <span className="landing-art-star star-two">✧</span>
            <span className="landing-art-star star-three">✧</span>
            <div className="landing-art-hill" />
            <div className="landing-art-label">
              <Sprout size={17} /> {t("landingArtLabel")}
            </div>
          </div>
          <a href="#about" className="landing-scroll">
            <span>{t("landingScroll")}</span>
          </a>
        </section>

        <section className="landing-about landing-section" id="about">
          <div className="landing-section-intro">
            <span className="landing-eyebrow">{t("landingAboutEyebrow")}</span>
            <h2>{t("landingAboutTitle")}</h2>
          </div>
          <div className="landing-about-copy">
            <p>{t("landingAboutParagraph1")}</p>
            <p>{t("landingAboutParagraph2")}</p>
            <Link className="landing-text-link" to="/dashboard">
              {t("landingAboutLink")} <ArrowLeft size={16} />
            </Link>
          </div>
        </section>

        <section className="landing-features landing-section" id="features">
          <div className="landing-section-heading">
            <div>
              <span className="landing-eyebrow">{t("landingFeaturesEyebrow")}</span>
              <h2>{t("landingFeaturesTitle")}</h2>
            </div>
            <p>{t("landingFeaturesDescription")}</p>
          </div>
          <div className="landing-feature-grid">
            {features.map(({ icon: Icon, title, text, tone, href }) => (
              <Link className="landing-feature-card" to={href} key={title}>
                <span className={`landing-feature-icon ${tone}`}>
                  <Icon size={21} strokeWidth={1.8} />
                </span>
                <h3>{title}</h3>
                <p>{renderFaqAnswer(text)}</p>
                <span className="landing-feature-arrow">
                  <ArrowLeft size={16} />
                </span>
              </Link>
            ))}
          </div>
          <p className="landing-feature-note">{renderFaqAnswer(t("landingFeatureNote"))}</p>
        </section>

        <section className="landing-preview landing-section" id="preview">
          <div className="landing-preview-copy">
            <span className="landing-eyebrow">{t("landingPreviewEyebrow")}</span>
            <h2>{t("landingPreviewTitle")}</h2>
            <p>{t("landingPreviewDescription")}</p>
            <Link className="landing-button landing-button-light" to="/dashboard">
              {t("landingPreviewCta")} <ArrowLeft size={16} />
            </Link>
          </div>
          <LandingPreview />
        </section>

        <section className="landing-steps landing-section" id="how-it-works">
          <div className="landing-section-heading">
            <div>
              <span className="landing-eyebrow">{t("landingStepsEyebrow")}</span>
              <h2>{t("landingStepsTitle")}</h2>
            </div>
          </div>
          <ol className="landing-step-list">
            <li>
              <span>٠١</span>
              <div>
                <h3>{t("landingStep1Title")}</h3>
                <p>{t("landingStep1Text")}</p>
              </div>
            </li>
            <li>
              <span>٠٢</span>
              <div>
                <h3>{t("landingStep2Title")}</h3>
                <p>{t("landingStep2Text")}</p>
              </div>
            </li>
            <li>
              <span>٠٣</span>
              <div>
                <h3>{t("landingStep3Title")}</h3>
                <p>{t("landingStep3Text")}</p>
              </div>
            </li>
            <li>
              <span>٠٤</span>
              <div>
                <h3>{t("landingStep4Title")}</h3>
                <p>{t("landingStep4Text")}</p>
              </div>
            </li>
          </ol>
        </section>

        <section className="landing-faq landing-section" id="faq">
          <div className="landing-faq-heading">
            <span className="landing-eyebrow">{t("landingFaqEyebrow")}</span>
            <h2>{t("landingFaqTitle")}</h2>
          </div>
          <div className="landing-faq-list">
            {faq.map(({ question, answer }, index) => (
              <details key={question}>
                <summary>
                  {question}
                  <span aria-hidden="true">+</span>
                </summary>
                <p>
                  {renderFaqAnswer(answer)}
                  {index === faq.length - 1 && (
                    <>
                      {" "}
                      <Link to="/privacy">{t("landingPrivacy")}</Link>
                    </>
                  )}
                </p>
              </details>
            ))}
          </div>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(faqStructuredData).replace(/</g, "\\u003c"),
            }}
          />
        </section>

        <section className="landing-final-cta">
          <span className="landing-eyebrow">{t("landingFinalEyebrow")}</span>
          <h2>{t("landingFinalTitle")}</h2>
          <p>{t("landingFinalDescription")}</p>
          <div className="landing-actions">
            <Link className="landing-button landing-button-primary" to="/dashboard">
              {t("landingGetStarted")} <ArrowLeft size={17} />
            </Link>
            <a className="landing-button landing-button-secondary" href="#features">
              {t("landingDiscoverFeatures")}
            </a>
          </div>
          <small>{t("landingFinalNoAccount")}</small>
        </section>
        <section className="landing-support" aria-labelledby="landing-support-title">
          <span className="landing-eyebrow">{t("supportEyebrow")}</span>
          <h2 id="landing-support-title">{t("supportTitle")}</h2>
          <p>{t("supportDescription")}</p>
          <p className="landing-support-methods">{t("supportPaymentMethods")}</p>
          <a
            className="landing-button landing-button-primary"
            href="https://www.da3amni.com/toji16dz/tip"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("supportAction")} <ArrowLeft size={17} />
          </a>
          <Link className="landing-support-more" to="/support">
            <HeartHandshake size={17} /> {t("supportLearnMore")}
          </Link>
        </section>
      </main>
      <footer className="landing-footer">
        <a className="landing-brand" href="#top" aria-label={t("landingBrandLabel")}>
          <img src="/noor-logo.png" alt="" width="38" height="38" />
          <span>نور</span>
        </a>
        <p>{t("landingFooterDescription")}</p>
        <nav aria-label={t("landingFooterNav")}>
          <a href="#about">{t("landingAboutNav")}</a>
          <a href="#features">{t("landingFeaturesNav")}</a>
          <a href="#preview">{t("landingPreviewNav")}</a>
          <a href="#faq">{t("landingFaqNav")}</a>
          <Link to="/assistant">{t("assistantNav")}</Link>
          <Link to="/support">{t("supportNav")}</Link>
          <Link to="/privacy">{t("landingPrivacy")}</Link>
          <Link to="/dashboard">{t("landingOpenApp")}</Link>
        </nav>
        <small>© {new Intl.NumberFormat(language).format(new Date().getFullYear())} نور</small>
      </footer>
    </div>
  );
  return (
    <TopoBackground
      className="landing-topo-surface"
      speed={0.45}
      labels={false}
      interactive={landingPointerEnabled}
    >
      {content}
    </TopoBackground>
  );
}
