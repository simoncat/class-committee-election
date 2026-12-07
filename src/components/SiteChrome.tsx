import Link from "next/link";

export function SiteChrome({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-4 pb-20 pt-6 sm:px-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-3 fade-up">
        <div>
          <Link
            href="/"
            className="brand-serif text-xl text-[var(--jade-deep)] sm:text-2xl"
          >
            班會選舉投票系統
          </Link>
          <p className="mt-1 text-sm text-[var(--ink-soft)]">{title}</p>
        </div>
        <nav className="flex gap-2 text-sm">
          <Link href="/" className="btn btn-ghost px-3 py-1.5">
            首頁
          </Link>
          <Link href="/vote" className="btn btn-ghost px-3 py-1.5">
            投票
          </Link>
          <Link href="/admin" className="btn btn-ghost px-3 py-1.5">
            管理
          </Link>
        </nav>
      </header>
      {children}
    </main>
  );
}
