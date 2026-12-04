import type { Post } from "@/graphql/cms/queries/post";
import manifest from "@/data/learning-cms.json";
import { contentRead, normalizePost, type ContentPost } from "./content-api";
import type { LearningKind } from "./learning-content";

export function learningVariables(kind: LearningKind, subject: string, locale: string) {
  const category = (manifest.categories as Record<string, string>)[`${subject}:${locale}`];
  if (!category) throw new Error(`Unknown learning category: ${subject}:${locale}`);
  return { type: manifest.typeCodes[kind], categoryIds: category, sortField: "createdAt", sortDirection: "asc" };
}
type PostList = { posts: ContentPost[]; totalCount: number };
export async function fetchLearningPosts(kind: LearningKind, subject: string, locale: string) {
  const posts: Post[] = [];
  const ids = new Set<string>();
  for (let page = 1; ; page++) {
    const list = await contentRead<PostList>("posts", { ...learningVariables(kind, subject, locale), perPage: 100, page });
    if (!Array.isArray(list.posts) || !Number.isFinite(list.totalCount)) throw new Error("CMS returned no learning response");
    for (const post of list.posts) {
      if (ids.has(post.id)) throw new Error("CMS returned duplicate questions");
      ids.add(post.id); posts.push(normalizePost(post));
    }
    if (posts.length >= list.totalCount) break;
    if (!list.posts.length) throw new Error("CMS pagination did not advance");
  }
  return posts;
}
export async function fetchLearningCount(kind: LearningKind, subject: string, locale: string) {
  const list = await contentRead<PostList>("posts", { ...learningVariables(kind, subject, locale), perPage: 1 });
  if (!Number.isFinite(list.totalCount)) throw new Error("CMS count missing");
  return list.totalCount;
}
