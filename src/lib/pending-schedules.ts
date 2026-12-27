/**
 * Upcoming events whose schedule isn't out yet but whose key dates are: they get a page with those
 * dates and last year's results. Once the schedule is loaded the normal event page takes over, and
 * the entry here can go. Dates from the organizer's own timeline (checked 2026-12-27).
 */
export interface PendingSchedule {
  /** when the organizer expects to publish the schedule (tentative) */
  scheduleDue: string;
  /** [label, date]: labels go through t() (src/lib/i18n/es.ts) */
  dates: Array<[string, string]>;
  /** last edition's event name, as in the results */
  lastEdition?: string;
}

export const PENDING_SCHEDULES: Record<number, PendingSchedule> = {
  60690: {
    scheduleDue: "2027-03-01",
    dates: [
      ["Registration closes", "2027-02-15"],
      ["Schedule expected", "2027-03-01"],
      ["Boys games begin", "2027-03-14"],
      ["Girls games begin", "2027-03-21"],
    ],
    lastEdition: "SOCAL State Cup 2026 - Olders 2011 - 2007",
  },
};
