import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Clock, ArrowRight, Sparkles, Tag } from 'lucide-react';
import { SEOHead } from '../components/common/SEOHead';
import { Breadcrumb } from '../components/common/Breadcrumb';
import { useLanguage } from '../context/LanguageContext';
import { localizePath } from '../i18n/localeRouting';
import guidesData from '../data/guides.json';

interface GuideSection {
  heading: string;
  paragraphs: string[];
}

export interface EditorialGuide {
  slug: string;
  category: string;
  title: string;
  titleAr: string;
  excerpt: string;
  excerptAr: string;
  readingTime: string;
  publishedAt: string;
  author: string;
  relatedSlugs: string[];
  keyTakeaways: string[];
  sections: GuideSection[];
}

const guides = guidesData as EditorialGuide[];

export const GuidesPage: React.FC = () => {
  const { lang } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const categories = ['all', ...Array.from(new Set(guides.map((g) => g.category)))];
  const filteredGuides =
    selectedCategory === 'all' ? guides : guides.filter((g) => g.category === selectedCategory);

  const seoTitle =
    lang === 'ar'
      ? 'أدلة واستراتيجيات الألعاب | KYRAXO — مقالات ومراجعات ألعاب المتصفح'
      : 'Browser Gaming Guides, Strategy & Tips | KYRAXO Editorial';
  const seoDescription =
    lang === 'ar'
      ? 'اكتشف أدلة شاملة واستراتيجيات الفوز ونصائح الأمان لألعاب السيارات والألغاز والأكشن وألعاب الأطفال في المتصفح.'
      : 'Read original strategy guides, browser performance tips, parent safety resources, and gameplay walkthroughs written by the KYRAXO Editorial Team.';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8">
      <SEOHead
        title={seoTitle}
        description={seoDescription}
        canonicalUrl={`${window.location.origin}${localizePath('/guides', lang)}`}
        keywords="browser gaming guides, html5 game tips, racing game drifting guide, puzzle strategy, safe kids games"
      />

      <Breadcrumb
        items={[
          { label: lang === 'ar' ? 'الأدلة والمقالات' : 'Gaming Guides' },
        ]}
      />

      <header className="bg-dark-900 border border-dark-750 rounded-3xl p-6 sm:p-10 space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-cyan/10 border border-brand-cyan/30 text-brand-cyan text-xs font-bold uppercase tracking-wider">
          <BookOpen className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? 'مركز المعرفة والمراجعات' : 'KYRAXO Editorial Hub'}</span>
        </div>

        <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight">
          {lang === 'ar'
            ? 'أدلة واستراتيجيات ألعاب المتصفح المجانية'
            : 'Original Browser Gaming Guides, Tactics & Safety Resources'}
        </h1>

        <p className="text-slate-300 text-sm sm:text-base max-w-3xl leading-relaxed">
          {lang === 'ar'
            ? 'مقالات تعليمية وأدلة استراتيجية مكتوبة بعناية لمساعدتك على احتراف ألعاب السباقات والألغاز والاستراتيجية، بالإضافة إلى نصائح الأمان للآباء وتحسين أداء المتصفح.'
            : 'In-depth strategy breakdowns, technology explainers, and family safety guides written by the KYRAXO Editorial Team to help players master instant HTML5 and WebGL browser games.'}
        </p>

        <div className="flex flex-wrap gap-2 pt-2">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize transition-all border ${
                  active
                    ? 'bg-brand-violet text-white border-brand-violet shadow-glow-purple'
                    : 'bg-dark-850 text-slate-300 border-dark-700 hover:border-brand-cyan/40 hover:text-white'
                }`}
              >
                {cat === 'all' ? (lang === 'ar' ? 'الكل' : 'All Guides') : cat}
              </button>
            );
          })}
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredGuides.map((guide) => (
          <article
            key={guide.slug}
            className="bg-dark-900 border border-dark-750 hover:border-brand-cyan/40 rounded-2xl p-6 flex flex-col justify-between gap-4 transition-all"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-purple/15 text-brand-cyan font-bold uppercase tracking-wider">
                  <Tag className="w-3 h-3" />
                  {guide.category}
                </span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  {guide.readingTime}
                </span>
              </div>

              <Link to={localizePath(`/guides/${guide.slug}`, lang)} className="block group">
                <h2 className="text-lg sm:text-xl font-extrabold text-white group-hover:text-brand-cyan transition-colors leading-snug">
                  {lang === 'ar' ? guide.titleAr : guide.title}
                </h2>
              </Link>

              <p className="text-sm text-slate-300 leading-relaxed">
                {lang === 'ar' ? guide.excerptAr : guide.excerpt}
              </p>

              {guide.keyTakeaways[0] && (
                <div className="bg-dark-850/80 border border-dark-800 rounded-xl p-3 text-xs text-slate-400 flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-brand-cyan shrink-0 mt-0.5" />
                  <span>{guide.keyTakeaways[0]}</span>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-dark-800 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                {guide.author} • {guide.publishedAt}
              </span>
              <Link
                to={localizePath(`/guides/${guide.slug}`, lang)}
                className="inline-flex items-center gap-1.5 font-bold text-brand-cyan hover:text-white transition-colors"
              >
                <span>{lang === 'ar' ? 'اقرأ الدليل' : 'Read Guide'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
};
