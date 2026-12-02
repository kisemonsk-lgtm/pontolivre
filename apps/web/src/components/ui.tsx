import {
  forwardRef,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { Check, Info, X } from 'lucide-react';
import { cn, initials } from '../lib/utils';

/* ---------------- Button ---------------- */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'quiet';
type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', block, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'btn',
        variant === 'secondary' && 'btn-secondary',
        variant === 'ghost' && 'btn-ghost',
        variant === 'quiet' && 'btn-danger-ghost',
        size === 'sm' && 'btn-sm',
        size === 'lg' && 'btn-lg',
        size === 'xl' && 'btn-xl',
        block && 'btn-block',
        className,
      )}
      {...props}
    />
  );
});

export function IconButton({
  label,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" className={cn('icon-btn', className)} aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}

/* ---------------- Form ---------------- */

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('field', className)}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn('input', className)} {...props} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cn('textarea', className)} {...props} />;
  },
);

export const NativeSelect = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function NativeSelect({ className, children, ...props }, ref) {
    return (
      <select ref={ref} className={cn('select', className)} {...props}>
        {children}
      </select>
    );
  },
);

export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn('search-input', className)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        className="input"
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function Checkbox({
  checked,
  onCheckedChange,
  label,
  disabled,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className="checkbox-row">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onCheckedChange(event.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

/* ---------------- Surfaces ---------------- */

export function Card({
  children,
  className,
  flat,
  style,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  flat?: boolean;
  style?: React.CSSProperties;
  as?: 'div' | 'section' | 'article';
}) {
  return (
    <Tag className={cn('card', flat && 'card-flat', className)} style={style}>
      {children}
    </Tag>
  );
}

export function Badge({
  children,
  variant = 'default',
  className,
  icon,
}: {
  children: ReactNode;
  variant?: 'default' | 'solid' | 'dashed' | 'muted';
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <span
      className={cn(
        'badge',
        variant === 'solid' && 'badge-solid',
        variant === 'dashed' && 'badge-dashed',
        variant === 'muted' && 'badge-muted',
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

export function Avatar({
  name,
  src,
  size = 'md',
  className,
}: {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  return (
    <span
      className={cn(
        'avatar',
        size === 'sm' && 'avatar-sm',
        size === 'lg' && 'avatar-lg',
        size === 'xl' && 'avatar-xl',
        className,
      )}
      aria-hidden={src ? undefined : true}
    >
      {src ? <img src={src} alt={name} loading="lazy" /> : initials(name)}
    </span>
  );
}

export function Skeleton({ height = 16, width = '100%', className }: { height?: number; width?: number | string; className?: string }) {
  return <span className={cn('skeleton', className)} style={{ height, width, display: 'block' }} aria-hidden="true" />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      {icon}
      <div className="stack-sm" style={{ alignItems: 'center' }}>
        <strong>{title}</strong>
        {description && <p className="small">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/* ---------------- Tabs ---------------- */

export const Tabs = TabsPrimitive.Root;

export function TabsList({ children, label }: { children: ReactNode; label: string }) {
  return (
    <TabsPrimitive.List className="tabs-list" aria-label={label}>
      {children}
    </TabsPrimitive.List>
  );
}

export function TabsTrigger({ value, children }: { value: string; children: ReactNode }) {
  return (
    <TabsPrimitive.Trigger className="tabs-trigger" value={value}>
      {children}
    </TabsPrimitive.Trigger>
  );
}

export function TabsContent({ value, children }: { value: string; children: ReactNode }) {
  return (
    <TabsPrimitive.Content className="tabs-content" value={value}>
      {children}
    </TabsPrimitive.Content>
  );
}

/* ---------------- Dialog ---------------- */

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="overlay" />
        <DialogPrimitive.Content className={cn('dialog', wide && 'dialog-wide')}>
          <div className="dialog-header">
            <div>
              <DialogPrimitive.Title className="dialog-title">{title}</DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="dialog-description">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close asChild>
              <IconButton label="Fechar" className="dialog-close">
                <X size={18} />
              </IconButton>
            </DialogPrimitive.Close>
          </div>
          <div>{children}</div>
          {footer && <div className="dialog-footer">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/* ---------------- Tooltip ---------------- */

export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <TooltipPrimitive.Provider delayDuration={250} skipDelayDuration={100}>
      {children}
    </TooltipPrimitive.Provider>
  );
}

export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content className="tooltip" sideOffset={6}>
          {label}
          <TooltipPrimitive.Arrow style={{ fill: 'var(--text)' }} />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

/* ---------------- Switch ---------------- */

export function Switch({
  checked,
  onCheckedChange,
  label,
  id,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
  id?: string;
}) {
  return (
    <div className="row">
      <SwitchPrimitive.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        style={{
          width: 44,
          height: 26,
          borderRadius: 999,
          border: '1px solid var(--border-strong)',
          background: checked ? 'var(--text)' : 'var(--bg-subtle)',
          position: 'relative',
          cursor: 'pointer',
          padding: 0,
        }}
      >
        <SwitchPrimitive.Thumb
          style={{
            display: 'block',
            width: 20,
            height: 20,
            borderRadius: 999,
            background: checked ? 'var(--bg)' : 'var(--text-subtle)',
            transform: `translateX(${checked ? 22 : 2}px)`,
            transition: 'transform 140ms var(--ease-out)',
          }}
        />
      </SwitchPrimitive.Root>
      {label && (
        <label htmlFor={id} className="small" style={{ cursor: 'pointer' }}>
          {label}
        </label>
      )}
    </div>
  );
}

/* ---------------- Toasts ---------------- */

interface ToastItem {
  id: number;
  title: string;
  description?: string;
}

interface ToastContextValue {
  push: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const push = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = Date.now() + Math.random();
    setItems((current) => [...current, { ...toast, id }]);
    window.setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id));
    }, 4600);
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ol className="toast-viewport" aria-live="polite" aria-label="Notificações">
        {items.map((item) => (
          <li key={item.id} className="toast">
            <Check size={18} aria-hidden="true" />
            <div>
              <strong>{item.title}</strong>
              {item.description && <p>{item.description}</p>}
            </div>
          </li>
        ))}
      </ol>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast precisa estar dentro de ToastProvider');
  return context;
}

/* ---------------- Misc ---------------- */

export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <div
      className="row small"
      style={{
        alignItems: 'flex-start',
        gap: 10,
        padding: '12px 14px',
        borderRadius: 'var(--radius-md)',
        background: 'var(--bg-subtle)',
        color: 'var(--text-muted)',
      }}
    >
      <Info size={16} aria-hidden="true" style={{ flex: 'none', marginTop: 2 }} />
      <div>{children}</div>
    </div>
  );
}

/** Hook simples de ordenação para tabelas. */
export function useSort<T extends string>(initial: T) {
  const [key, setKey] = useState<T>(initial);
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const toggle = useCallback(
    (next: T) => {
      if (next === key) {
        setDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
      } else {
        setKey(next);
        setDirection('asc');
      }
    },
    [key],
  );
  return { key, direction, toggle };
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}

export function StatusBadge({
  status,
  labels,
}: {
  status: string;
  labels: Record<string, string>;
}) {
  const label = labels[status] ?? status;
  const solid = status === 'approved' || status === 'active' || status === 'valid';
  return (
    <Badge variant={solid ? 'solid' : status === 'pending' ? 'dashed' : 'muted'}>
      {solid ? <Check size={12} aria-hidden="true" /> : null}
      {label}
    </Badge>
  );
}
