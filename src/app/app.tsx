import { WorldcupReviewPage } from '../features/worldcup/review-page';
import { Link, Route, Routes } from 'react-router';
import { DesignSystemPage } from './design-system-page';
import { ExplorationPage } from '../features/map-exploration/exploration-page';
import { LiveExplorationPage } from '../features/map-exploration/live-page';
import { MapStatusCard } from '../features/map-status/map-status-card';
import { ShellPage } from './shell-page';

export function App() {
  const liveMap = <LiveExplorationPage mapStatusRenderer={MapStatusCard} />;
  return (
    <Routes>
      <Route path="/" element={liveMap} />
      <Route path="/map-exploration" element={liveMap} />
      <Route path="/map-exploration/fixtures" element={<ExplorationPage />} />
      <Route path="/worldcup" element={<WorldcupReviewPage />} />
      <Route path="/app-shell" element={<ShellPage review />} />
      <Route path="/design-system" element={<DesignSystemPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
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
