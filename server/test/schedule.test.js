import { describe, expect, it } from "vitest";
import {
  addDays,
  bakeryNow,
  earliestPickupDate,
  formatPickupDate,
  formatWindow,
  isBeforeCutoff,
  isManageLinkValid,
  pickupOptions,
  validatePickup,
} from "../src/ordering/schedule.js";

// Wednesday 10 March 2027, 10:00 in Rochester (EST, UTC-5)
const wedMorning = new Date("2027-03-10T15:00:00Z");
// Same day 18:00 local, exactly at the cutoff
const wedCutoff = new Date("2027-03-10T23:00:00Z");

describe("bakery time zone", () => {
  it("reads local date and hour in America/New_York", () => {
    expect(bakeryNow(wedMorning)).toEqual({ date: "2027-03-10", hour: 10 });
    // 03:30 UTC on the 11th is still the evening of the 10th in Rochester
    expect(bakeryNow(new Date("2027-03-11T03:30:00Z"))).toEqual({ date: "2027-03-10", hour: 22 });
  });

  it("handles daylight saving time (EDT, UTC-4)", () => {
    expect(bakeryNow(new Date("2027-07-01T12:00:00Z"))).toEqual({ date: "2027-07-01", hour: 8 });
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("earliest pickup date", () => {
  it("is tomorrow before 6 pm", () => {
    expect(earliestPickupDate(wedMorning)).toBe("2027-03-11");
    expect(earliestPickupDate(new Date("2027-03-10T22:59:59Z"))).toBe("2027-03-11");
  });

  it("is the day after tomorrow from 6 pm", () => {
    expect(earliestPickupDate(wedCutoff)).toBe("2027-03-12");
  });
});

describe("pickup options", () => {
  const options = pickupOptions(wedMorning);

  it("covers tomorrow to 14 days ahead, skipping Mondays", () => {
    expect(options[0].date).toBe("2027-03-11");
    expect(options.at(-1).date).toBe("2027-03-24");
    expect(options.map((o) => o.date)).not.toContain("2027-03-15"); // Monday
    expect(options).toHaveLength(12);
  });

  it("offers one-hour windows from 8 am to 5 pm", () => {
    expect(options[0].windows.map((w) => w.hour)).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16]);
    expect(options[0].windows[0].label).toBe("8 AM – 9 AM");
    expect(formatWindow(11)).toBe("11 AM – 12 PM");
    expect(formatWindow(16)).toBe("4 PM – 5 PM");
    expect(options[0].label).toBe("Thursday, March 11");
    expect(formatPickupDate("2027-03-14")).toBe("Sunday, March 14");
  });
});

describe("validatePickup", () => {
  it("accepts an open window", () => {
    expect(validatePickup("2027-03-11", 9, wedMorning)).toBeNull();
  });

  it.each([
    ["2027-03-10", 9, "pickupDate", /one day's notice/],
    ["2027-03-25", 9, "pickupDate", /14 days/],
    ["2027-03-15", 9, "pickupDate", /closed/],
    ["2027-03-11", 7, "pickupHour", /available pickup times/],
    ["2027-03-11", 17, "pickupHour", /available pickup times/],
    ["2027-02-30", 9, "pickupDate", /Choose a pickup date/],
    ["tomorrow", 9, "pickupDate", /Choose a pickup date/],
  ])("rejects %s at %s", (date, hour, field, message) => {
    expect(validatePickup(date, hour, wedMorning)[field]).toMatch(message);
  });

  it("rejects tomorrow once the cutoff has passed", () => {
    expect(validatePickup("2027-03-11", 9, wedCutoff).pickupDate).toMatch(/one day's notice/);
  });
});

describe("cancellation and links", () => {
  it("allows cancelling until the cutoff the day before pickup", () => {
    expect(isBeforeCutoff("2027-03-11", wedMorning)).toBe(true);
    expect(isBeforeCutoff("2027-03-11", wedCutoff)).toBe(false);
  });

  it("keeps the manage link working for a week after pickup", () => {
    expect(isManageLinkValid("2027-03-03", wedMorning)).toBe(true);
    expect(isManageLinkValid("2027-03-02", wedMorning)).toBe(false);
  });
});

describe("invalid dates", () => {
  it.each(["2026-13-01", "2026-00-10", "2026-02-30", "2026-04-31", "2026-1-1", "", null, 20261201])(
    "rejects %s without throwing",
    (value) => {
      expect(validatePickup(value, 9, wedMorning)).toEqual({ pickupDate: "Choose a pickup date" });
    },
  );
});
