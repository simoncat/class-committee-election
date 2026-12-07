import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 pb-16 pt-8 sm:px-8">
      <header className="flex items-center justify-between gap-4 fade-up">
        <p className="text-sm tracking-[0.18em] text-[var(--jade)]">CLASS COMMITTEE</p>
        <nav className="flex gap-2 text-sm">
          <Link href="/vote" className="btn btn-ghost px-4 py-2">
            我要投票
          </Link>
          <Link href="/admin" className="btn btn-ghost px-4 py-2">
            管理
          </Link>
        </nav>
      </header>

      <section className="relative mt-10 flex flex-1 flex-col justify-center gap-10 lg:mt-6 lg:grid lg:grid-cols-[1.15fr_0.85fr] lg:items-end lg:gap-12">
        <div className="fade-up">
          <p className="mb-4 text-sm uppercase tracking-[0.28em] text-[var(--gold)]">
            班會幹事選舉
          </p>
          <h1 className="brand-serif text-[clamp(2.6rem,8vw,5.4rem)] font-black leading-[0.95] text-[var(--ink)]">
            班會選舉
            <span className="mt-2 block text-[var(--jade-deep)]">投票系統</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--ink-soft)] sm:text-lg">
            依職位順序進行多議席多票制選舉。偏好志願自動提名，當選者退出後續職位，流程清楚、手機也能投。
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/vote" className="btn btn-primary pulse-soft">
              進入投票
            </Link>
            <Link href="/admin" className="btn btn-gold">
              管理員設置
            </Link>
          </div>
        </div>

        <div className="fade-up-delay relative overflow-hidden rounded-[2rem] panel p-6 sm:p-8">
          <svg
            className="ink-line absolute -right-6 -top-8 h-40 w-40 text-[var(--jade)] opacity-40"
            viewBox="0 0 120 120"
            fill="none"
            aria-hidden
          >
            <path
              d="M20 80 C40 20, 80 20, 100 55 C70 45, 55 75, 45 100"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
          <p className="brand-serif text-2xl text-[var(--jade-deep)]">選舉順序</p>
          <ol className="mt-5 space-y-3 text-[var(--ink-soft)]">
            {[
              ["主席", "2 席"],
              ["副主席", "4 席"],
              ["秘書", "2 席"],
              ["財務", "2 席"],
              ["康樂", "2 席"],
              ["公關", "2 席"],
            ].map(([label, seats], i) => (
              <li
                key={label}
                className="flex items-center justify-between border-b border-[rgba(31,111,91,0.12)] pb-2"
                style={{ animationDelay: `${150 + i * 70}ms` }}
              >
                <span className="font-medium">
                  <span className="mr-3 inline-block w-6 text-sm text-[var(--gold)]">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {label}
                </span>
                <span className="text-sm">{seats}</span>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm leading-relaxed text-[var(--ink-soft)]">
            每個職位定案後，才會開放下一個職位。已當選同學自動不列入後續提名。
          </p>
        </div>
      </section>
    </main>
  );
}
