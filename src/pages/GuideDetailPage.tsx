import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, Clock, Calendar, User, CheckCircle2, ArrowLeft, Gamepad2 } from 'lucide-react';
import { SEOHead } from '../components/common/SEOHead';
import { Breadcrumb } from '../components/common/Breadcrumb';
import { GameGrid } from '../components/game/GameGrid';
import { useLanguage } from '../context/LanguageContext';
import { localizePath } from '../i18n/localeRouting';
import { gameService } from '../services/gameService';
import guidesData from '../data/guides.json';
import type { EditorialGuide } from './GuidesPage';
import type { Game } from '../types/game';

const guides = guidesData as EditorialGuide[];

export const GuideDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { lang } = useLanguage();
  const [, setCatalogVersion] = useState(0);

  useEffect(() => {
    window.scrollTo(0, 0);
    return gameService.subscribe(() => setCatalogVersion((v) => v + 1));
  }, [slug]);

  const guide = guides.find((g) => g.slug === slug);

  if (!guide) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <SEOHead
          title="Guide Not Found — KYRAXO"
          description="The requested gaming guide could not be found."
          robots="noindex, follow"
        />
        <h1 className="text-2xl font-black text-white">
          {lang === 'ar' ? 'الدليل غير موجود' : 'Guide Not Found'}
        </h1>
        <Link
          to={localizePath('/guides', lang)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-violet text-white font-bold text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'ar' ? 'العودة إلى الأدلة' : 'Back to All Guides'}</span>
        </Link>
      </div>
    );
  }

  const relatedGames = guide.relatedSlugs
    .map((gameSlug) => gameService.getGameBySlug(gameSlug))
    .filter((g): g is Game => Boolean(g));

  const otherGuides = guides.filter((g) => g.slug !== guide.slug).slice(0, 3);
  const displayTitle = lang === 'ar' ? guide.titleAr : guide.title;
  const displayExcerpt = lang === 'ar' ? guide.excerptAr : guide.excerpt;

  const articleSchema = {
    '@type': 'Article',
    headline: guide.title,
    description: guide.excerpt,
    datePublished: guide.publishedAt,
    dateModified: guide.publishedAt,
    author: {
      '@type': 'Organization',
      name: guide.author,
    },
    publisher: {
      '@type': 'Organization',
      name: 'KYRAXO',
      url: 'https://kyraxo.com',
    },
    mainEntityOfPage: `${window.location.origin}${localizePath(`/guides/${guide.slug}`, lang)}`,
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8">
      <SEOHead
        title={`${displayTitle} | KYRAXO`}
        description={displayExcerpt}
        canonicalUrl={`${window.location.origin}${localizePath(`/guides/${guide.slug}`, lang)}`}
        schemaData={articleSchema}
      />

      <Breadcrumb
        items={[
          { label: lang === 'ar' ? 'الأدلة والمقالات' : 'Gaming Guides', path: localizePath('/guides', lang) },
          { label: displayTitle },
        ]}
      />

      <article className="bg-dark-900 border border-dark-750 rounded-3xl p-6 sm:p-10 space-y-8">
        <header className="space-y-4 border-b border-dark-800 pb-6">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-cyan/10 border border-brand-cyan/30 text-brand-cyan font-bold uppercase tracking-wider">
              <BookOpen className="w-3.5 h-3.5" />
              {guide.category}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-slate-500" />
              {guide.author}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              {guide.publishedAt}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              {guide.readingTime}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight">
            {displayTitle}
          </h1>

          <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
            {displayExcerpt}
          </p>
        </header>

        {/* Key Takeaways Box */}
        <section className="bg-dark-850 border border-brand-violet/30 rounded-2xl p-5 sm:p-6 space-y-3">
          <h2 className="text-sm font-black uppercase tracking-wider text-brand-cyan">
            {lang === 'ar' ? 'أبرز النقاط العملية' : 'Key Takeaways'}
          </h2>
          <ul className="space-y-2.5">
            {guide.keyTakeaways.map((point, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-200 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Full Article Sections */}
        <div className="space-y-8">
          {guide.sections.map((section, idx) => (
            <section key={idx} className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, pIdx) => (
                <p key={pIdx} className="text-slate-300 text-sm sm:text-base leading-relaxed">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>

        <footer className="pt-6 border-t border-dark-800 flex flex-wrap items-center justify-between gap-4">
          <Link
            to={localizePath('/guides', lang)}
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-300 hover:text-brand-cyan transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'ar' ? 'كل الأدلة والمقالات' : 'Browse All Guides'}</span>
          </Link>
          <Link
            to={localizePath(`/category/${guide.category}`, lang)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-violet/20 border border-brand-violet/40 text-brand-cyan text-sm font-bold hover:bg-brand-violet/30 transition-colors capitalize"
          >
            <Gamepad2 className="w-4 h-4" />
            <span>{lang === 'ar' ? `العب ألعاب ${guide.category}` : `Play ${guide.category} Games`}</span>
          </Link>
        </footer>
      </article>

      {/* Playable Related Games */}
      {relatedGames.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-black text-white">
            {lang === 'ar' ? 'ألعاب مقترحة لتطبيق النصائح' : 'Recommended Games Mentioned in This Guide'}
          </h2>
          <GameGrid games={relatedGames} showInFeedAds={false} />
        </section>
      )}

      {/* More Guides */}
      <section className="space-y-4">
        <h2 className="text-lg font-extrabold text-white">
          {lang === 'ar' ? 'مقالات وأدلة أخرى' : 'More Editorial Guides'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {otherGuides.map((other) => (
            <Link
              key={other.slug}
              to={localizePath(`/guides/${other.slug}`, lang)}
              className="bg-dark-900 border border-dark-750 hover:border-brand-cyan/40 rounded-2xl p-4 space-y-2 transition-all"
            >
              <span className="text-[11px] font-bold uppercase text-brand-cyan">{other.category}</span>
              <h3 className="text-sm font-bold text-white leading-snug">
                {lang === 'ar' ? other.titleAr : other.title}
              </h3>
              <p className="text-xs text-slate-400">{other.readingTime}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
