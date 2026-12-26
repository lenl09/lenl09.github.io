declare module 'astro:content' {
	interface Render {
		'.mdx': Promise<{
			Content: import('astro').MarkdownInstance<{}>['Content'];
			headings: import('astro').MarkdownHeading[];
			remarkPluginFrontmatter: Record<string, any>;
		}>;
	}
}

declare module 'astro:content' {
	interface Render {
		'.md': Promise<{
			Content: import('astro').MarkdownInstance<{}>['Content'];
			headings: import('astro').MarkdownHeading[];
			remarkPluginFrontmatter: Record<string, any>;
		}>;
	}
}

declare module 'astro:content' {
	type Flatten<T> = T extends { [K: string]: infer U } ? U : never;

	export type CollectionKey = keyof AnyEntryMap;
	export type CollectionEntry<C extends CollectionKey> = Flatten<AnyEntryMap[C]>;

	export type ContentCollectionKey = keyof ContentEntryMap;
	export type DataCollectionKey = keyof DataEntryMap;

	type AllValuesOf<T> = T extends any ? T[keyof T] : never;
	type ValidContentEntrySlug<C extends keyof ContentEntryMap> = AllValuesOf<
		ContentEntryMap[C]
	>['slug'];

	export function getEntryBySlug<
		C extends keyof ContentEntryMap,
		E extends ValidContentEntrySlug<C> | (string & {}),
	>(
		collection: C,
		// Note that this has to accept a regular string too, for SSR
		entrySlug: E
	): E extends ValidContentEntrySlug<C>
		? Promise<CollectionEntry<C>>
		: Promise<CollectionEntry<C> | undefined>;

	export function getDataEntryById<C extends keyof DataEntryMap, E extends keyof DataEntryMap[C]>(
		collection: C,
		entryId: E
	): Promise<CollectionEntry<C>>;

	export function getCollection<C extends keyof AnyEntryMap, E extends CollectionEntry<C>>(
		collection: C,
		filter?: (entry: CollectionEntry<C>) => entry is E
	): Promise<E[]>;
	export function getCollection<C extends keyof AnyEntryMap>(
		collection: C,
		filter?: (entry: CollectionEntry<C>) => unknown
	): Promise<CollectionEntry<C>[]>;

	export function getEntry<
		C extends keyof ContentEntryMap,
		E extends ValidContentEntrySlug<C> | (string & {}),
	>(entry: {
		collection: C;
		slug: E;
	}): E extends ValidContentEntrySlug<C>
		? Promise<CollectionEntry<C>>
		: Promise<CollectionEntry<C> | undefined>;
	export function getEntry<
		C extends keyof DataEntryMap,
		E extends keyof DataEntryMap[C] | (string & {}),
	>(entry: {
		collection: C;
		id: E;
	}): E extends keyof DataEntryMap[C]
		? Promise<DataEntryMap[C][E]>
		: Promise<CollectionEntry<C> | undefined>;
	export function getEntry<
		C extends keyof ContentEntryMap,
		E extends ValidContentEntrySlug<C> | (string & {}),
	>(
		collection: C,
		slug: E
	): E extends ValidContentEntrySlug<C>
		? Promise<CollectionEntry<C>>
		: Promise<CollectionEntry<C> | undefined>;
	export function getEntry<
		C extends keyof DataEntryMap,
		E extends keyof DataEntryMap[C] | (string & {}),
	>(
		collection: C,
		id: E
	): E extends keyof DataEntryMap[C]
		? Promise<DataEntryMap[C][E]>
		: Promise<CollectionEntry<C> | undefined>;

	/** Resolve an array of entry references from the same collection */
	export function getEntries<C extends keyof ContentEntryMap>(
		entries: {
			collection: C;
			slug: ValidContentEntrySlug<C>;
		}[]
	): Promise<CollectionEntry<C>[]>;
	export function getEntries<C extends keyof DataEntryMap>(
		entries: {
			collection: C;
			id: keyof DataEntryMap[C];
		}[]
	): Promise<CollectionEntry<C>[]>;

	export function reference<C extends keyof AnyEntryMap>(
		collection: C
	): import('astro/zod').ZodEffects<
		import('astro/zod').ZodString,
		C extends keyof ContentEntryMap
			? {
					collection: C;
					slug: ValidContentEntrySlug<C>;
				}
			: {
					collection: C;
					id: keyof DataEntryMap[C];
				}
	>;
	// Allow generic `string` to avoid excessive type errors in the config
	// if `dev` is not running to update as you edit.
	// Invalid collection names will be caught at build time.
	export function reference<C extends string>(
		collection: C
	): import('astro/zod').ZodEffects<import('astro/zod').ZodString, never>;

	type ReturnTypeOrOriginal<T> = T extends (...args: any[]) => infer R ? R : T;
	type InferEntrySchema<C extends keyof AnyEntryMap> = import('astro/zod').infer<
		ReturnTypeOrOriginal<Required<ContentConfig['collections'][C]>['schema']>
	>;

	type ContentEntryMap = {
		"blog": {
"gaussian-shader.md": {
	id: "gaussian-shader.md";
  slug: "gaussian-shader";
  body: string;
  collection: "blog";
  data: InferEntrySchema<"blog">
} & { render(): Render[".md"] };
"raytracing.md": {
	id: "raytracing.md";
  slug: "raytracing";
  body: string;
  collection: "blog";
  data: InferEntrySchema<"blog">
} & { render(): Render[".md"] };
};
"cv": {
"awards.md": {
	id: "awards.md";
  slug: "awards";
  body: string;
  collection: "cv";
  data: InferEntrySchema<"cv">
} & { render(): Render[".md"] };
"education.md": {
	id: "education.md";
  slug: "education";
  body: string;
  collection: "cv";
  data: InferEntrySchema<"cv">
} & { render(): Render[".md"] };
"intro.md": {
	id: "intro.md";
  slug: "intro";
  body: string;
  collection: "cv";
  data: InferEntrySchema<"cv">
} & { render(): Render[".md"] };
"research.md": {
	id: "research.md";
  slug: "research";
  body: string;
  collection: "cv";
  data: InferEntrySchema<"cv">
} & { render(): Render[".md"] };
"work.md": {
	id: "work.md";
  slug: "work";
  body: string;
  collection: "cv";
  data: InferEntrySchema<"cv">
} & { render(): Render[".md"] };
};
"folders": {
"games.md": {
	id: "games.md";
  slug: "games";
  body: string;
  collection: "folders";
  data: InferEntrySchema<"folders">
} & { render(): Render[".md"] };
"misc.md": {
	id: "misc.md";
  slug: "misc";
  body: string;
  collection: "folders";
  data: InferEntrySchema<"folders">
} & { render(): Render[".md"] };
"music.md": {
	id: "music.md";
  slug: "music";
  body: string;
  collection: "folders";
  data: InferEntrySchema<"folders">
} & { render(): Render[".md"] };
"outdoors.md": {
	id: "outdoors.md";
  slug: "outdoors";
  body: string;
  collection: "folders";
  data: InferEntrySchema<"folders">
} & { render(): Render[".md"] };
"pets.md": {
	id: "pets.md";
  slug: "pets";
  body: string;
  collection: "folders";
  data: InferEntrySchema<"folders">
} & { render(): Render[".md"] };
"photography.md": {
	id: "photography.md";
  slug: "photography";
  body: string;
  collection: "folders";
  data: InferEntrySchema<"folders">
} & { render(): Render[".md"] };
"projects.md": {
	id: "projects.md";
  slug: "projects";
  body: string;
  collection: "folders";
  data: InferEntrySchema<"folders">
} & { render(): Render[".md"] };
"reading.md": {
	id: "reading.md";
  slug: "reading";
  body: string;
  collection: "folders";
  data: InferEntrySchema<"folders">
} & { render(): Render[".md"] };
};
"interests": {
"academic.md": {
	id: "academic.md";
  slug: "academic";
  body: string;
  collection: "interests";
  data: InferEntrySchema<"interests">
} & { render(): Render[".md"] };
"other.md": {
	id: "other.md";
  slug: "other";
  body: string;
  collection: "interests";
  data: InferEntrySchema<"interests">
} & { render(): Render[".md"] };
};
"pages": {
"blog.md": {
	id: "blog.md";
  slug: "blog";
  body: string;
  collection: "pages";
  data: InferEntrySchema<"pages">
} & { render(): Render[".md"] };
"notice.md": {
	id: "notice.md";
  slug: "notice";
  body: string;
  collection: "pages";
  data: InferEntrySchema<"pages">
} & { render(): Render[".md"] };
};
"profile": {
"len.md": {
	id: "len.md";
  slug: "len";
  body: string;
  collection: "profile";
  data: InferEntrySchema<"profile">
} & { render(): Render[".md"] };
};
"publications": {
"aires.md": {
	id: "aires.md";
  slug: "aires";
  body: string;
  collection: "publications";
  data: InferEntrySchema<"publications">
} & { render(): Render[".md"] };
"federated-learning.md": {
	id: "federated-learning.md";
  slug: "federated-learning";
  body: string;
  collection: "publications";
  data: InferEntrySchema<"publications">
} & { render(): Render[".md"] };
"free-echo.md": {
	id: "free-echo.md";
  slug: "free-echo";
  body: string;
  collection: "publications";
  data: InferEntrySchema<"publications">
} & { render(): Render[".md"] };
"perovskite.md": {
	id: "perovskite.md";
  slug: "perovskite";
  body: string;
  collection: "publications";
  data: InferEntrySchema<"publications">
} & { render(): Render[".md"] };
"radjax.md": {
	id: "radjax.md";
  slug: "radjax";
  body: string;
  collection: "publications";
  data: InferEntrySchema<"publications">
} & { render(): Render[".md"] };
};
"store": {
"item1.md": {
	id: "item1.md";
  slug: "item1";
  body: string;
  collection: "store";
  data: InferEntrySchema<"store">
} & { render(): Render[".md"] };
"item2.md": {
	id: "item2.md";
  slug: "item2";
  body: string;
  collection: "store";
  data: InferEntrySchema<"store">
} & { render(): Render[".md"] };
"item3.md": {
	id: "item3.md";
  slug: "item3";
  body: string;
  collection: "store";
  data: InferEntrySchema<"store">
} & { render(): Render[".md"] };
};
"teaching": {
"ray-optics.md": {
	id: "ray-optics.md";
  slug: "ray-optics";
  body: string;
  collection: "teaching";
  data: InferEntrySchema<"teaching">
} & { render(): Render[".md"] };
"visualization.md": {
	id: "visualization.md";
  slug: "visualization";
  body: string;
  collection: "teaching";
  data: InferEntrySchema<"teaching">
} & { render(): Render[".md"] };
"web-api.md": {
	id: "web-api.md";
  slug: "web-api";
  body: string;
  collection: "teaching";
  data: InferEntrySchema<"teaching">
} & { render(): Render[".md"] };
};
"updates": {
"2024-05-01-perovskite.md": {
	id: "2024-05-01-perovskite.md";
  slug: "2024-05-01-perovskite";
  body: string;
  collection: "updates";
  data: InferEntrySchema<"updates">
} & { render(): Render[".md"] };
"2024-05-30-federated-learning.md": {
	id: "2024-05-30-federated-learning.md";
  slug: "2024-05-30-federated-learning";
  body: string;
  collection: "updates";
  data: InferEntrySchema<"updates">
} & { render(): Render[".md"] };
"2024-06-17-miccai.md": {
	id: "2024-06-17-miccai.md";
  slug: "2024-06-17-miccai";
  body: string;
  collection: "updates";
  data: InferEntrySchema<"updates">
} & { render(): Render[".md"] };
"2024-08-25-toronto.md": {
	id: "2024-08-25-toronto.md";
  slug: "2024-08-25-toronto";
  body: string;
  collection: "updates";
  data: InferEntrySchema<"updates">
} & { render(): Render[".md"] };
"2025-09-04-aires.md": {
	id: "2025-09-04-aires.md";
  slug: "2025-09-04-aires";
  body: string;
  collection: "updates";
  data: InferEntrySchema<"updates">
} & { render(): Render[".md"] };
"2026-11-10-radjax.md": {
	id: "2026-11-10-radjax.md";
  slug: "2026-11-10-radjax";
  body: string;
  collection: "updates";
  data: InferEntrySchema<"updates">
} & { render(): Render[".md"] };
};

	};

	type DataEntryMap = {
		"photography": {
"gallery": {
	id: "gallery";
  collection: "photography";
  data: InferEntrySchema<"photography">
};
};

	};

	type AnyEntryMap = ContentEntryMap & DataEntryMap;

	export type ContentConfig = typeof import("./../src/content/config.js");
}
