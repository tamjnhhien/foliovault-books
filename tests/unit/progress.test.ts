import { describe, expect, it } from "vitest";
import { applyProgress, applyStatus, percent } from "@/lib/progress";
import type { ReadingState } from "@/lib/types";

const T = "2026-12-25";
const book = (o: Partial<ReadingState> = {}): ReadingState => ({
  status: "READING",
  totalPages: 200,
  currentPage: 50,
  totalChapters: 10,
  currentChapter: 2,
  startedAt: "2026-12-01",
  finishedAt: null,
  ...o,
});

describe("applyProgress", () => {
  it("adds pages", () => {
    expect(applyProgress(book(), { kind: "pages", delta: 10 }, T).currentPage).toBe(60);
  });
  it("finishes on the last page without overshooting", () => {
    expect(applyProgress(book({ currentPage: 195 }), { kind: "pages", delta: 10 }, T)).toMatchObject({
      currentPage: 200,
      currentChapter: 10,
      status: "FINISHED",
      finishedAt: T,
    });
  });
  it("starts a book that was only planned", () => {
    const b = book({ status: "WANT_TO_READ", currentPage: 0, currentChapter: 0, startedAt: null });
    expect(applyProgress(b, { kind: "pages", delta: 10 }, T)).toMatchObject({ status: "READING", startedAt: T });
  });
  it("moves the page to the end of the chapter, never backwards", () => {
    expect(applyProgress(book(), { kind: "chapters", delta: 1 }, T)).toMatchObject({
      currentChapter: 3,
      currentPage: 60,
    });
    expect(applyProgress(book({ currentPage: 90 }), { kind: "chapters", delta: 1 }, T).currentPage).toBe(90);
  });
  it("counts chapters when the total is unknown", () => {
    expect(applyProgress(book({ totalChapters: null }), { kind: "chapters", delta: 1 }, T)).toMatchObject({
      currentChapter: 3,
      currentPage: 50,
      status: "READING",
    });
  });
  it("reopens a finished book when the page is corrected", () => {
    const b = book({ status: "FINISHED", currentPage: 200, currentChapter: 10, finishedAt: T });
    expect(applyProgress(b, { kind: "page", value: 150 }, T)).toMatchObject({ status: "READING", finishedAt: null });
  });
  it("returns the same object when nothing changes", () => {
    const b = book();
    expect(applyProgress(b, { kind: "page", value: 50 }, T)).toBe(b);
  });
});

describe("applyStatus", () => {
  it("finishing fills in the last page and date", () => {
    expect(applyStatus(book(), "FINISHED", T)).toMatchObject({ currentPage: 200, currentChapter: 10, finishedAt: T });
  });
  it("re-reading starts over", () => {
    const b = book({ status: "FINISHED", currentPage: 200, currentChapter: 10, finishedAt: "2026-12-10" });
    expect(applyStatus(b, "READING", T)).toMatchObject({
      currentPage: 0,
      currentChapter: 0,
      startedAt: T,
      finishedAt: null,
    });
  });
  it("pausing keeps the page", () => {
    expect(applyStatus(book(), "ON_HOLD", T)).toMatchObject({ currentPage: 50, startedAt: "2026-12-01" });
  });
});

it("percent only reaches 100 on the last page", () => {
  expect(percent({ currentPage: 999, totalPages: 1000 })).toBe(99);
  expect(percent({ currentPage: 1, totalPages: 1000 })).toBe(1);
  expect(percent({ currentPage: 0, totalPages: 1000 })).toBe(0);
  expect(percent({ currentPage: 1000, totalPages: 1000 })).toBe(100);
});
