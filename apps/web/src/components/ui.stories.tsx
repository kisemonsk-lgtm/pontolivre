import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge, Button, EmptyState, Field, Input, StatusBadge } from '../components/ui';

const buttonMeta = {
  title: 'Design System/Button',
  component: Button,
  args: { children: 'Registrar ponto' },
} satisfies Meta<typeof Button>;

export default buttonMeta;
export const Primario: StoryObj<typeof buttonMeta> = { args: { variant: 'primary' } };
export const Secundario: StoryObj<typeof buttonMeta> = { args: { variant: 'secondary' } };
export const Fantasma: StoryObj<typeof buttonMeta> = { args: { variant: 'ghost' } };
export const Discreto: StoryObj<typeof buttonMeta> = {
  args: { variant: 'quiet', children: 'Cancelar' },
};
export const Desabilitado: StoryObj<typeof buttonMeta> = { args: { disabled: true } };
export const BlocoInteiro: StoryObj<typeof buttonMeta> = {
  args: { block: true },
  parameters: { layout: 'padded' },
};

export const Campos: StoryObj = {
  render: () => (
    <div className="stack" style={{ width: 320 }}>
      <Field label="Nome completo" htmlFor="name" hint="Como aparece no espelho de ponto.">
        <Input id="name" placeholder="Ana Souza" />
      </Field>
      <Field label="Matrícula" htmlFor="registration" error="Informe a matrícula.">
        <Input id="registration" placeholder="PL-1001" />
      </Field>
    </div>
  ),
};

export const Selos: StoryObj = {
  render: () => (
    <div className="row wrap" style={{ gap: 8 }}>
      <Badge>Padrão</Badge>
      <Badge variant="solid">Sólido</Badge>
      <Badge variant="dashed">Pendente</Badge>
      <Badge variant="muted">Arquivado</Badge>
      <StatusBadge status="approved" labels={{ approved: 'Aprovada' }} />
      <StatusBadge status="pending" labels={{ pending: 'Pendente' }} />
      <StatusBadge status="rejected" labels={{ rejected: 'Recusada' }} />
    </div>
  ),
};

export const Vazio: StoryObj = {
  render: () => (
    <EmptyState
      title="Nenhuma batida hoje"
      description="Assim que alguém registrar o ponto, os horários aparecem aqui."
      action={<Button variant="secondary">Atualizar</Button>}
    />
  ),
};
