import { z, defineCollection } from "astro:content";
const blogSchema = z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.string().optional(),
    heroImage: z.string().optional(),
    badge: z.string().optional(),
    tags: z.array(z.string()).refine(items => new Set(items).size === items.length, {
        message: 'tags must be unique',
    }).optional(),
});

const storeSchema = z.object({
    title: z.string(),
    description: z.string(),
    custom_link_label: z.string(),
    custom_link: z.string().optional(),
    updatedDate: z.coerce.date(),
    pricing: z.string().optional(),
    oldPricing: z.string().optional(),
    badge: z.string().optional(),
    checkoutUrl: z.string().optional(),
    heroImage: z.string().optional(),
});

export type BlogSchema = z.infer<typeof blogSchema>;
export type StoreSchema = z.infer<typeof storeSchema>;

const blogCollection = defineCollection({ schema: blogSchema });
const storeCollection = defineCollection({ schema: storeSchema });

const ordered = z.object({ order: z.number().default(100) });
const section = ordered.extend({ title: z.string() });
const resource = section.extend({ image: z.string().optional(), url: z.string().url().optional() });
const profileLink = z.object({ label: z.string(), url: z.string().url() });

export const collections = {
    blog: blogCollection,
    store: storeCollection,
    profile: defineCollection({ schema: z.object({
        name: z.string(),
        nickname: z.string(),
        nameTooltip: z.string(),
        position: z.string(),
        institution: z.string(),
        portrait: z.string(),
        email: z.string().email(),
        links: z.array(profileLink),
    }) }),
    pages: defineCollection({ schema: z.object({ title: z.string(), description: z.string() }) }),
    interests: defineCollection({ schema: section }),
    folders: defineCollection({ schema: section.extend({
        icon: z.string().default("folder"),
    }) }),
    photography: defineCollection({
        type: "data",
        schema: z.object({
            photos: z.array(z.object({
                id: z.string().regex(/^[a-z0-9-]+$/),
                width: z.number().positive(),
                height: z.number().positive(),
                originalSize: z.string().optional(),
                title: z.string(),
                caption: z.string().optional(),
                album: z.string().optional(),
                group: z.string().optional(),
                location: z.string().optional(),
                date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s => Number.isFinite(Date.parse(s))).optional(),
                camera: z.string().optional(),
                lens: z.string().optional(),
                exposure: z.string().optional(),
            })).min(1),
        }),
    }),
    cv: defineCollection({ schema: section }),
    updates: defineCollection({ schema: ordered.extend({ date: z.coerce.date() }) }),
    publications: defineCollection({ schema: resource.extend({
        venue: z.string(),
        authors: z.array(z.string()).min(1),
        highlight: z.string().optional(),
    }) }),
    teaching: defineCollection({ schema: resource.required({ url: true }).extend({
        imageAlt: z.string().optional(),
    }) }),
}
