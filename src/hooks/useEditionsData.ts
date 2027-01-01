import { useCallback, useEffect, useState } from 'react';
import {
  areAllEditionsLoaded,
  EDITIONS,
  getLoadedArticles,
  getLoadedSketches,
  isEditionLoaded,
  loadAllEditions,
  loadEditionSketches,
  subscribeData,
} from '../data';

export function useEditionsData() {
  const [, setTick] = useState(0);

  useEffect(() => subscribeData(() => setTick((t) => t + 1)), []);

  const ensureEditionLoaded = useCallback((editionSlug: string) => {
    if (!isEditionLoaded(editionSlug)) {
      void loadEditionSketches(editionSlug);
    }
  }, []);

  const ensureAllLoaded = useCallback(() => {
    if (!areAllEditionsLoaded()) {
      void loadAllEditions();
    }
  }, []);

  return {
    editions: EDITIONS,
    sketches: getLoadedSketches(),
    articles: getLoadedArticles(),
    ensureEditionLoaded,
    ensureAllLoaded,
  };
}
