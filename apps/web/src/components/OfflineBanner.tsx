import { useEffect, useState } from 'react';
import { CloudOff } from 'lucide-react';

export function OfflineBanner() {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  if (online) return null;

  return (
    <div className="offline-banner" role="status">
      <CloudOff size={15} aria-hidden="true" />
      <span>
        Você está sem conexão. As batidas feitas agora entram como{' '}
        <strong>pendentes de revisão</strong> e serão sincronizadas quando a internet voltar.
      </span>
    </div>
  );
}
