/** The About menu: how the site works, and what the ratings show. Also the links across the top of each of these pages. */
export const ABOUT_GROUPS: Array<{ title: string; pages: Array<[href: string, label: string]> }> = [
  { title: "How the site works", pages: [["/about", "How the ratings work"], ["/about/coverage", "Teams and games we count"], ["/about/age-groups", "Age groups"]] },
  { title: "Findings", pages: [["/findings", "How leagues compare"], ["/findings/joining-a-league", "How clubs join a league"], ["/findings/us-system", "Finding your way in US soccer"]] },
];
