import { getCollection } from 'astro:content';

/** Jobs in reading order: current before past, the main job before a part-time one, then the newest. */
export async function getJobs() {
  const jobs = (await getCollection('experience')).map(({ id, data }) => {
    const roles = data.roles.toSorted((a, b) => b.start.localeCompare(a.start));
    return { id, data, roles, start: roles.at(-1)!.start, end: roles[0]!.end };
  });
  return jobs.sort(
    (a, b) =>
      Number(!!a.end) - Number(!!b.end) ||
      Number(a.data.partTime) - Number(b.data.partTime) ||
      b.start.localeCompare(a.start),
  );
}
