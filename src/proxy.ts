import { NextResponse, type NextRequest } from "next/server";

/**
 * Language: pages live under app/[lang]. A normal address (/rankings) is served from /en/… or
 * /es/… by the "lang" cookie (the EN / ES switch in the header), so links stay the same in both
 * languages. A shared /es/… or /en/… link sets the language and goes to the normal address.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const prefixed = /^\/(en|es)(?=\/|$)/.exec(pathname);
  if (prefixed) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    url.search = search;
    const res = NextResponse.redirect(url);
    res.cookies.set("lang", prefixed[1], { path: "/", maxAge: 31536000, sameSite: "lax" });
    return res;
  }
  const lang = request.cookies.get("lang")?.value === "es" ? "es" : "en";
  const url = request.nextUrl.clone();
  url.pathname = `/${lang}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // pages only: not the API, Next.js files, or files with an extension (icons, fonts, images)
  matcher: ["/((?!api/|_next/|.*\\.[a-zA-Z0-9]+$).*)"],
};
