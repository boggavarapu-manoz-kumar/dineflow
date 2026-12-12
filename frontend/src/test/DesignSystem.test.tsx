import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MotionConfig } from 'framer-motion';
import App from '@/App';

function renderHome() {
  return render(
    <MotionConfig reducedMotion="always">
      <App />
    </MotionConfig>
  );
}

describe('DineFlow Homepage (Phases 02–05)', () => {
  it('renders navigation, hero headline, cinematic video stage, and footer', async () => {
    renderHome();

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /Every table\. Every order\. One seamless experience\./i
    );
    expect(screen.getByText(/View 8-Scene Storyboard/i)).toBeInTheDocument();
    expect(
      await screen.findByText(/Give every table a better way to/i, {}, { timeout: 4000 })
    ).toBeInTheDocument();
  });

  it('switches interactively across the 4 workflow steps', async () => {
    renderHome();

    const step2 = await screen.findByRole('button', { name: /Explore the digital menu/i }, { timeout: 4000 });
    fireEvent.click(step2);
    expect(step2).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches interactively across Product Showcase tabs', async () => {
    renderHome();

    const kitchenTab = await screen.findByRole('tab', { name: /Kitchen Operations/i }, { timeout: 4000 });
    fireEvent.click(kitchenTab);
    expect(kitchenTab).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText(/High-contrast digital tickets built for busy pass/i)).toBeInTheDocument();
  });

  it('opens the 8-scene product film storyboard on demand', () => {
    renderHome();

    fireEvent.click(screen.getByText(/View 8-Scene Storyboard/i));
    expect(screen.getByRole('region', { name: /8-scene product film storyboard/i })).toBeInTheDocument();
    expect(screen.getByText(/Scene 01 — The restaurant experience/i)).toBeInTheDocument();
  });

  it('opens and closes the Cinema Video Modal via button and Escape key', async () => {
    renderHome();

    fireEvent.click(screen.getByRole('button', { name: /Watch Film/i }));
    expect(await screen.findByRole('dialog', { name: /DineFlow product walkthrough film/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /DineFlow product walkthrough film/i })).not.toBeInTheDocument();
    });
  });

  it('toggles the responsive mobile navigation drawer cleanly', async () => {
    renderHome();

    const toggle = screen.getByRole('button', { name: /Open navigation menu/i });
    fireEvent.click(toggle);
    expect(screen.getByRole('navigation', { name: /Mobile navigation/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('navigation', { name: /Mobile navigation/i })).not.toBeInTheDocument();
    });
  });
});
