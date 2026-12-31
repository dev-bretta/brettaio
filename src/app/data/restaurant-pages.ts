import { jimbosPub } from './restaurants/jimbos-pub';
import { scoresOriginalSportsGrill } from './restaurants/scores-original-sports-grill';

export const restaurantPages = new Map(
  [jimbosPub, scoresOriginalSportsGrill].map(page => [page.slug, page]),
);
