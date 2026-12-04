import config from "@/data/content-api.json";
import type { Page } from "@/graphql/cms/queries/page";
import type { MenuItem } from "@/graphql/cms/queries/menu";
import type { Post } from "@/graphql/cms/queries/post";

let session: { token: string; expiresAt: number } | undefined;
let pending: Promise<string> | undefined;
async function portalToken() {
  if (session && session.expiresAt > Date.now() + 30000) return session.token;
  if (!pending) pending = (async () => {
    const response = await fetch(`${config.coreUrl}/portal-auth/token`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: config.publishableKey }), signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`Content session HTTP ${response.status}`);
    const data = await response.json();
    if (!data.accessToken || data.portalId !== config.portalId) throw new Error("Invalid Content portal session");
    session = { token: data.accessToken, expiresAt: Date.now() + data.expiresIn * 1000 };
    return session.token;
  })().finally(() => { pending = undefined; });
  return pending;
}
export async function contentRead<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]));
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(`${config.portalUrl}/${path}?${query}`, {
      headers: { "x-portal-token": await portalToken() }, signal: AbortSignal.timeout(30000),
      // Static exports need a build snapshot; browsers always refresh live content.
      cache: typeof window === "undefined" ? "force-cache" : "no-store",
    });
    if (response.status === 401 && attempt === 0) { session = undefined; continue; }
    if (!response.ok) throw new Error(`Content ${path} HTTP ${response.status}`);
    return response.json();
  }
  throw new Error("Content session expired");
}
export type ContentPost = Omit<Post, "_id" | "clientPortalId" | "customFieldsData"> & {
  id: string; websiteId: string; customFieldsData: { field: string; value: unknown }[];
};
export function normalizePost(post: ContentPost): Post {
  // 4.0 limits titles to 1,000 characters; retain the two original long questions.
  const original = post.customFieldsData?.find(field => field.field === "migration__fullTitle")?.value;
  return { ...post, _id: post.id, clientPortalId: post.websiteId,
    title: typeof original === "string" && (post.title === original.slice(0, 1000) || post.title === `${original.slice(0, 997)}...`) ? original : post.title,
    customFieldsData: post.customFieldsData as unknown as Post["customFieldsData"],
  };
}
export async function fetchCmsSnapshot(language: string) {
  const [pages, menus] = await Promise.all([
    contentRead<(Page & { id: string; websiteId: string })[]>("pages", { language, perPage: 100 }),
    contentRead<(MenuItem & { id: string; openInNewTab: boolean })[]>("menus", { language }),
  ]);
  return {
    pages: pages.filter(page => page.status === "published").map(page => ({ ...page, _id: page.id, clientPortalId: page.websiteId })),
    menus: menus.map(menu => ({ ...menu, _id: menu.id, target: menu.openInNewTab ? "_blank" : "" })),
  };
}
