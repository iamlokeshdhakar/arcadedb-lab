import { NextResponse, type NextRequest } from "next/server";
import { isReleased, showsCountdown } from "@/lib/release";

/** Shows the countdown in place of the lab until it opens. It asks the clock each time, so nobody has to deploy. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const closed = showsCountdown(request.headers.get("host") ?? "", Date.now());
  const at = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    return url;
  };
  if (closed && pathname === "/") {
    const response = NextResponse.rewrite(at("/launch"));
    response.headers.set("cache-control", "no-store");
    return response;
  }
  // The countdown itself gets through until the release, or the address "/" would lead to itself.
  const wrong = pathname === "/launch" ? isReleased(Date.now()) : closed;
  // A temporary redirect, so that browsers and search engines come back for the page itself.
  if (wrong) return NextResponse.redirect(at("/"), 307);
  return NextResponse.next();
}

/** Pages and data of the lab. Pictures, icons, the privacy page and the scripts of Vercel stay reachable. */
export const config = {
  matcher: [
    "/",
    "/launch",
    "/learn/:path*",
    "/labs/:path*",
    "/architecture/:path*",
    "/source/:path*",
    "/reference/:path*",
    "/versions/:path*",
    "/search-index.json",
    "/api/:path*",
  ],
};
