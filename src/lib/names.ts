/**
 * Event names as organizers write them, tidied for display. A schedule keeps whatever an organizer typed,
 * including emoji ("OSA Youth Summer Union Cup⚽🏆", event 45290); the organizer's own site
 * (osa-us.com) uses the plain name, so emoji are dropped: "OSA Youth Summer Union Cup".
 * Applied when the snapshot is built and wherever a source file's own event name is looked up, so
 * names keep matching. Idempotent.
 */
export function tidyEventName(name: string): string {
  return name.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, " ").replace(/\s{2,}/g, " ").trim();
}

/** "Independent - Cal South", "Unattached": a registration label for teams without a club, not a club. */
export function isRealClub(club: string | null | undefined): club is string {
  return !!club && !/^(independent\s*[-–]|independents?$|unattached\b|no club\b)/i.test(club.trim());
}
