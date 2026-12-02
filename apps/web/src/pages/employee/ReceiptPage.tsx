import { useEffect, useState } from 'react';
import { Link, useParams } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { ArrowLeft, BadgeCheck, Printer, ShieldCheck } from 'lucide-react';
import { humanDate } from '@pontolivre/shared';
import { EmployeeLayout } from '../../components/AppShell';
import { Avatar, Badge, Button, Skeleton } from '../../components/ui';
import { useAdapter } from '../../auth/AuthProvider';

export function ReceiptPage() {
  const { receiptId } = useParams({ from: '/comprovante/$receiptId' });
  const adapter = useAdapter();
  const [qr, setQr] = useState('');
  const query = useQuery({
    queryKey: ['receipt', receiptId],
    queryFn: () => adapter.receipts.get(receiptId),
  });

  useEffect(() => {
    if (!query.data) return;
    const url = window.location.href;
    void QRCode.toDataURL(url, {
      width: 220,
      margin: 1,
      color: { dark: '#141414', light: '#ffffff' },
    }).then(setQr);
  }, [query.data]);

  return (
    <EmployeeLayout>
      <div style={{ maxWidth: 620, margin: '0 auto' }}>
        <Link to="/" className="row small subtle" style={{ marginBottom: 16, gap: 6, textDecoration: 'none' }}>
          <ArrowLeft size={15} /> Voltar ao ponto
        </Link>

        {query.isLoading ? (
          <Skeleton height={420} />
        ) : !query.data ? (
          <div className="card" style={{ textAlign: 'center' }}>
            <h1 style={{ fontSize: 'var(--text-xl)' }}>Comprovante não encontrado</h1>
            <p className="muted small" style={{ marginTop: 8 }}>
              O código pode estar incorreto ou o comprovante foi removido.
            </p>
          </div>
        ) : (
          <article className="receipt">
            <header className="receipt-head">
              <div className="row" style={{ gap: 10 }}>
                <span className="receipt-mark">
                  <ShieldCheck size={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>PontoLivre</strong>
                  <p className="tiny subtle">Comprovante de registro de ponto</p>
                </div>
              </div>
              <Badge variant="solid">
                <BadgeCheck size={12} /> {query.data.status === 'pending_review' ? 'Pendente' : 'Válido'}
              </Badge>
            </header>

            <div className="receipt-body">
              <div className="row" style={{ gap: 12 }}>
                <Avatar name={query.data.employeeName} size="lg" />
                <div>
                  <h1 style={{ fontSize: 'var(--text-xl)' }}>{query.data.employeeName}</h1>
                  <p className="small muted">Registro por {methodLabel(query.data.method)}</p>
                </div>
              </div>

              <div className="receipt-time">
                {new Date(query.data.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                <span>{humanDate(new Date(query.data.at).toISOString().slice(0, 10))}</span>
              </div>

              <div className="receipt-qr">
                {qr ? <img src={qr} alt="QR code de verificação do comprovante" width={132} height={132} /> : <Skeleton height={132} width={132} />}
                <div className="small">
                  <p className="subtle">Código de verificação</p>
                  <p className="mono" style={{ fontSize: 'var(--text-sm)', wordBreak: 'break-all' }}>
                    {query.data.id}
                  </p>
                </div>
              </div>

              <p className="tiny subtle" style={{ marginTop: 16 }}>
                Este comprovante é gerado a partir do registro imutável do sistema. O horário foi definido pelo
                servidor no momento da batida. Documento sem valor fiscal. Em caso de divergência, procure o RH.
              </p>
            </div>

            <footer className="receipt-foot">
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer size={16} /> Imprimir
              </Button>
              <Link to="/" className="btn btn-ghost">
                Bater outro ponto
              </Link>
            </footer>
          </article>
        )}
      </div>
    </EmployeeLayout>
  );
}

function methodLabel(method: string): string {
  const labels: Record<string, string> = {
    face: 'reconhecimento facial',
    name: 'seleção por nome',
    pin: 'PIN',
    manual: 'ajuste do RH',
    offline: 'registro offline (pendente)',
  };
  return labels[method] ?? method;
}
