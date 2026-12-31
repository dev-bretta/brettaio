import { catalogue } from './work.catalogue';
import type { Catalogue, Project } from './work.types';

const content: Catalogue = catalogue;
export const review = content.publication === 'review';
export const projects = content.projects.filter((p) => review || p.publication === 'approved');
export const projectFor = (id: string) => projects.find((p) => p.id === id);
export const workPath = (project?: Project) => (project ? '/work/' + project.id : '/work');
export const workPaths =
  content.loadComponent && projects.length ? ['/work', ...projects.map(workPath)] : [];
// Commercial controls are independent of the local gallery and analytics policy.
export const commercialEnabled = Boolean(workPaths.length && content.loadPricing);
export const galleryPaths = content.loadGallery ? ['review'] : [];
export const workRoutes = workPaths.map((path) => ({
  path: path.slice(1),
  data: { workPath: path },
  loadComponent: content.loadComponent,
}));
export const servicesFor = (project: Project) =>
  content.services.filter((s) => s.project === project.id);

export function selectedWork(path: string) {
  if (!workPaths.length) return;
  if (path === '/') return { path: '/work', label: 'Selected Work' };
  const link = content.services.find((s) => '/' + s.slug === path.replace(/\/$/, ''));
  const project = link && projectFor(link.project);
  return project && { path: workPath(project), label: project.label };
}
