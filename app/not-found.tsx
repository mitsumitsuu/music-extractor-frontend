import Link from "next/link";

// 自前の 404 ページ。Next.js 標準の 404 はノンスの付かないインライン <style> を含み、厳格な CSP で崩れるため置き換える。
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-100 px-4 text-center text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <h1 className="text-xl font-bold">ページが見つかりません</h1>
      <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-indigo-600 px-5 text-sm font-bold text-white hover:bg-indigo-700">
        トップへ戻る
      </Link>
    </main>
  );
}
