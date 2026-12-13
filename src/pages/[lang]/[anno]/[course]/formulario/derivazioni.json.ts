/**
 * «Da dove viene» delle formule del corso: passi già resi (KaTeX) per id di formula. Le pagine del
 * formulario restano leggere (limite di peso per pagina) e scaricano questo file solo quando si
 * apre la prima derivazione.
 */
import type { APIRoute } from 'astro';
import { courseFormulas, coursePaths } from '../../../../../lib/course-pages';
import { texInlineHtml } from '../../../../../lib/inline-tex';
import { tr, type Lang } from '../../../../../i18n';

export const getStaticPaths = coursePaths;

export const GET: APIRoute = async ({ params, props }) => {
  const lang = params.lang as Lang;
  const courseId = (props as { course: { id: string } }).course.id;
  const out: Record<string, string[]> = {};
  for (const f of await courseFormulas(courseId)) {
    if (!f.derivation) continue;
    out[f.id] = tr(f.derivation, lang)
      .split(/\n\s*\n/)
      .map((x) => x.trim())
      .filter(Boolean)
      .map(texInlineHtml);
  }
  return new Response(JSON.stringify(out), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
