"use client";

import { useMemo, useState } from "react";
import { buildYouTubePlaylistUrls, extractVideoIds } from "@/lib/parse";
import type { Song } from "@/lib/types";
import { Card, btn, cx, inputCls, useToast } from "./ui";

export function PlaylistTool({ lastSongs }: { lastSongs: Song[] }) {
  const toast = useToast();
  const [text, setText] = useState("");
  const ids = useMemo(() => extractVideoIds(text), [text]);
  const urls = useMemo(() => buildYouTubePlaylistUrls(ids), [ids]);

  const onFile = async (file: File) => {
    // 巨大なファイルでブラウザが固まらないよう、読み込む前にサイズを確認する
    if (file.size > 4_000_000) {
      toast("ファイルは4MBまでです", "err");
      return;
    }
    try {
      if (/\.(xlsx|xls|ods)$/i.test(file.name)) {
        const XLSX = await import("xlsx");
        const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
        setText((t) => t + "\n" + wb.SheetNames.map((n) => XLSX.utils.sheet_to_csv(wb.Sheets[n])).join("\n"));
      } else {
        const body = await file.text();
        setText((t) => t + "\n" + body);
      }
    } catch {
      toast("ファイルを読み込めませんでした", "err");
    }
  };

  return (
    <Card>
      <h2 className="text-lg font-bold">YouTubeプレイリスト作成</h2>

      <div className="mt-4 flex flex-wrap gap-2">
        <label className={cx(btn.base, btn.soft, "cursor-pointer focus-within:outline focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-[var(--focus)]")}>
          Excel / CSV を読み込む
          <input type="file" accept=".csv,.tsv,.txt,.xlsx,.xls,.ods" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); e.target.value = ""; }} />
        </label>
        {lastSongs.some((s) => s.url) && (
          <button onClick={() => setText(lastSongs.map((s) => s.url).filter(Boolean).join("\n"))} className={cx(btn.base, btn.soft)}>
            直前の抽出結果を使う
          </button>
        )}
      </div>

      <label htmlFor="playlist-text" className="mt-5 block text-sm font-bold">動画のURL</label>
      <textarea id="playlist-text" rows={8} className={`${inputCls} mt-1.5 font-mono text-sm`} placeholder="https://www.youtube.com/watch?v=..." value={text} onChange={(e) => setText(e.target.value)} />
      <p className="mt-2 min-h-6 text-sm" role="status">{text.trim() && `動画 ${ids.length}件`}</p>

      {urls.length > 0 && (
        <ul className="mt-1 divide-y divide-slate-200 dark:divide-slate-700">
          {urls.map((u, i) => (
            <li key={u} className="flex flex-wrap items-center gap-2 py-3">
              <span className="text-sm font-bold">プレイリスト {i + 1}（{Math.min(50, ids.length - i * 50)}曲）</span>
              <span className="ml-auto flex gap-2">
                <a href={u} target="_blank" rel="noopener noreferrer" className={cx(btn.base, btn.filled)}>YouTubeで開く</a>
                <button onClick={() => navigator.clipboard.writeText(u).then(() => toast("URLをコピーしました"), () => toast("コピーできませんでした", "err"))} className={cx(btn.base, btn.soft)}>URLをコピー</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
