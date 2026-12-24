import rss from "@astrojs/rss";
import { getBlogIntro, postsByDate, postUrl } from "../lib/content";

export async function GET({ site }) {
  const { data } = await getBlogIntro();
  const posts = await postsByDate();
  return rss({
    title: data.title,
    description: data.description,
    site,
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.pubDate,
      description: post.data.description,
      link: postUrl(post),
    })),
  });
}
