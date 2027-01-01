import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { defineCollection } from 'astro:content';

const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use a quoted YYYY-MM value');

const experience = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/experience' }),
  schema: z
    .object({
      company: z.string().min(1),
      url: z.url().optional(),
      location: z.string().optional(),
      /** A part-time job stands below the main one, also when it started later. */
      partTime: z.boolean().default(false),
      /** One or two sentences for the career axis on the home page. */
      summary: z.string().min(1).max(260),
      /** What changed because of the work. One sentence, shown before the list of tasks. */
      effect: z.string().min(1).max(200).optional(),
      roles: z
        .array(
          z
            .object({
              title: z.string().min(1),
              /** Short name of a promotion, written on its bar. */
              level: z.string().max(12).optional(),
              start: yearMonth,
              end: yearMonth.optional(),
            })
            .strict()
            .refine((role) => !role.end || role.end >= role.start, 'Role ends before it starts'),
        )
        .min(1),
      highlights: z
        .array(
          z
            .object({
              text: z.string().min(1),
              /** File name of the case study that tells the whole story. */
              caseStudy: z.string().optional(),
            })
            .strict(),
        )
        .min(1),
    })
    .strict(),
});

const caseStudies = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/case-studies' }),
  schema: z
    .object({
      title: z.string().min(1),
      summary: z.string().min(1).max(200),
      published: z.coerce.date(),
      /** What the work was for, for example "Public medical API". */
      product: z.string().min(1),
      role: z.string().min(1),
      stack: z.array(z.string().min(1)).min(1),
      /** One measured outcome for the card. Leave it out when there is no number that may be public. */
      result: z
        .object({ value: z.string().min(1).max(20), label: z.string().min(1).max(60) })
        .strict()
        .optional(),
      draft: z.boolean(),
      // Set to true only after checking the text, diagrams and images for employer data.
      confidentialityReviewed: z.boolean(),
    })
    .strict(),
});

export const collections = { experience, caseStudies };
