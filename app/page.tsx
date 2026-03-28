'use client';

import Link from "next/link";
import { useI18n } from "@/lib/I18nContext";
import type { TranslationKey } from "@/lib/translations";

const games: { nameKey: TranslationKey; nameZh: string; path: string; icon: string; descKey: TranslationKey; gradient: string }[] = [
  { nameKey: "chess", nameZh: "国际象棋", path: "/chess", icon: "♔", descKey: "chessDesc", gradient: "from-amber-600 to-amber-800" },
  { nameKey: "xiangqi", nameZh: "象棋", path: "/xiangqi", icon: "🀄", descKey: "xiangqiDesc", gradient: "from-red-700 to-red-900" },
  { nameKey: "shogi", nameZh: "将棋", path: "/shogi", icon: "☗", descKey: "shogiDesc", gradient: "from-yellow-700 to-yellow-900" },
  { nameKey: "gomoku", nameZh: "五子棋", path: "/gomoku", icon: "⚫", descKey: "gomokuDesc", gradient: "from-gray-700 to-gray-900" },
  { nameKey: "go", nameZh: "围棋", path: "/go", icon: "⚪", descKey: "goDesc", gradient: "from-emerald-700 to-emerald-900" },
  { nameKey: "chineseCheckers", nameZh: "跳棋", path: "/chinese-checkers", icon: "🔴", descKey: "chineseCheckersDesc", gradient: "from-rose-600 to-rose-800" },
  { nameKey: "morris", nameZh: "直棋", path: "/morris", icon: "⭕", descKey: "morrisDesc", gradient: "from-orange-700 to-orange-900" },
  { nameKey: "jungle", nameZh: "斗兽棋", path: "/jungle", icon: "🦁", descKey: "jungleDesc", gradient: "from-green-700 to-green-900" },
  { nameKey: "junqi", nameZh: "军棋", path: "/junqi", icon: "🎖️", descKey: "junqiDesc", gradient: "from-blue-700 to-blue-900" },
  { nameKey: "fanorona", nameZh: "迂棋", path: "/fanorona", icon: "◆", descKey: "fanoronaDesc", gradient: "from-purple-700 to-purple-900" },
];

export default function Home() {
  const { locale, t } = useI18n();

  return (
    <div className="min-h-[calc(100vh-56px)] flex flex-col items-center justify-center p-6">
      <div className="text-center mb-10">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-3">
          {t('homeTitle')}
        </h1>
        <p className="text-th-text3 text-lg max-w-md mx-auto">
          {t('homeSubtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-4xl w-full">
        {games.map((game) => (
          <Link
            key={game.path}
            href={game.path}
            className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${game.gradient} p-6 transition-all hover:scale-[1.02] hover:shadow-2xl active:scale-[0.98]`}
          >
            <div className="absolute inset-0 bg-black/10 group-hover:bg-black/0 transition-colors" />
            <div className="relative">
              <div className="text-4xl mb-3">{game.icon}</div>
              <h2 className="text-2xl font-bold text-white mb-1">
                {locale === 'zh' ? game.nameZh : t(game.nameKey)}
                <span className="ml-2 text-white/60 text-base font-normal">
                  {locale === 'zh' ? t(game.nameKey) : game.nameZh}
                </span>
              </h2>
              <p className="text-white/70 text-sm leading-relaxed">{t(game.descKey)}</p>
              <div className="mt-4 inline-flex items-center gap-1 text-white/90 text-sm font-medium group-hover:gap-2 transition-all">
                {t('playNow')} <span className="text-lg">→</span>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-12 text-center text-th-text3 text-sm">
        <p>{t('localMultiplayer')}</p>
        <p className="mt-1">{t('supportsUndo')}</p>
      </div>
    </div>
  );
}
