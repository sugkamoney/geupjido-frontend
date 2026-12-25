import { WorldcupReviewPage } from '../features/worldcup/review-page';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router';
import {
  hasWorldcupStart,
  withoutWorldcupStart,
} from '../features/worldcup/start-link';
import { DesignSystemPage } from './design-system-page';
import { ExplorationPage } from '../features/map-exploration/exploration-page';
import { LiveExplorationPage } from '../features/map-exploration/live-page';
import { MapStatusCard } from '../features/map-status/map-status-card';
import { ShellPage } from './shell-page';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LiveMapPage />} />
      <Route path="/map-exploration" element={<LiveMapPage />} />
      <Route path="/map-exploration/fixtures" element={<ExplorationPage />} />
      <Route path="/worldcup" element={<WorldcupReviewPage />} />
      <Route path="/app-shell" element={<ShellPage review />} />
      <Route path="/design-system" element={<DesignSystemPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

/** Takes the start value out of the address once the worldcup is open. */
function LiveMapPage() {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  return (
    <LiveExplorationPage
      mapStatusRenderer={MapStatusCard}
      startWorldcup={hasWorldcupStart(search)}
      onWorldcupStarted={() =>
        void navigate(
          { pathname, search: withoutWorldcupStart(search), hash },
          { replace: true },
        )
      }
    />
  );
}

function NotFoundPage() {
  return (
    <main className="page">
      <section className="message">
        <h1>페이지를 찾을 수 없어요</h1>
        <p>주소를 확인하거나 홈으로 돌아가 주세요.</p>
        <Link to="/">홈으로 돌아가기</Link>
      </section>
    </main>
  );
}
