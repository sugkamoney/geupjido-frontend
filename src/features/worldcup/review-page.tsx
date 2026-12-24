import { useState } from 'react';
import { ExplorationPage } from '../map-exploration/exploration-page';
import { FIXTURE_SCENARIOS } from './fixture-api';
import { createFixtureWorldcupSource } from './source';
/** Isolated presentation scenarios, never product voting policies. */
export function WorldcupReviewPage() {
  const [source] = useState(() => {
    const value = new URLSearchParams(location.search).get('scenario');
    return createFixtureWorldcupSource(
      FIXTURE_SCENARIOS.find((scenario) => scenario === value),
    );
  });
  return <ExplorationPage worldcupSource={source} />;
}
