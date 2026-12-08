"use client";

import { useEffect, useMemo, useState } from "react";
import { WEATHER_OPTIONS, WEATHER_MAP, type Weather } from "@/lib/constants";
import { toMonthStr } from "@/lib/date";
import type { MoodRecord } from "@/lib/types";

// 받침 유무에 따라 "이"/"가"를 고른다.
function withGa(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const hasFinal = code >= 0 && code % 28 !== 0;
  return `${word}${hasFinal ? "이" : "가"}`;
}

// 한 달 기록에서 가장 길게 이어진 연속 기록 일수
function longestStreak(dates: string[]): number {
  const days = [...new Set(dates)]
    .sort()
    .map((d) => {
      const [y, m, day] = d.split("-").map(Number);
      return Date.UTC(y, m - 1, day) / 86_400_000;
    });
  let best = 0;
  let run = 0;
  days.forEach((d, i) => {
    run = i > 0 && d - days[i - 1] === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

export default function StatisticsPage() {
  const [cursor, setCursor] = useState(() => new Date());
  const [records, setRecords] = useState<MoodRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const monthStr = toMonthStr(cursor);
  const todayMonth = toMonthStr(new Date());
  const isLastMonth = monthStr >= todayMonth; // 홈 캘린더와 같은 조건
  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(`/api/moods?month=${monthStr}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "불러오기 실패");
        if (!cancelled) setRecords(json.data ?? []);
      } catch {
        if (!cancelled) setLoadError("기록을 불러오지 못했습니다.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [monthStr]);

  const stats = useMemo(() => {
    const weatherCounts: Partial<Record<Weather, number>> = {};
    let scoreSum = 0;
    for (const r of records) {
      weatherCounts[r.weather] = (weatherCounts[r.weather] ?? 0) + 1;
      scoreSum += r.mood_score;
    }
    const topEntry = Object.entries(weatherCounts).sort(
      (a, b) => b[1] - a[1]
    )[0] as [Weather, number] | undefined;

    const maxCount = Math.max(1, ...Object.values(weatherCounts));
    const recentTrend = [...records]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7);

    return {
      totalDays: records.length,
      longestStreak: longestStreak(records.map((r) => r.date)),
      weatherCounts,
      topWeather: topEntry?.[0] ?? null,
      averageMoodScore: records.length ? scoreSum / records.length : 0,
      maxCount,
      recentTrend,
    };
  }, [records]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between rounded-2xl border border-white/70 bg-white/80 backdrop-blur-sm p-4">
        <button
          type="button"
          onClick={() => setCursor(new Date(year, month - 1, 1))}
          className="rounded-full px-3 py-1 text-slate-500 hover:bg-slate-100"
        >
          ← 이전 달
        </button>
        <h1 className="font-semibold">
          {year}년 {month + 1}월 마음날씨 통계
        </h1>
        <button
          type="button"
          onClick={() => setCursor(new Date(year, month + 1, 1))}
          disabled={isLastMonth}
          className="rounded-full px-3 py-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent"
        >
          다음 달 →
        </button>
      </div>

      {loading ? (
        <p className="text-slate-400">불러오는 중...</p>
      ) : loadError ? (
        <p className="text-red-600">{loadError}</p>
      ) : stats.totalDays === 0 ? (
        <p className="text-slate-400">이 달에는 기록이 없어요.</p>
      ) : (
        <>
          {stats.topWeather && (
            <div className="rounded-2xl border border-white/70 bg-white/80 backdrop-blur-sm p-4 text-center">
              <p className="text-sm leading-relaxed text-slate-700">
                {month + 1}월에는{" "}
                <strong>
                  {WEATHER_MAP[stats.topWeather].emoji}{" "}
                  {withGa(WEATHER_MAP[stats.topWeather].label)}
                </strong>{" "}
                가장 많았고, 평균 기분은{" "}
                <strong>{stats.averageMoodScore.toFixed(1)}점</strong>이에요.
                {stats.longestStreak >= 2 && (
                  <>
                    {" "}
                    최장 <strong>{stats.longestStreak}일 연속</strong>으로
                    기록했어요!
                  </>
                )}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/70 bg-white/80 backdrop-blur-sm p-4">
              <p className="text-xs text-slate-400">총 기록 일수</p>
              <p className="mt-1 text-2xl font-semibold">
                {stats.totalDays}일
              </p>
            </div>
            <div className="rounded-2xl border border-white/70 bg-white/80 backdrop-blur-sm p-4">
              <p className="text-xs text-slate-400">평균 기분</p>
              <p className="mt-1 text-2xl font-semibold">
                {stats.averageMoodScore.toFixed(1)} / 5
              </p>
            </div>
          </div>

          {stats.topWeather && (
            <div className="rounded-2xl border border-white/70 bg-white/80 backdrop-blur-sm p-4 text-center">
              <p className="text-xs text-slate-400">가장 많았던 마음날씨</p>
              <p className="mt-1 text-3xl">
                {WEATHER_MAP[stats.topWeather].emoji}
              </p>
              <p className="text-sm text-slate-600">
                {WEATHER_MAP[stats.topWeather].label}
              </p>
            </div>
          )}

          <div className="space-y-2 rounded-2xl border border-white/70 bg-white/80 backdrop-blur-sm p-4">
            <p className="text-xs text-slate-400">마음날씨 분포</p>
            {WEATHER_OPTIONS.map((option) => {
              const count = stats.weatherCounts[option.value] ?? 0;
              const width = (count / stats.maxCount) * 100;
              return (
                <div key={option.value} className="flex items-center gap-2">
                  <span className="w-6 text-center">{option.emoji}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-slate-800"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  <span className="w-6 text-right text-xs text-slate-500">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="space-y-2 rounded-2xl border border-white/70 bg-white/80 backdrop-blur-sm p-4">
            <p className="text-xs text-slate-400">최근 감정 변화</p>
            <div className="flex items-end gap-2">
              {stats.recentTrend.map((r) => (
                <div key={r.date} className="flex flex-col items-center gap-1">
                  <div
                    className="w-6 rounded-t bg-slate-800"
                    style={{ height: `${r.mood_score * 8}px` }}
                  />
                  <span className="text-[10px] text-slate-400">
                    {r.date.slice(5)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
