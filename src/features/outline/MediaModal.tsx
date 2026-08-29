import { useEffect, useRef, useState } from 'react';
import { COPY } from '../../core/vocabulary';
import { Modal } from '../../ui/Modal';
import { resolveVideoSource } from '../media/videoSource';
import './mediaModal.css';

interface MediaModalProps {
  mediaUrl: string;
  /** Nome da linha dona da mídia — é ele que o erro nomeia. */
  lineName: string;
  onClose(): void;
}

/**
 * Um site que recusa ser exibido em quadro (`X-Frame-Options`,
 * `frame-ancestors`) não dispara `error` no `<iframe>`: o browser simplesmente
 * não pinta nada. Por isso o quadro tem um vigia de carregamento, e a saída
 * para nova janela fica sempre visível em origem web.
 */
const LOAD_WATCHDOG_MS = 2500;

export function MediaModal({ mediaUrl, lineName, onClose }: MediaModalProps) {
  const source = resolveVideoSource(mediaUrl);
  const [failed, setFailed] = useState(false);
  const loaded = useRef(false);

  const framed = source.kind === 'youtube' || source.kind === 'web';

  useEffect(() => {
    if (!framed) return;
    const timer = window.setTimeout(() => {
      if (!loaded.current) setFailed(true);
    }, LOAD_WATCHDOG_MS);
    return () => window.clearTimeout(timer);
  }, [framed, mediaUrl]);

  const externalUrl = source.kind === 'youtube' || source.kind === 'web' ? mediaUrl : null;

  return (
    <Modal
      title={lineName}
      onDismiss={onClose}
      actions={[{ label: COPY.common.close, intent: 'ghost' }]}
    >
      <div className="quadro-midia" data-testid="quadro-midia">
        {source.kind === 'unknown' || failed ? (
          <div className="erro-midia" role="alert" data-testid="erro-midia">
            {source.kind === 'unknown'
              ? COPY.outline.mediaUnknown(lineName)
              : COPY.outline.mediaBlocked(lineName)}
          </div>
        ) : source.kind === 'local' ? (
          // Arquivo da pasta de mídia do app: vídeo nativo, sem filtro por cima.
          <video
            className="midia-real"
            data-testid="midia-video"
            src={source.url}
            controls
            autoPlay
            playsInline
            onError={() => setFailed(true)}
          />
        ) : (
          <iframe
            className="midia-real"
            data-testid="midia-iframe"
            src={source.url}
            title={lineName}
            referrerPolicy="no-referrer"
            allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            onLoad={() => {
              loaded.current = true;
            }}
          />
        )}
      </div>

      {externalUrl ? (
        <a
          className="abrir-externo"
          data-testid="abrir-em-nova-janela"
          href={externalUrl}
          target="_blank"
          rel="noreferrer noopener"
        >
          {COPY.outline.openExternal}
        </a>
      ) : null}

      <p className="origem-midia mono">{mediaUrl}</p>
    </Modal>
  );
}
