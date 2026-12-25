import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";

/**
 * Sample library. Page numbers on quotes and reading dates are illustrative.
 * Adds only what is missing, and never changes or deletes existing books.
 */
type Seed = Omit<Prisma.BookCreateInput, "notes" | "shelves" | "activities" | "startedAt" | "finishedAt"> & {
  isbn: string;
  shelves?: string[];
  notes?: { type: "QUOTE" | "NOTE"; content: string; page?: number }[];
  /** Days before today. */
  started?: number;
  finished?: number;
};

const FICTION = "Literary Fiction";
const CRAFT = "Essays & Craft";
const WORLDS = "Other Worlds";

const shelves = [
  { name: FICTION, description: "Novels to read slowly" },
  { name: CRAFT, description: "On writing, thinking and paying attention" },
  { name: WORLDS, description: "Science fiction and the strange" },
];

const books: Seed[] = [
  {
    title: "Pride and Prejudice",
    author: "Jane Austen",
    genre: "Classic Literature",
    tags: ["romance", "regency"],
    isbn: "9780141439518",
    publishedYear: 1813,
    totalPages: 435,
    currentPage: 435,
    totalChapters: 61,
    currentChapter: 61,
    status: "FINISHED",
    rating: 5,
    started: 120,
    finished: 98,
    shelves: [FICTION],
    description: "Elizabeth Bennet and Mr Darcy misjudge each other, at length and with style.",
    notes: [
      {
        type: "QUOTE",
        page: 5,
        content:
          "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.",
      },
      {
        type: "NOTE",
        page: 5,
        content: "The opening is **irony**, not a claim: it is Mrs Bennet's truth, not the narrator's.",
      },
    ],
  },
  {
    title: "Nineteen Eighty-Four",
    author: "George Orwell",
    genre: "Classic Literature",
    tags: ["dystopia", "politics"],
    isbn: "9780451524935",
    publishedYear: 1949,
    totalPages: 328,
    currentPage: 328,
    status: "FINISHED",
    rating: 5,
    started: 90,
    finished: 78,
    shelves: [WORLDS],
    description: "Winston Smith keeps a diary in a state that treats memory as a crime.",
    notes: [{ type: "NOTE", content: "Read the appendix on Newspeak. It is written in the *past tense*." }],
  },
  {
    title: "The Great Gatsby",
    author: "F. Scott Fitzgerald",
    genre: "Classic Literature",
    tags: ["jazz age", "american"],
    isbn: "9780743273565",
    publishedYear: 1925,
    totalPages: 180,
    currentPage: 180,
    totalChapters: 9,
    currentChapter: 9,
    status: "FINISHED",
    rating: 4,
    started: 70,
    finished: 66,
    shelves: [FICTION],
    description: "A summer of parties on Long Island, and the man giving them.",
    notes: [
      {
        type: "QUOTE",
        page: 180,
        content: "So we beat on, boats against the current, borne back ceaselessly into the past.",
      },
    ],
  },
  {
    title: "Moby-Dick",
    author: "Herman Melville",
    genre: "Classic Literature",
    tags: ["sea", "obsession"],
    isbn: "9780142437247",
    publishedYear: 1851,
    totalPages: 720,
    currentPage: 212,
    totalChapters: 135,
    currentChapter: 40,
    status: "ON_HOLD",
    started: 60,
    shelves: [FICTION],
    description: "Captain Ahab hunts one whale. Ishmael explains all the others.",
    notes: [{ type: "QUOTE", page: 3, content: "Call me Ishmael." }],
  },
  {
    title: "Frankenstein",
    author: "Mary Shelley",
    genre: "Classic Literature",
    tags: ["gothic", "science"],
    isbn: "9780141439471",
    publishedYear: 1818,
    totalPages: 273,
    status: "WANT_TO_READ",
    shelves: [WORLDS],
    description: "A student makes a living creature and refuses to be responsible for it.",
  },
  {
    title: "One Hundred Years of Solitude",
    author: "Gabriel García Márquez",
    genre: "Literary Fiction",
    tags: ["magical realism", "family saga"],
    isbn: "9780060883287",
    publishedYear: 1967,
    totalPages: 448,
    currentPage: 164,
    totalChapters: 20,
    currentChapter: 8,
    status: "READING",
    started: 18,
    shelves: [FICTION],
    description: "Seven generations of the Buendía family in the town of Macondo.",
    notes: [
      { type: "NOTE", page: 20, content: "Keep a family tree:\n\n- José Arcadio: impulsive\n- Aureliano: solitary" },
    ],
  },
  {
    title: "Beloved",
    author: "Toni Morrison",
    genre: "Literary Fiction",
    tags: ["american", "history", "ghosts"],
    isbn: "9781400033416",
    publishedYear: 1987,
    totalPages: 321,
    currentPage: 321,
    status: "FINISHED",
    rating: 5,
    started: 50,
    finished: 38,
    shelves: [FICTION],
    description: "Sethe escaped slavery eighteen years ago. The past has moved into her house.",
  },
  {
    title: "The Sorrow of War",
    author: "Bảo Ninh",
    genre: "Literary Fiction",
    tags: ["vietnam", "war"],
    isbn: "9781573225434",
    publishedYear: 1990,
    totalPages: 233,
    currentPage: 95,
    status: "READING",
    started: 6,
    shelves: [FICTION],
    description: "Kiên, a veteran of the war, writes to put his memories in some kind of order.",
  },
  {
    title: "Pachinko",
    author: "Min Jin Lee",
    genre: "Historical Fiction",
    tags: ["korea", "japan", "family saga"],
    isbn: "9781455563920",
    publishedYear: 2017,
    totalPages: 512,
    status: "WANT_TO_READ",
    shelves: [FICTION],
    description: "Four generations of a Korean family making a life in Japan.",
  },
  {
    title: "Never Let Me Go",
    author: "Kazuo Ishiguro",
    genre: "Literary Fiction",
    tags: ["memory", "dystopia"],
    isbn: "9781400078776",
    publishedYear: 2005,
    totalPages: 288,
    currentPage: 288,
    totalChapters: 23,
    currentChapter: 23,
    status: "FINISHED",
    rating: 4,
    started: 34,
    finished: 27,
    shelves: [FICTION, WORLDS],
    description: "Kathy looks back on an English boarding school and what its pupils were for.",
  },
  {
    title: "The Left Hand of Darkness",
    author: "Ursula K. Le Guin",
    genre: "Science Fiction",
    tags: ["gender", "diplomacy"],
    isbn: "9780441478125",
    publishedYear: 1969,
    totalPages: 304,
    currentPage: 121,
    totalChapters: 20,
    currentChapter: 8,
    status: "READING",
    started: 9,
    shelves: [WORLDS],
    description: "An envoy to a frozen planet whose people have no fixed sex learns whom to trust.",
  },
  {
    title: "Dune",
    author: "Frank Herbert",
    genre: "Science Fiction",
    tags: ["desert", "politics"],
    isbn: "9780441013593",
    publishedYear: 1965,
    totalPages: 528,
    status: "WANT_TO_READ",
    shelves: [WORLDS],
    description: "A noble family takes over the desert planet that everyone wants.",
  },
  {
    title: "Station Eleven",
    author: "Emily St. John Mandel",
    genre: "Science Fiction",
    tags: ["theatre", "post-apocalyptic"],
    isbn: "9780804172448",
    publishedYear: 2014,
    totalPages: 352,
    currentPage: 352,
    status: "FINISHED",
    rating: 4,
    started: 25,
    finished: 19,
    shelves: [WORLDS],
    description: "A travelling troupe performs Shakespeare twenty years after a pandemic.",
  },
  {
    title: "Sapiens",
    author: "Yuval Noah Harari",
    genre: "History",
    tags: ["anthropology", "big history"],
    isbn: "9780062316097",
    publishedYear: 2011,
    totalPages: 464,
    currentPage: 150,
    status: "ON_HOLD",
    started: 80,
    description: "A short history of humankind, from foragers to the present.",
  },
  {
    title: "Thinking, Fast and Slow",
    author: "Daniel Kahneman",
    genre: "Psychology",
    tags: ["decisions", "bias"],
    isbn: "9780374533557",
    publishedYear: 2011,
    totalPages: 499,
    status: "WANT_TO_READ",
    shelves: [CRAFT],
    description: "Two ways the mind reaches a judgement, and how the quick one misleads.",
  },
  {
    title: "On Writing Well",
    author: "William Zinsser",
    genre: "Essays & Craft",
    tags: ["writing", "nonfiction"],
    isbn: "9780060891541",
    publishedYear: 1976,
    totalPages: 336,
    currentPage: 336,
    totalChapters: 25,
    currentChapter: 25,
    status: "FINISHED",
    rating: 5,
    started: 16,
    finished: 8,
    shelves: [CRAFT],
    description: "The classic guide to writing nonfiction plainly.",
    notes: [
      { type: "NOTE", content: "To do after each draft:\n\n1. Cut the clutter\n2. Read it aloud\n3. Check the lead" },
    ],
  },
  {
    title: "Bird by Bird",
    author: "Anne Lamott",
    genre: "Essays & Craft",
    tags: ["writing", "humour"],
    isbn: "9780385480017",
    publishedYear: 1994,
    totalPages: 239,
    status: "WANT_TO_READ",
    shelves: [CRAFT],
    description: "Advice on writing, and on getting through a bad first draft.",
  },
  {
    title: "The Year of Magical Thinking",
    author: "Joan Didion",
    genre: "Memoir",
    tags: ["grief", "essays"],
    isbn: "9781400078431",
    publishedYear: 2005,
    totalPages: 227,
    currentPage: 227,
    status: "FINISHED",
    rating: 4,
    started: 7,
    finished: 3,
    shelves: [CRAFT],
    description: "Didion's account of the year after her husband's sudden death.",
  },
];

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env first.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY);
const dateAgo = (days?: number) =>
  days === undefined ? null : new Date(`${ago(days).toISOString().slice(0, 10)}T00:00:00Z`);

async function main() {
  const shelfId = new Map<string, string>();
  for (const s of shelves) {
    const row = await db.shelf.upsert({ where: { name: s.name }, create: s, update: {} });
    shelfId.set(s.name, row.id);
  }

  let added = 0;
  for (const { shelves: on = [], notes = [], started, finished, ...book } of books) {
    if (await db.book.findUnique({ where: { isbn: book.isbn } })) continue;
    const activity =
      finished !== undefined
        ? { type: "STATUS" as const, toStatus: "FINISHED" as const, toPage: book.totalPages, createdAt: ago(finished) }
        : book.status === "READING"
          ? {
              type: "PROGRESS" as const,
              fromPage: book.currentPage! - 24,
              toPage: book.currentPage,
              createdAt: ago(started! / 6),
            }
          : { type: "ADDED" as const, toStatus: book.status, createdAt: ago(started ?? 100) };
    await db.book.create({
      data: {
        ...book,
        sourceUrl: `https://openlibrary.org/isbn/${book.isbn}`,
        startedAt: dateAgo(started),
        finishedAt: dateAgo(finished),
        notes: { create: notes },
        shelves: { create: on.map((name) => ({ shelfId: shelfId.get(name)! })) },
        activities: { create: activity },
      },
    });
    added++;
  }
  console.log(`Seed finished: ${added} books added, ${books.length - added} already there.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
