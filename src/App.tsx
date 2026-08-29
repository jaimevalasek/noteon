import { useEffect, useState } from 'react';
import { api } from './core/api';
import { navigate, routes, useRoute } from './core/router';
import { COPY } from './core/vocabulary';
import { useOpenNoteOn } from './core/store';
import { ToastProvider } from './ui/Toast';
import { LoadingSkeleton } from './ui/LoadingSkeleton';
import { ErrorBanner } from './ui/ErrorBanner';
import { NoteOnListPage } from './features/noteons/NoteOnListPage';
import { OutlinePage } from './features/outline/OutlinePage';
import type { NoteOnSummary } from '../shared/types';
import './ui/chrome.css';

/** Marca do produto: três níveis recuando, com o módulo em destaque. */
function NoteOnMark() {
  return (
    <svg width="26" height="24" viewBox="0 0 26 24" aria-hidden="true">
      <g strokeWidth="2.4" strokeLinecap="round">
        <line x1="2" y1="4" x2="20" y2="4" stroke="#E8BA52" />
        <line x1="7" y1="12" x2="24" y2="12" stroke="#8F8674" />
        <line x1="12" y1="20" x2="24" y2="20" stroke="#8F8674" />
      </g>
    </svg>
  );
}

function Topbar({ active }: { active: string }) {
  const noteon = useOpenNoteOn((state) => state.noteon);
  return (
    <div id="topbar">
      <button
        type="button"
        className="logo"
        onClick={() => navigate(routes.noteons())}
        aria-label={COPY.nav.noteons}
      >
        <NoteOnMark />
        <span className="wordmark">NoteOn</span>
      </button>
      <nav aria-label="Navegação do NoteOn">
        <button
          type="button"
          className={active === 'noteons' ? 'ativo' : undefined}
          onClick={() => navigate(routes.noteons())}
        >
          {COPY.noteons.heading}
        </button>
      </nav>
      {noteon ? (
        <div className="noteon-chip">
          aberto&nbsp; <b>{noteon.title}</b>
        </div>
      ) : null}
    </div>
  );
}

type BootState =
  | { phase: 'loading' }
  | { phase: 'ready' }
  | { phase: 'error'; error: unknown };

export function App() {
  const route = useRoute();
  const [boot, setBoot] = useState<BootState>({ phase: 'loading' });

  // Boot: sem hash o app abre no catálogo. Nenhum NoteOn é reaberto por conta
  // própria — a porta de entrada é a lista.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await api.get<{ noteons: NoteOnSummary[] }>('/api/noteons');
        if (cancelled) return;
        if (!window.location.hash) navigate(routes.noteons());
        setBoot({ phase: 'ready' });
      } catch (error) {
        if (!cancelled) setBoot({ phase: 'error', error });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (boot.phase === 'loading') {
    return (
      <ToastProvider>
        <main>
          <LoadingSkeleton />
        </main>
      </ToastProvider>
    );
  }

  if (boot.phase === 'error') {
    return (
      <ToastProvider>
        <main className="pagina">
          <ErrorBanner
            action="abrir o NoteOn"
            error={boot.error}
            onRetry={() => window.location.reload()}
          />
        </main>
      </ToastProvider>
    );
  }

  // Hash desconhecido cai no catálogo: nenhuma rota antiga abre tela nenhuma.
  const name = route?.name ?? 'noteons';

  return (
    <ToastProvider>
      <Topbar active={name} />
      <main>
        {name === 'noteon' && route?.arg ? (
          <OutlinePage noteonId={route.arg} />
        ) : (
          <NoteOnListPage />
        )}
      </main>
    </ToastProvider>
  );
}
