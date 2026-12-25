"use client";

/**
 * Team page: the team's California rank (or rating) through the season, one point a week, with a
 * mark for each event it played. Chart kit as src/components/about/charts.tsx.
 */
import { useEffect, useState } from "react";
import * as d3 from "d3";
import { useT } from "@/components/locale-provider";
import { hideTip, palette, showTip, useWidth } from "@/components/about/charts";
import { chip } from "@/lib/ui-classes";
import type { HistoryPoint } from "@/lib/rating-history";

export function RatingHistory({ points, events, lang }: {
  points: HistoryPoint[];
  /** events the team played this season: first day + name */
  events: Array<{ date: string; name: string }>;
  lang: "en" | "es";
}) {
  const t = useT();
  const hasRank = points.some((p) => p.rank !== null);
  const [view, setView] = useState<"rank" | "rating">(hasRank ? "rank" : "rating");
  const [ref, W] = useWidth<HTMLDivElement>();
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { month: "short", day: "numeric", timeZone: "UTC" });

  useEffect(() => {
    const el = ref.current;
    if (!el || !W) return;
    const P = palette();
    el.innerHTML = "";
    const pts = points.map((p) => ({ ...p, v: view === "rank" ? p.rank : p.rating, x: new Date(`${p.date}T12:00:00Z`) }))
      .filter((p): p is typeof p & { v: number } => p.v !== null);
    if (pts.length < 2) return;
    const narrow = W < 520;
    const m = { top: 24, right: narrow ? 28 : 40, bottom: 44, left: 44 };
    const H = narrow ? 220 : 250;
    const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", W).attr("height", H);
    const x = d3.scaleTime().domain(d3.extent(pts, (p) => p.x) as [Date, Date]).range([m.left, W - m.right]);
    const vals = pts.map((p) => p.v);
    const lo = d3.min(vals)!, hi = d3.max(vals)!;
    const pad = Math.max((hi - lo) * 0.15, view === "rank" ? 2 : 0.3);
    // rank: #1 at the top
    const y = view === "rank"
      ? d3.scaleLinear().domain([hi + pad, Math.max(1, lo - pad)]).range([H - m.bottom, m.top])
      : d3.scaleLinear().domain([lo - pad, hi + pad]).range([H - m.bottom, m.top]);
    const fmt = (v: number) => (view === "rank" ? `#${Math.round(v)}` : v.toFixed(1));

    const ticks = y.ticks(4).filter((v) => view === "rating" || (v >= 1 && Number.isInteger(v)));
    svg.append("g").selectAll("line").data(ticks).join("line")
      .attr("x1", m.left).attr("x2", W - m.right).attr("y1", (d) => y(d)).attr("y2", (d) => y(d)).attr("stroke", P.grid);
    svg.append("g").selectAll("text").data(ticks).join("text")
      .attr("x", m.left - 8).attr("y", (d) => y(d) + 4).attr("text-anchor", "end").attr("fill", P.muted).attr("font-size", "11px").text(fmt);
    const xt = x.ticks(narrow ? 4 : 6);
    svg.append("g").selectAll("text").data(xt).join("text")
      .attr("x", (d) => x(d)).attr("y", H - m.bottom + 34).attr("text-anchor", "middle").attr("fill", P.muted).attr("font-size", "11px")
      .text((d) => d.toLocaleDateString(lang === "es" ? "es-US" : "en-US", { month: "short", timeZone: "UTC" }));

    // events: a short mark on the baseline for each one, the names in the tooltip
    const [x0, x1] = x.domain();
    const byWeek = d3.group(events.filter((e) => { const d = new Date(`${e.date}T12:00:00Z`); return d >= x0 && d <= x1; }), (e) => e.date);
    for (const [date, list] of byWeek) {
      const ex = x(new Date(`${date}T12:00:00Z`));
      svg.append("rect").attr("x", ex - 1.5).attr("y", H - m.bottom + 6).attr("width", 3).attr("height", 12).attr("rx", 1.5)
        .attr("fill", P.gold).style("cursor", "default")
        .on("mousemove", (ev) => showTip(ev, `<strong>${day(date)}</strong><br>${list.map((e) => e.name).join("<br>")}`))
        .on("mouseleave", hideTip);
    }

    svg.append("path").datum(pts)
      .attr("d", d3.line<(typeof pts)[number]>().x((p) => x(p.x)).y((p) => y(p.v)).curve(d3.curveMonotoneX))
      .attr("fill", "none").attr("stroke", P.blue).attr("stroke-width", 2.5);
    pts.forEach((p, i) => {
      const last = i === pts.length - 1;
      const tip = [
        `<strong>${last ? t("Today") : t("Week of {d}", { d: day(p.date) })}</strong>`,
        p.rank !== null ? t("#{r} of {n} in California", { r: p.rank, n: p.of }) : null,
        p.rating !== null ? t("Rating {r}", { r: p.rating.toFixed(2) }) : null,
      ].filter(Boolean).join("<br>");
      svg.append("circle").attr("cx", x(p.x)).attr("cy", y(p.v)).attr("r", last ? 5 : 3.5).attr("fill", P.blue)
        .on("mousemove", (ev) => showTip(ev, tip)).on("mouseleave", hideTip);
      if (last || i === 0)
        svg.append("text").attr("x", x(p.x)).attr("y", y(p.v) - 10).attr("text-anchor", last ? "end" : "start")
          .attr("fill", P.text).attr("font-size", "11px").attr("font-weight", 600).text(fmt(p.v));
    });
    return hideTip;
  });

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {hasRank && <button type="button" className={chip(view === "rank")} onClick={() => setView("rank")}>{t("California Ranking")}</button>}
        <button type="button" className={chip(view === "rating")} onClick={() => setView("rating")}>{t("Rating")}</button>
        <span className="ml-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="inline-block h-3 w-[3px] rounded-full bg-[var(--ch-gold)]" aria-hidden /> {t("events played")}
        </span>
      </div>
      <div ref={ref} className="d3-chart" />
    </div>
  );
}
