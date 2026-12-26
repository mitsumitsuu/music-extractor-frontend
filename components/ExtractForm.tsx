"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, X } from "lucide-react";
import { useState } from "react";
import { toNumberOrEmpty } from "@/lib/parse";
import type { Filters, HealthResponse, Preset, UploadFile } from "@/lib/types";
import { Field, Segmented, Switch, btn, choice, cx, inputCls, useRadioKeys, useToast } from "./ui";
import { VoiceInput } from "./VoiceInput";

// PDF・画像は送信時に base64 化で約 1.33 倍になる。Vercel の受信上限 4.5MB に収まるよう合計 3MB まで
const MAX_TOTAL = 3_000_000;

/** PDF・画像を base64 に（FileReader はブラウザ内部で変換するので、自前で文字列連結するより速く省メモリ） */
const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

async function readFile(file: File): Promise<UploadFile> {
  const lower = file.name.toLowerCase();
  if (/\.(csv|tsv|txt)$/.test(lower)) {
    return { name: file.name, mime: file.type || "text/plain", text: await file.text(), size: file.size };
  }
  if (/\.(xlsx|xls|ods)$/.test(lower)) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const text = wb.SheetNames.map((n) => XLSX.utils.sheet_to_csv(wb.Sheets[n], { FS: "\t" })).join("\n");
    return { name: file.name, mime: "text/tab-separated-values", text, size: text.length };
  }
  const mime = file.type || (lower.endsWith(".pdf") ? "application/pdf" : "image/png");
  return { name: file.name, mime, data: await toBase64(file), size: file.size };
}

export function ExtractForm({
  preset,
  update,
  files,
  setFiles,
  health,
  hasUserKey,
  appendSpeech,
  onSpeechActiveChange,
  onOpenSettings,
  busy,
}: {
  preset: Preset;
  update: (u: Partial<Preset>) => void;
  files: UploadFile[];
  setFiles: (f: UploadFile[]) => void;
  health: HealthResponse | null;
  hasUserKey: { youtube: boolean; ai: boolean };
  appendSpeech: (text: string) => void;
  onSpeechActiveChange: (active: boolean) => void;
  onOpenSettings: () => void;
  busy: boolean;
}) {
  const toast = useToast();
  // 絞り込み・出力設定は最初から開いておく（折りたたみも可能）
  const [openFilter, setOpenFilter] = useState(true);
  const [dragOver, setDragOver] = useState(false);
  const providerKeys = useRadioKeys(["auto", "gemini", "openai"] as const, preset.provider, (provider) => update({ provider }));
  const f = preset.filters;
  const setF = (u: Partial<Filters>) => update({ filters: { ...f, ...u } });
  const aiReady = hasUserKey.ai || !!health?.gemini || !!health?.openai;
  const ytReady = hasUserKey.youtube || !!health?.youtube;
  const activeFilterCount = [f.minViews, f.maxViews, f.minComments, f.maxComments, f.excludeWords, f.vocal, f.producer, f.bpm, f.key, f.theme].filter((v) => v !== "" && v !== 0).length + (f.multiOnly ? 1 : 0) + (f.requireMmd ? 1 : 0);

  const addFiles = async (list: FileList | File[]) => {
    const arr = Array.from(list);
    try {
      const read = await Promise.all(arr.map(readFile));
      const next = [...files, ...read].slice(0, 10);
      if (next.reduce((n, x) => n + x.size, 0) > MAX_TOTAL) {
        toast("ファイルの合計は3MBまでです", "err");
        return;
      }
      setFiles(next);
      update({ useFile: true });
    } catch {
      toast("ファイルを読み込めませんでした", "err");
    }
  };

  const numInput = (key: keyof Filters, label: string, placeholder?: string) => (
    <Field label={label}>
      {(id) => <input id={id} inputMode="numeric" className={inputCls} placeholder={placeholder} value={f[key] as number | ""} onChange={(e) => setF({ [key]: toNumberOrEmpty(e.target.value) } as Partial<Filters>)} />}
    </Field>
  );
  const textInput = (key: keyof Filters, label: string, placeholder?: string, hint?: string) => (
    <Field label={label} hint={hint}>
      {(id) => <input id={id} className={inputCls} placeholder={placeholder} value={f[key] as string} onChange={(e) => setF({ [key]: e.target.value } as Partial<Filters>)} />}
    </Field>
  );

  return (
    <div className="space-y-6">
      {/* 入力 */}
      <section>
        <h2 className="mb-3 text-base font-bold">解析するデータ</h2>
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="入力方法">
          {[
            { k: "useUrl" as const, label: "URL" },
            { k: "usePaste" as const, label: "テキスト" },
            { k: "useFile" as const, label: "ファイル" },
          ].map((o) => (
            <button
              key={o.k}
              type="button"
              aria-pressed={preset[o.k]}
              onClick={() => update({ [o.k]: !preset[o.k] })}
              className={choice(preset[o.k])}
            >
              {o.label}
            </button>
          ))}
          <VoiceInput key={preset.id} onAppend={appendSpeech} onEnableText={() => update({ usePaste: true })} onActiveChange={onSpeechActiveChange} disabled={busy} />
        </div>

        <div className="space-y-4">
          {preset.useUrl && (
            <Field label="URL（YouTube・SoundCloud・ランキング）">
              {(id) => (
                <textarea id={id} rows={3} spellCheck={false} className={cx(inputCls, "font-mono text-sm")} placeholder={"https://www.youtube.com/watch?v=...\nhttps://www.youtube.com/playlist?list=..."} value={preset.url} onChange={(e) => update({ url: e.target.value })} />
              )}
            </Field>
          )}
          {preset.usePaste && (
            <Field label="曲リストのテキスト">
              {(id) => <textarea id={id} rows={6} className={inputCls} placeholder={"1位 ロキ / みきとP feat. 鏡音リン\n2位 千本桜 / 黒うさP feat. 初音ミク"} value={preset.pastedText} onChange={(e) => update({ pastedText: e.target.value })} />}
            </Field>
          )}
          {preset.useFile && (
            <div>
              <label
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files.length) void addFiles(e.dataTransfer.files); }}
                className={cx(
                  "flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-6 text-center transition focus-within:outline focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-[var(--focus)]",
                  dragOver ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10" : "border-slate-400 hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800/50",
                )}
              >
                <span className="text-sm font-bold">ファイルを選択 / ここにドロップ</span>
                <span className="mt-1 text-xs text-slate-600 dark:text-slate-400">CSV・Excel・テキスト・PDF・画像（合計3MBまで）</span>
                <input type="file" multiple className="sr-only" accept=".csv,.tsv,.txt,.xlsx,.xls,.ods,.pdf,.png,.jpg,.jpeg,.webp" onChange={(e) => { if (e.target.files) void addFiles(e.target.files); e.target.value = ""; }} />
              </label>
              {files.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {files.map((x, i) => (
                    <li key={i} className="flex items-center justify-between gap-2 rounded-lg bg-slate-100 py-0.5 pl-3 pr-0.5 text-sm dark:bg-slate-800">
                      <span className="min-w-0 truncate">{x.name}<span className="ml-2 text-xs text-slate-600 dark:text-slate-400">{(x.size / 1024).toFixed(0)}KB{x.data && !aiReady ? "・AIキー必要" : ""}</span></span>
                      <button onClick={() => setFiles(files.filter((_, j) => j !== i))} className={btn.icon} aria-label={`${x.name} を取り除く`}><X className="h-4 w-4" /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {!preset.useUrl && !preset.usePaste && !preset.useFile && <p className="text-sm">入力方法を1つ以上選んでください</p>}
        </div>
      </section>

      {/* モード */}
      <section className="border-t border-slate-200 pt-6 dark:border-slate-700">
        <h2 className="mb-3 text-base font-bold">抽出モード</h2>
        <Segmented
          label="抽出モード"
          value={preset.mode}
          onChange={(mode) => update({ mode })}
          options={[
            { value: "fast", label: "高速" },
            { value: "ai", label: "AI抽出" },
            { value: "stats", label: "統計" },
          ]}
        />
        {preset.mode !== "fast" && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm" role="radiogroup" aria-label="AIエンジン" onKeyDown={providerKeys.onKeyDown}>
            <span className="font-bold text-slate-700 dark:text-slate-300">AIエンジン</span>
            {(["auto", "gemini", "openai"] as const).map((p, i) => (
              <button key={p} ref={providerKeys.ref(i)} tabIndex={providerKeys.tabIndex(i)} role="radio" aria-checked={preset.provider === p} onClick={() => update({ provider: p })} className={choice(preset.provider === p)}>
                {p === "auto" ? "おまかせ" : p === "gemini" ? "Gemini" : "ChatGPT"}
              </button>
            ))}
          </div>
        )}
        {((preset.mode === "ai" && !aiReady) || (preset.mode === "stats" && !ytReady)) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 py-1 pl-3 pr-1 text-sm text-amber-950 dark:bg-amber-500/10 dark:text-amber-50">
            <span className="min-w-0 flex-1">このモードにはAPIキーが必要です</span>
            <button onClick={onOpenSettings} className={cx(btn.base, btn.text, "!px-3 text-amber-950 underline dark:text-amber-50")}>キーを設定</button>
          </div>
        )}
      </section>

      {/* 絞り込み・出力 */}
      <section className="border-t border-slate-200 pt-3 dark:border-slate-700">
        <h2>
          <button onClick={() => setOpenFilter(!openFilter)} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg py-2 text-left" aria-expanded={openFilter} aria-controls="filter-panel">
            <span className="flex flex-wrap items-center gap-2 text-base font-bold">
              絞り込み・出力
              {!openFilter && activeFilterCount > 0 && <span className="text-sm font-normal text-slate-600 dark:text-slate-400">{activeFilterCount}件の条件</span>}
            </span>
            <ChevronDown className={cx("h-5 w-5 transition", openFilter && "rotate-180")} aria-hidden />
          </button>
        </h2>
        <AnimatePresence initial={false}>
          {openFilter && (
            <motion.div id="filter-panel" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="-mx-1 overflow-hidden px-1">
              <div className="space-y-5 pb-2 pt-3">
                <div className="grid grid-cols-2 gap-3">
                  {textInput("vocal", "ボカロ（合成音声）", "初音ミク, 鏡音リン")}
                  {textInput("producer", "ボカロP", "DECO*27")}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {numInput("bpm", "BPM（±3）", "120")}
                  {textInput("key", "Key", "Am / 8A")}
                  <div className="col-span-2 sm:col-span-1">{textInput("theme", "テーマ（AI）", "宇宙, 泣ける")}</div>
                </div>
                {textInput("excludeWords", "除外ワード（カンマ区切り）", "カバー, 歌ってみた")}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {numInput("minViews", "最小再生数")}
                  {numInput("maxViews", "最大再生数")}
                  {numInput("minComments", "最小コメント")}
                  {numInput("maxComments", "最大コメント")}
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-700">
                  <Switch checked={f.multiOnly} onChange={(v) => setF({ multiOnly: v })} label="複数人歌唱の曲のみ" />
                  <Switch checked={f.requireMmd} onChange={(v) => setF({ requireMmd: v })} label="MMDがある曲のみ" />
                </div>
                <fieldset>
                  <legend className="mb-1 text-sm font-bold text-slate-700 dark:text-slate-200">結果に付けるリンク</legend>
                  <div className="divide-y divide-slate-200 dark:divide-slate-700">
                    <Switch checked={preset.links.lyrics} onChange={(v) => update({ links: { ...preset.links, lyrics: v } })} label="歌詞検索（Uta-Net）" />
                    <Switch checked={preset.links.analysis} onChange={(v) => update({ links: { ...preset.links, analysis: v } })} label="考察・大百科（初音ミクWiki）" />
                    <Switch checked={preset.links.tunebat} onChange={(v) => update({ links: { ...preset.links, tunebat: v } })} label="Tunebat（BPM/Key）" />
                  </div>
                </fieldset>
                <Field label="出力ファイル名">{(id) => <input id={id} className={inputCls} value={preset.filename} maxLength={60} onChange={(e) => update({ filename: e.target.value })} />}</Field>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
}
