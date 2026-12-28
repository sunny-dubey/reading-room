import { defineCollection, z } from 'astro:content';
import { file } from 'astro/loaders';

// RSS/Atom feeds read on the Reading tab.
const feeds = defineCollection({
    loader: file('./src/content/feeds.yaml'),
    schema: z.object({
        title: z.string(),
        url: z.string().url(),
        site: z.string().url().optional(),
        category: z.string().default('other'),
        limit: z.number().int().positive().default(8),
        maxAgeDays: z.number().int().positive().default(45),
        weight: z.number().min(-2).max(2).default(0), // ranking nudge for this source (depth/quality)
        onlyTags: z.array(z.string()).optional(),   // keep only items whose own <category> tags include one of these
        skipTitles: z.string().optional(),          // regex (case-insensitive): drop items whose title matches
        bigtech: z.boolean().default(false),        // a big tech company's engineering blog (the Big tech section)
        essays: z.boolean().default(false),         // an essayist: posts go to Thoughts (unless they're a how-to, paper or postmortem)
    }),
});

// The Canon: foundational reads per learning track.
const canon = defineCollection({
    loader: file('./src/content/canon.yaml'),
    schema: z.object({
        track: z.enum(['systems', 'backend', 'swe', 'ai-eng', 'ml', 'security', 'hft', 'quant', 'macro', 'math', 'postmortems']),
        title: z.string(),
        author: z.string(),
        url: z.string().url(),
        kind: z.enum(['paper', 'article', 'book', 'video', 'course', 'docs']),
        minutes: z.number().int().positive(),
        why: z.string(),
        // Chapters or sittings of a long work, in reading order.
        parts: z.array(z.object({ title: z.string(), minutes: z.number().int().positive(), url: z.string().url().optional() })).optional(),
    }),
});

// The Roadmap: areas and topics to learn; articles are matched to topics at build time.
const roadmap = defineCollection({
    loader: file('./src/content/roadmap.yaml'),
    schema: z.object({
        n: z.number().int(),
        title: z.string(),
        track: z.string(),
        why: z.string(),
        topics: z.array(z.object({
            id: z.string(),
            name: z.string(),
            group: z.string().optional(),
            why: z.string().optional(),
            about: z.string().optional(),
            // Smaller topics folded into this one: their ids still work for ticks and deep links.
            merged: z.array(z.object({ id: z.string(), name: z.string() })).default([]),
            // The hand-picked first read, and the Canon reads that belong here.
            start: z.object({ title: z.string(), source: z.string(), url: z.string().url(), minutes: z.number().int().positive().optional(), kind: z.enum(['video', 'podcast', 'course', 'game']).optional() }).optional(),
            canon: z.array(z.string()).default([]),
        })),
    }),
});

// The home page's goals: a short path each (skills in order, a puzzle, something to build).
const paths = defineCollection({
    loader: file('./src/content/paths.yaml'),
    schema: z.object({
        title: z.string(), goal: z.string(), promise: z.string(),
        steps: z.array(z.object({ topic: z.string(), read: z.string().optional(), why: z.string() })).min(6).max(10),
        puzzle: z.string(),
        build: z.object({ title: z.string(), task: z.string(), done: z.string(), hours: z.number().positive() }),
    }),
});

export const collections = { feeds, canon, roadmap, paths };
