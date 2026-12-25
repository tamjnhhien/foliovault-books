import { STATUS_LABEL, type Status } from "./types";

type Activity = {
  type: "ADDED" | "PROGRESS" | "STATUS" | "NOTE";
  fromPage: number | null;
  toPage: number | null;
  toStatus: Status | null;
};

export function describeActivity(a: Activity): string {
  switch (a.type) {
    case "ADDED":
      return a.toStatus ? `Added to ${STATUS_LABEL[a.toStatus]}` : "Added";
    case "NOTE":
      return a.toPage !== null ? `Wrote a note on page ${a.toPage}` : "Wrote a note";
    case "STATUS":
      return a.toStatus === "FINISHED"
        ? "Finished"
        : a.toStatus === "READING"
          ? "Started reading"
          : `Moved to ${a.toStatus ? STATUS_LABEL[a.toStatus] : "another status"}`;
    case "PROGRESS": {
      const read = (a.toPage ?? 0) - (a.fromPage ?? 0);
      if (read > 0) return `Read ${read} ${read === 1 ? "page" : "pages"}, now on page ${a.toPage}`;
      return read < 0 ? `Went back to page ${a.toPage}` : "Finished a chapter";
    }
  }
}
