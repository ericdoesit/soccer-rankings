"use client";

/** Predictions page, first thing: club → team → its next games with our chances, or its chance against any opponent. */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useT } from "@/components/locale-provider";
import { FollowButton } from "@/components/follow-button";
import { useFollowed } from "@/lib/follow";
import { chip } from "@/lib/ui-classes";
import type { FinderEntry, FinderTeam, PlanMatch, TeamPlan, Versus } from "@/lib/team-plan";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const pct = (x: number) => `${Math.round(100 * x)}%`;
const field = "h-12 w-full rounded-full border border-border bg-background px-5 text-base outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground/25 focus:border-foreground/40 sm:max-w-md";
const clubHref = (club: string) => `/predictions?club=${encodeURIComponent(club)}`;
const teamHref = (id: number) => `/predictions?team=${id}`;

/** the last answer for `url`; null while it loads, "error" when it failed */
function useJson<T>(url: string | null): T | null | "error" {
  const [got, setGot] = useState<{ url: string; data: T | "error" } | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((data: T) => { if (live) setGot({ url, data }); }, () => { if (live) setGot({ url, data: "error" }); });
    return () => { live = false; };
  }, [url]);
  return got && got.url === url ? got.data : null;
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="mt-6 text-sm text-muted-foreground" role="status">{children}</p>;
}

export function TeamFinder({ clubs }: { clubs: FinderEntry[] }) {
  const sp = useSearchParams();
  const team = Number(sp.get("team")) || null, club = sp.get("club");
  return team ? <TeamStep key={team} id={team} /> : club ? <ClubStep key={club} club={club} /> : <SearchStep clubs={clubs} />;
}

function SearchStep({ clubs }: { clubs: FinderEntry[] }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const q = norm(query);
  const hits = useMemo(() => {
    if (q.length < 2) return [];
    const m = clubs.filter((c) => norm(c.name).includes(q));
    // clubs before single teams, names that start with the search first
    return m.sort((a, b) => Number(!!a.team) - Number(!!b.team) || Number(!norm(a.name).startsWith(q)) - Number(!norm(b.name).startsWith(q)));
  }, [clubs, q]);
  const followed = useFollowed();
  const mine = useJson<FinderTeam[]>(followed.length ? `/api/teams?ids=${followed.join(",")}` : null);
  return (
    <div>
      <label htmlFor="team-finder" className="heading mb-4 block">{t("Find your team")}</label>
      <input id="team-finder" type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" placeholder={t("Start with your club's name")} className={field} />
      {Array.isArray(mine) && mine.length > 0 && !q && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">{t("Teams you follow:")}</span>
          {mine.map((x) => <Link key={x.id} href={teamHref(x.id)} scroll={false} className={chip(false)}>{x.name}</Link>)}
        </div>
      )}
      {hits.length > 0 && (
        <ul className="mt-4 grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
          {hits.slice(0, 18).map((c) => (
            <li key={c.team ?? c.name} className="border-b border-border/50">
              <Link href={c.team ? teamHref(c.team) : clubHref(c.name)} scroll={false} className="flex items-baseline justify-between gap-3 px-2 py-2.5 hover:bg-muted/50">
                <span className="min-w-0 truncate text-sm font-medium">{c.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{c.teams === 1 ? t("1 team") : t("{n} teams", { n: c.teams })}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {hits.length > 18 && <p className="mt-3 text-xs text-muted-foreground">{t("{n} more. Keep typing to narrow it down.", { n: hits.length - 18 })}</p>}
      {q.length >= 2 && !hits.length && <Note>{t("No club with a ranked team matches “{q}”. Try fewer letters.", { q: query })}</Note>}
    </div>
  );
}

function ClubStep({ club }: { club: string }) {
  const t = useT();
  const teams = useJson<FinderTeam[]>(`/api/team-plan?club=${encodeURIComponent(club)}`);
  const [gender, setGender] = useState<string | null>(null);
  const [age, setAge] = useState<string | null>(null);
  const list = Array.isArray(teams) ? teams : [];
  const genders = [...new Set(list.map((x) => x.gender))];
  const inGender = list.filter((x) => !gender || x.gender === gender);
  const ages = [...new Set(inGender.map((x) => x.ageGroup))].sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10));
  const shown = inGender.filter((x) => !age || !ages.includes(age) || x.ageGroup === age);
  return (
    <div>
      <Link href="/predictions" scroll={false} className="text-sm text-primary hover:underline">&larr; {t("Another club")}</Link>
      <h2 className="heading mt-3 mb-1">{club}</h2>
      <p className="mb-4 text-sm text-muted-foreground">{t("Now pick the team.")}</p>
      {genders.length > 1 && (
        <div className="mb-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => setGender(null)} className={chip(!gender)}>{t("All")}</button>
          {genders.map((g) => <button key={g} type="button" onClick={() => setGender(g)} className={chip(gender === g)}>{t(g)}</button>)}
        </div>
      )}
      {ages.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => setAge(null)} className={chip(!age || !ages.includes(age))}>{t("All ages")}</button>
          {ages.map((a) => <button key={a} type="button" onClick={() => setAge(a)} className={chip(age === a)}>{a}</button>)}
        </div>
      )}
      {teams === null && <Note>{t("Loading…")}</Note>}
      {(teams === "error" || (Array.isArray(teams) && !teams.length)) && <Note>{t("We couldn't find that club's teams.")}</Note>}
      <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
        {shown.map((x) => (
          <li key={x.id} className="border-b border-border/50">
            <Link href={teamHref(x.id)} scroll={false} className="flex items-baseline justify-between gap-3 px-2 py-2.5 hover:bg-muted/50">
              <span className="min-w-0 text-sm font-medium">{x.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{t(x.gender)} {x.ageGroup}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bar({ m }: { m: { win: number; draw: number; loss: number } }) {
  return (
    <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      <div className="bg-primary" style={{ width: pct(m.win) }} />
      <div className="bg-muted-foreground/40" style={{ width: pct(m.draw) }} />
      <div className="bg-foreground/70" style={{ width: pct(m.loss) }} />
    </div>
  );
}

function TeamStep({ id }: { id: number }) {
  const t = useT();
  const lang = useLocale();
  const plan = useJson<TeamPlan>(`/api/team-plan?team=${id}`);
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  if (plan === null) return <Note>{t("Loading…")}</Note>;
  if (plan === "error") return <div><Note>{t("We couldn't find that team.")}</Note><Link href="/predictions" scroll={false} className="mt-3 inline-block text-sm text-primary hover:underline">{t("Search again")}</Link></div>;
  const none = !plan.league.length && !plan.tournaments.length;
  const games = (title: string, list: PlanMatch[]) => list.length > 0 && (
    <section className="surface min-w-0 p-6">
      <h3 className="heading-sm">{t(title)}</h3>
      <ul className="mt-3">
        {list.map((g) => (
          <li key={g.id} className="border-t border-border/50 py-3">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 font-medium">{g.opponentId ? <Link href={`/team/${g.opponentId}`} className="hover:text-primary">{g.opponent}</Link> : g.opponent}</span>
              {g.known ? <span className="shrink-0 tabular-nums"><span className="font-semibold">{pct(g.win)}</span> <span className="text-xs text-muted-foreground">{t("to win")}</span></span>
                : <span className="shrink-0 text-xs text-muted-foreground">{t("no data")}</span>}
            </div>
            {g.known && <Bar m={g} />}
            <p className="mt-1.5 text-xs text-muted-foreground">
              {day(g.date)}{g.time ? ` · ${g.time}` : ""}{g.field ? ` · ${g.field}` : ""}
              {g.event && <> · {g.event.id ? <Link href={`/events/${g.event.id}?club=${encodeURIComponent(plan.club)}`} className="text-primary hover:underline">{g.event.name}</Link> : g.event.name}</>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <div>
      <Link href={clubHref(plan.club)} scroll={false} className="text-sm text-primary hover:underline">&larr; {plan.club}</Link>
      <div className="mt-3 mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="heading">{plan.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground tabular-nums">{t(plan.gender)} {plan.ageGroup}{plan.rank ? ` · ${plan.rank}` : ""} · <Link href={`/team/${id}`} className="text-primary hover:underline">{t("Team page")}</Link></p>
        </div>
        <FollowButton teamId={id} />
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {games("Next league games", plan.league)}
        {games("Next tournament games", plan.tournaments)}
        <Against id={id} title={t(none ? "Who does it play next?" : "Playing someone else?")}
          note={t(none ? "We don't have this team's next games yet. Type an opponent to see its chances." : plan.league.length ? "Type any opponent to see its chances." : "We don't have its league games yet. Type any opponent to see its chances.")} />
        {plan.last.length > 0 && (
          <section className="surface min-w-0 p-6">
            <h3 className="heading-sm">{t("Last results")}</h3>
            <ul className="mt-3">
              {plan.last.map((g) => (
                <li key={g.id} className="border-t border-border/50">
                  <Link href={`/match/${g.id}`} className="block py-2.5 text-sm hover:bg-muted/50">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate">{g.opponent}</span>
                      <span className={`shrink-0 tabular-nums ${g.us > g.them ? "font-semibold" : "text-muted-foreground"}`}>{t(g.us > g.them ? "Won" : g.us < g.them ? "Lost" : "Tied")} {g.us}–{g.them}</span>
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{day(g.date)} · {g.event}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href={`/team/${id}`} className="mt-3 inline-block text-xs text-primary hover:underline">{t("All results")}</Link>
          </section>
        )}
      </div>
    </div>
  );
}

function Against({ id, title, note }: { id: number; title: string; note: string }) {
  const t = useT();
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Versus | null>(null);
  useEffect(() => { const h = setTimeout(() => setQuery(norm(text)), 250); return () => clearTimeout(h); }, [text]);
  const found = useJson<Versus[]>(query.length >= 2 && !picked ? `/api/team-plan?team=${id}&against=${encodeURIComponent(query)}` : null);
  return (
    <section className="surface min-w-0 p-6">
      <h3 className="heading-sm"><label htmlFor="against">{title}</label></h3>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">{note}</p>
      <input id="against" type="search" value={text} onChange={(e) => { setText(e.target.value); setPicked(null); }} autoComplete="off" placeholder={t("Opponent's club or team name")} className={field} />
      {picked && (
        <div className="mt-5" role="status">
          <p className="flex items-baseline gap-2"><span className="stat-number">{pct(picked.win)}</span> <span className="text-sm text-muted-foreground">{t("chance to win against {n}", { n: picked.name })}</span></p>
          <Bar m={picked} />
          <p className="mt-1.5 text-xs text-muted-foreground">{t("{w} win · {d} draw · {l} loss", { w: pct(picked.win), d: pct(picked.draw), l: pct(picked.loss) })}</p>
        </div>
      )}
      {Array.isArray(found) && !picked && (found.length ? (
        <ul className="mt-3">
          {found.map((x) => (
            <li key={x.id} className="border-b border-border/50">
              <button type="button" onClick={() => { setPicked(x); setText(x.name); }} className="flex w-full items-baseline justify-between gap-3 px-2 py-2.5 text-left text-sm hover:bg-muted/50">
                <span className="min-w-0">{x.name}</span><span className="shrink-0 text-xs text-muted-foreground tabular-nums">{x.ageGroup}{x.rank ? ` · ${x.rank}` : ""}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-sm text-muted-foreground">{t("No ranked team of about the same age matches.")}</p>)}
    </section>
  );
}
