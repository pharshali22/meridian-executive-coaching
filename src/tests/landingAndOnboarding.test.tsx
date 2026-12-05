// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import fs from 'fs';
import path from 'path';
import { AuthProvider } from '../contexts/AuthContext';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { LandingPage } from '../pages/public/LandingPage';

function renderLanding(initialPath = '/') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<div>Login View</div>} />
          <Route path="/register" element={<div>Register View</div>} />
          <Route path="/reset-password" element={<div>Reset View</div>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('LandingPage, ErrorBoundary, and Deployment Configuration', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('Simulated backend offline'))),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders the landing page independently of backend availability with required hero headline and links', () => {
    renderLanding();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Lead with clarity\. Navigate complexity\. Build lasting impact\./i,
      }),
    ).toBeTruthy();

    expect(screen.getAllByText('Coaching Areas').length).toBeGreaterThan(0);
    expect(screen.getAllByText('How It Works').length).toBeGreaterThan(0);
    expect(screen.getAllByText("Who It's For").length).toBeGreaterThan(0);
    expect(screen.getAllByText('FAQs').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /Sign In/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /Get Started/i }).length).toBeGreaterThan(0);

    expect(screen.getByRole('heading', { name: 'Leadership Psychology' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Board Navigation' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Conflict Management' })).toBeTruthy();
  });

  it('toggles the mobile navigation hamburger menu cleanly', () => {
    renderLanding();

    const menuButton = screen.getByRole('button', { name: /Open navigation menu/i });
    expect(menuButton.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(menuButton);
    expect(menuButton.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById('mobile-nav-drawer')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Close navigation menu/i }));
    expect(document.getElementById('mobile-nav-drawer')).toBeNull();
  });

  it('switches interactive workspace preview tabs and toggles FAQ accordion items', () => {
    renderLanding();

    fireEvent.click(screen.getByRole('button', { name: /Transparent Coach Matching & Booking/i }));
    expect(screen.getByText('Matched Executive Coach Directory')).toBeTruthy();
    expect(screen.getByText('Dr. Elena Vance')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Sessions, Modules & Goal Tracking/i }));
    expect(screen.getByText('Sessions, Modules & Goal Execution')).toBeTruthy();

    const secondFaqButton = screen.getByRole('button', {
      name: /How are coaches approved and matched with founders\?/i,
    });
    expect(secondFaqButton.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(secondFaqButton);
    expect(secondFaqButton.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen.getByText(/Every coach submits their qualifications, executive experience/i),
    ).toBeTruthy();
  });

  it('catches rendering errors in ErrorBoundary and renders reload recovery controls', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    function BrokenComponent(): React.ReactElement {
      throw new Error('Synthetic render failure');
    }

    render(
      <ErrorBoundary>
        <BrokenComponent />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Unable to display this view')).toBeTruthy();
    expect(screen.getByText('Synthetic render failure')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Reload Page/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Return Home/i })).toBeTruthy();

    consoleSpy.mockRestore();
  });

  it('has valid vercel.json with Render API proxy rewrite and .npmrc legacy-peer-deps', () => {
    const rootDir = path.resolve(__dirname, '../..');
    const vercelRaw = fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8');
    expect(vercelRaw.charCodeAt(0)).not.toBe(0xfeff);

    const parsed = JSON.parse(vercelRaw) as {
      rewrites: Array<{ source: string; destination: string }>;
    };
    expect(parsed.rewrites).toEqual([
      {
        source: '/api/:path*',
        destination: 'https://meridian-executive-coaching.onrender.com/api/:path*',
      },
      {
        source: '/(.*)',
        destination: '/index.html',
      },
    ]);

    const npmrcRaw = fs.readFileSync(path.join(rootDir, '.npmrc'), 'utf8');
    expect(npmrcRaw).toContain('legacy-peer-deps=true');
  });
});
