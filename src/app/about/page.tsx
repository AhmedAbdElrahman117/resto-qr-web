"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  ABOUT_CONTACTS_META,
  ABOUT_FEATURE_ICONS,
  LANGUAGES,
  SUPPORTED_LANGUAGES
} from "@/i18n";
import { useI18n } from "@/providers/I18nProvider";
import { getSafeHref } from "@/lib/url-safety";

export default function AboutPage() {
  const { page, setLanguage } = useI18n();

  useEffect(() => {
    document.title = page.about.pageTitle;
  }, [page.about.pageTitle]);

  const devices = page.about.languagesSection?.devices || ["Phone", "Tablet", "Computer"];

  return (
    <main className="about-page" id="about-page">
      <div className="about-main">
        <section className="about-hero" aria-labelledby="about-title">
          <div className="about-hero-copy">
            <div className="about-eyebrow" id="about-eyebrow">
              <span className="material-symbols-outlined" aria-hidden="true">qr_code_2</span>
              <span id="about-eyebrow-label">{page.about.eyebrow || "Smart Digital Dining"}</span>
            </div>
            <h1 className="about-title" id="about-title">
              {page.about.title}
            </h1>
            <p className="about-description" id="about-description">
              {page.about.description}
            </p>
            <Link className="primary-action about-action" id="about-action" href="/restaurants">
              <span id="about-action-label">{page.about.actionLabel}</span>
              <img src="/assets/figma/icon-1.svg" width={16} height={16} alt="" />
            </Link>
          </div>
          <div className="about-media">
            <div className="about-media-inner">
              <img
                id="about-image"
                src="/assets/figma/hero.webp"
                alt="RestoQR digital menu experience"
              />
            </div>
          </div>
        </section>

        <section className="about-features" aria-labelledby="about-features-title">
          <header className="about-section-heading">
            <h2 id="about-features-title">{page.about.featureSectionTitle}</h2>
            <p id="about-features-description">{page.about.featureSectionDescription}</p>
          </header>
          <div className="about-feature-grid" id="about-feature-list">
            {ABOUT_FEATURE_ICONS.map(({ id, icon }) => {
              const feat = page.about.features[id];
              if (!feat) return null;
              return (
                <article key={id} className="about-feature-card" data-feature-id={id}>
                  <span className="about-feature-icon" aria-hidden="true">
                    <span className="material-symbols-outlined">{icon}</span>
                  </span>
                  <h3>{feat.title}</h3>
                  <p>{feat.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="about-languages" id="about-languages" aria-labelledby="about-languages-title">
          <div className="about-languages-card">
            <div className="about-languages-header">
              <div className="about-languages-copy">
                <h2 className="about-languages-title" id="about-languages-title">
                  {page.about.languagesSection?.title || "Made for Every Diner, Anywhere"}
                </h2>
                <p className="about-languages-description" id="about-languages-description">
                  {page.about.languagesSection?.description ||
                    "Enjoy the same smooth experience on your phone, tablet, or computer—in seven languages."}
                </p>
              </div>
              <div className="about-device-pills" id="about-device-pills">
                {devices.map((device) => (
                  <span key={device} className="about-device-pill">
                    {device}
                  </span>
                ))}
              </div>
            </div>
            <div className="about-language-pills" id="about-language-pills" aria-label="Supported languages">
              {SUPPORTED_LANGUAGES.map((code) => {
                const langMeta = LANGUAGES[code];
                return (
                  <button
                    key={code}
                    type="button"
                    className="about-language-pill"
                    onClick={() => void setLanguage(code, { persist: true })}
                  >
                    {`${langMeta.shortLabel} • ${langMeta.nativeName}`}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="about-contact" aria-labelledby="about-contact-title">
          <header className="about-section-heading">
            <h2 id="about-contact-title">{page.about.contactSectionTitle}</h2>
            <p id="about-contact-description">{page.about.contactSectionDescription}</p>
          </header>
          <div className="about-contact-grid" id="about-contact-list">
            {ABOUT_CONTACTS_META.map((contact) => {
              const tr = page.about.contacts[contact.id];
              const safeHref = getSafeHref(contact.href);
              return (
                <a
                  key={contact.id}
                  className="contact-card"
                  data-contact-id={contact.id}
                  href={safeHref}
                  target={contact.external ? "_blank" : undefined}
                  rel={contact.external ? "noopener noreferrer" : undefined}
                >
                  <span className="contact-icon" aria-hidden="true">
                    <span className="material-symbols-outlined">{contact.icon}</span>
                  </span>
                  <div className="contact-card-copy">
                    <h3>{tr?.title || contact.id}</h3>
                    <p className="contact-value">{contact.value}</p>
                  </div>
                  <span className="contact-action">
                    <span className="contact-action-label">{tr?.actionLabel || "Open"}</span>
                    <span className="material-symbols-outlined" aria-hidden="true">arrow_outward</span>
                  </span>
                </a>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
