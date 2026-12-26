"use client";

import { useState } from "react";
import type { Setlist } from "@/lib/setlist";
import { formatDuration, computeTimeline } from "@/lib/setlist";
import type { Song } from "@/lib/types";
import { Field, Modal, btn, cx, inputCls } from "./ui";

export type SetlistTarget = { id: string } | { newName: string };

/** 抽出結果の曲をどのセトリに入れるか選ぶ */
export function SetlistAddModal({ open, onClose, songs, label, setlists, onAdd }: { open: boolean; onClose: () => void; songs: Song[]; label: string; setlists: Setlist[]; onAdd: (t: SetlistTarget) => void }) {
  const [choice, setChoice] = useState<string>(""); // "" = 先頭、"new" = 新規
  const [name, setName] = useState("");
  const value = choice || (setlists[0]?.id ?? "new");
  const submit = () => onAdd(value === "new" ? { newName: name.trim() || "新しいセトリ" } : { id: value });
  return (
    <Modal open={open} onClose={onClose} title="セトリに追加">
      <p className="text-sm text-slate-700 dark:text-slate-300">{label}を追加します。</p>
      <div className="mt-3 space-y-2" role="radiogroup" aria-label="追加先のセトリ">
        {setlists.map((s) => {
          const tl = computeTimeline(s.items, s.startTime);
          const free = s.items.filter((i) => i.placeholder).length;
          return (
            <button key={s.id} type="button" role="radio" aria-checked={value === s.id} onClick={() => setChoice(s.id)}
              className={cx("w-full rounded-lg border px-4 py-3 text-left", value === s.id ? "border-indigo-600 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-500/15" : "border-slate-400 dark:border-slate-600")}>
              <span className="block truncate text-sm font-bold">{s.name}</span>
              <span className="block text-xs text-slate-600 dark:text-slate-400">{tl.songCount}曲・{formatDuration(tl.total)}{free ? `・空き曲枠${free}` : ""}</span>
            </button>
          );
        })}
        <button type="button" role="radio" aria-checked={value === "new"} onClick={() => setChoice("new")}
          className={cx("w-full rounded-lg border px-4 py-3 text-left text-sm font-bold", value === "new" ? "border-indigo-600 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-500/15" : "border-slate-400 dark:border-slate-600")}>
          新しいセトリを作る
        </button>
      </div>
      {value === "new" && <div className="mt-4"><Field label="公演名">{(id) => <input id={id} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="新しいセトリ" className={inputCls} />}</Field></div>}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button onClick={onClose} className={cx(btn.base, btn.soft, "min-h-12")}>キャンセル</button>
        <button onClick={submit} disabled={!songs.length} className={cx(btn.base, btn.filled, "min-h-12")}>セトリに追加</button>
      </div>
    </Modal>
  );
}
