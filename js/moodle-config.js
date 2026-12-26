/**
 * moodle-config.js — where each Gallery project lives in the project
 * library (Moodle, behind the Cloudflare Worker: moodle/README.md).
 *
 * slug (data-course on a Gallery "Read more" or a Library book) → Moodle course id. The ids are
 * the ones moodle/cli/seed_projects.php prints after it creates the
 * courses; re-run it on the live site and paste its output here.
 * null: no course yet. That project's "Read more" then opens the catalogue
 * and the console names the slug, rather than linking to a course that
 * does not exist.
 */
export const MOODLE = {
  base: 'https://projects.bloomymarsh.workers.dev/projects/',
  courses: {
    interstice: 2,
    'sign-your-name': 3,
    'pony-park': 4,
    'memory-tree': 5,
    'carbon-catchers': 6,
    'cennamo-interview': 7,
    // Library of Curiosity (the Interstice paper is the Interstice course, 2)
    'asean-digital-safety': 9,
    'klub-generasi-maju': 10,
    'geng-tot-stem': 15, // merged into Generation Girl
    'whats-in-a-footprint': 12,
    'vr-ai-language-learning': 13,
    'generation-girl-curriculum': 15,
  },
};

/** The course page for a slug, or null when it has no course. */
export function courseUrl(slug) {
  const id = MOODLE.courses[slug];
  return Number.isInteger(id) ? `${MOODLE.base}course/view.php?id=${id}` : null;
}
