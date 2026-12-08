"use client";

import { useEffect, useMemo, useState } from "react";
import { MoodCard } from "@/components/MoodCard";
import { WeatherPicker } from "@/components/WeatherPicker";
import { MoodScoreSelector } from "@/components/MoodScoreSelector";
import {
  MAX_MEMO_LENGTH,
  WEATHER_OPTIONS,
  type Weather,
} from "@/lib/constants";
import type { MoodRecord } from "@/lib/types";

export default function HistoryPage() {
  const [records, setRecords] = useState<MoodRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [weatherFilter, setWeatherFilter] = useState<Weather | "all">("all");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<MoodRecord | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (weatherFilter !== "all") params.set("weather", weatherFilter);
      const res = await fetch(`/api/moods?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "불러오기 실패");
      setRecords(json.data ?? []);
    } catch {
      setLoadError("기록을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weatherFilter]);

  const filtered = useMemo(() => {
    if (!search.trim()) return records;
    const q = search.trim().toLowerCase();
    return records.filter(
      (r) => r.date.includes(q) || (r.memo ?? "").toLowerCase().includes(q)
    );
  }, [records, search]);

  async function handleDelete(record: MoodRecord) {
    const confirmed = window.confirm("이 기록을 삭제하시겠습니까?");
    if (!confirmed) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/moods/${record.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("삭제 중 오류가 발생했습니다.");
      setRecords((prev) => prev.filter((r) => r.id !== record.id));
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "삭제 중 오류가 발생했습니다."
      );
    }
  }

  function openEdit(record: MoodRecord) {
    setEditError(null);
    setEditing(record);
  }

  async function handleSaveEdit() {
    if (!editing) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/moods/${editing.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weather: editing.weather,
          mood_score: editing.mood_score,
          memo: editing.memo,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        // 실패하면 수정 창을 그대로 두고 오류 문구만 보여 준다.
        setEditError(json.error ?? "저장 중 오류가 발생했습니다.");
        return;
      }
      setRecords((prev) =>
        prev.map((r) => (r.id === editing.id ? json.data : r))
      );
      setEditing(null);
    } catch {
      setEditError("저장 중 오류가 발생했습니다.");
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">지난 마음 기록</h1>

      <div className="space-y-3 rounded-2xl border border-white/70 bg-white/80 backdrop-blur-sm p-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="날짜 또는 메모 검색 (예: 2026-09 또는 발표)"
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
        <div className="flex flex-wrap gap-1.5 text-sm">
          <button
            type="button"
            onClick={() => setWeatherFilter("all")}
            className={`rounded-full px-3 py-1 ${
              weatherFilter === "all"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            전체
          </button>
          {WEATHER_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setWeatherFilter(option.value)}
              className={`rounded-full px-3 py-1 ${
                weatherFilter === option.value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {option.emoji} {option.label}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <p className="text-center text-sm text-red-600">{actionError}</p>
      )}

      {loading ? (
        <p className="text-slate-400">불러오는 중...</p>
      ) : loadError ? (
        <p className="text-red-600">{loadError}</p>
      ) : filtered.length === 0 ? (
        <p className="text-slate-400">기록이 없어요.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((record) => (
            <MoodCard
              key={record.id}
              record={record}
              onEdit={openEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5">
            <h2 className="font-semibold">{editing.date} 기록 수정</h2>
            <WeatherPicker
              value={editing.weather}
              onChange={(weather) =>
                setEditing((prev) => (prev ? { ...prev, weather } : prev))
              }
            />
            <MoodScoreSelector
              value={editing.mood_score}
              onChange={(mood_score) =>
                setEditing((prev) => (prev ? { ...prev, mood_score } : prev))
              }
            />
            <textarea
              value={editing.memo ?? ""}
              onChange={(e) =>
                setEditing((prev) =>
                  prev ? { ...prev, memo: e.target.value } : prev
                )
              }
              rows={3}
              maxLength={MAX_MEMO_LENGTH}
              className="w-full resize-none rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
            {editError && <p className="text-sm text-red-600">{editError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-full px-4 py-2 text-sm text-slate-500 hover:bg-slate-100"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={savingEdit}
                className="rounded-full bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
              >
                {savingEdit ? "저장 중..." : "저장"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
