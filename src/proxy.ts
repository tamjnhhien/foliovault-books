import { NextResponse, type NextRequest } from "next/server";

/** Optional password for the whole app, enabled by setting APP_PASSWORD. */
export async function proxy(request: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) return NextResponse.next();

  const [scheme, encoded] = (request.headers.get("authorization") ?? "").split(" ");
  if (scheme === "Basic" && encoded) {
    const given = decode(encoded);
    if (given !== null && (await sameSecret(given, password))) return NextResponse.next();
  }
  return new NextResponse("Password required.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="FolioVault", charset="UTF-8"' },
  });
}

function decode(encoded: string): string | null {
  try {
    const text = new TextDecoder().decode(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)));
    return text.slice(text.indexOf(":") + 1);
  } catch {
    return null;
  }
}

/** Compares digests, so timing says nothing about the password. */
async function sameSecret(a: string, b: string): Promise<boolean> {
  const digest = async (s: string) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|api/health$|manifest.json|icon|apple-icon).*)"],
};
