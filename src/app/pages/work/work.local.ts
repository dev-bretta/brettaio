import { published } from './work.public';
import type { Catalogue } from './work.types';

export const catalogue: Catalogue = {
  ...published,
  publication: 'review',
};
