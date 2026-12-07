import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import PublicListing from './pages/PublicListing';
import { useAuth } from './auth/AuthProvider';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import UploadPublish from './pages/UploadPublish';
import CaptionGenerator from './pages/CaptionGenerator';
import AudienceTargeting from './pages/AudienceTargeting';
import CampaignCalendar from './pages/CampaignCalendar';
import Campaigns from './pages/Campaigns';
import CampaignDetail from './pages/CampaignDetail';
import Connections from './pages/Connections';
import Leads from './pages/Leads';
import Analytics from './pages/Analytics';
import Assistant from './pages/Assistant';
import Settings from './pages/Settings';
import { Spinner } from './components/ui';

export default function App() {
  const { user, loading } = useAuth();
  const loc = useLocation();
  // Public listing pages are open to anyone with the link, signed in or not.
  if (new URLSearchParams(window.location.search).get('l')) return <PublicListing />;
  if (loc.pathname.startsWith('/l/')) return <Routes><Route path="/l/:slug" element={<PublicListing />} /></Routes>;
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-navy-900"><Spinner label="Loading JLn AudAssist…" /></div>;
  if (!user) return <Login />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="publish" element={<UploadPublish />} />
        <Route path="publish/:campaignId" element={<UploadPublish />} />
        <Route path="captions" element={<CaptionGenerator />} />
        <Route path="audience" element={<AudienceTargeting />} />
        <Route path="calendar" element={<CampaignCalendar />} />
        <Route path="campaigns" element={<Campaigns />} />
        <Route path="campaigns/:id" element={<CampaignDetail />} />
        <Route path="connections" element={<Connections />} />
        <Route path="leads" element={<Leads />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
