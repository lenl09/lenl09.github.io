import { getCollection, getEntry, type CollectionEntry } from "astro:content";
import createSlug from "./createSlug";

export async function getProfile() {
  const profile = await getEntry("profile", "len");
  if (!profile) throw new Error("Missing src/content/profile/len.md");
  return profile;
}

export async function getBlogIntro() {
  const intro = await getEntry("pages", "blog");
  if (!intro) throw new Error("Missing src/content/pages/blog.md");
  return intro;
}

type Section = "cv" | "interests" | "teaching" | "publications" | "updates" | "folders";
function byOrder(a: CollectionEntry<Section>, b: CollectionEntry<Section>) {
  return a.data.order - b.data.order || a.slug.localeCompare(b.slug);
}

// Resolve Markdown once per page, leaving presentation to the UI.
export async function sections<K extends Section>(collection: K) {
  const entries = await getCollection(collection) ?? [];
  entries.sort((a, b) => {
    if (a.collection === "updates" && b.collection === "updates") {
      return b.data.date.valueOf() - a.data.date.valueOf() || byOrder(a, b);
    }
    return byOrder(a, b);
  });
  return Promise.all(entries.map(async entry => ({
    ...entry,
    Content: (await entry.render()).Content,
  })));
}

export async function postsByDate() {
  const posts = await getCollection("blog") ?? [];
  return posts.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export function postUrl(post: CollectionEntry<"blog">) {
  return "/blog/" + createSlug(post.data.title, post.slug) + "/";
}

export const displayDate = (date: Date) =>
  date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .replace("Sept", "Sep");
