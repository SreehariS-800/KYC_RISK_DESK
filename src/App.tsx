// The frame around every screen: the permanent demo banner, the top bar,
// and the list of pages (routes).

import { useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { resetDemo, useStore } from './storage/store.ts';
import { Button } from './ui/kit.tsx';
import { Landing } from './pages/Landing.tsx';
import { Queue } from './pages/agent/Queue.tsx';
import { CasePage } from './pages/agent/CasePage.tsx';
import { PortfolioDashboard, RulesPage } from './pages/risk/RiskPages.tsx';
import { ApplyForm } from './pages/merchant/ApplyForm.tsx';
import { MerchantDashboard, MerchantHome, Submitted } from './pages/merchant/MerchantPages.tsx';

export const BANNER_TEXT =
  'Demo. Synthetic data only. Do not enter real PAN, Aadhaar or bank details. Nothing leaves your browser.';

function Banner() {
  return (
    <div role="note" className="bg-wait-soft px-4 py-1.5 text-center text-[13px] font-semibold text-wait">
      {BANNER_TEXT}
    </div>
  );
}

function TopBar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [resetting, setResetting] = useState(false);
  // The agent desk and risk pages get a dark bar, the merchant side a light one,
  // so it is always clear which side of the desk you are on.
  const backOffice = pathname.startsWith('/agent') || pathname.startsWith('/risk');
  const bar = backOffice ? 'bg-ink text-white border-ink' : 'bg-sheet text-ink border-line';
  const tab = (active: boolean) =>
    `rounded-md px-3 py-1.5 text-sm font-semibold ${
      active
        ? backOffice ? 'bg-white text-ink' : 'bg-stamp text-white'
        : backOffice ? 'text-white/80 hover:bg-white/10' : 'text-ink-soft hover:bg-paper'
    }`;

  async function reset() {
    if (!window.confirm('Reset the demo? Every case goes back to the starting sample data.')) return;
    setResetting(true);
    navigate('/');
    await resetDemo();
    setResetting(false);
  }

  return (
    <header className={`border-b ${bar}`}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5">
        <Link to="/" className="text-lg font-extrabold tracking-tight">
          KYC Desk <span className={backOffice ? 'font-medium text-white/60' : 'font-medium text-ink-soft'}>demo</span>
        </Link>
        <nav aria-label="Switch side" className="flex flex-wrap gap-1">
          <NavLink to="/merchant" className={({ isActive }) => tab(isActive)}>Merchant</NavLink>
          <NavLink to="/agent" className={({ isActive }) => tab(isActive)}>Agent desk</NavLink>
          <NavLink to="/risk" className={({ isActive }) => tab(isActive)}>Risk dashboard</NavLink>
        </nav>
        <span className={`ml-auto text-[13px] ${backOffice ? 'text-white/60' : 'text-ink-soft'}`}>
          {pathname === '/' ? '' : backOffice ? 'You are the onboarding agent' : 'You are the merchant'}
        </span>
        <button
          type="button"
          onClick={reset}
          disabled={resetting}
          className={`rounded-md border px-2.5 py-1 text-[13px] font-semibold ${
            backOffice ? 'border-white/30 text-white hover:bg-white/10' : 'border-line text-ink hover:bg-paper'
          }`}
        >
          {resetting ? 'Resetting…' : 'Reset demo data'}
        </button>
      </div>
    </header>
  );
}

function Soon({ name }: { name: string }) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-sheet p-10 text-center text-ink-soft">
      {name} is being built in a later phase.
      <div className="mt-4">
        <Link to="/"><Button>Back to start</Button></Link>
      </div>
    </div>
  );
}

export function App() {
  const { ready } = useStore();
  return (
    <div className="min-h-screen">
      <Banner />
      <TopBar />
      <main className="mx-auto max-w-6xl px-4 py-6">
        {!ready ? (
          <p className="py-20 text-center text-ink-soft">Preparing the sample cases…</p>
        ) : (
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/merchant" element={<MerchantHome />} />
            <Route path="/merchant/apply/:id" element={<ApplyForm />} />
            <Route path="/merchant/submitted/:id" element={<Submitted />} />
            <Route path="/merchant/case/:id" element={<MerchantDashboard />} />
            <Route path="/agent" element={<Queue />} />
            <Route path="/agent/case/:id" element={<CasePage />} />
            <Route path="/risk" element={<PortfolioDashboard />} />
            <Route path="/risk/rules" element={<RulesPage />} />
            <Route path="*" element={<Soon name="This page" />} />
          </Routes>
        )}
      </main>
    </div>
  );
}
