import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type Language = 'pt-BR' | 'en';

const STORAGE_KEY = 'pontolivre:lang';

const dictionary: Record<Language, Record<string, string>> = {
  'pt-BR': {
    'app.name': 'PontoLivre',
    'app.tagline': 'ponto e RH sem complicação',
    'nav.employee': 'Funcionário',
    'nav.hr': 'RH',
    'nav.skip': 'Ir para o conteúdo',
    'theme.toggle': 'Alternar tema',
    'lang.toggle': 'Mudar idioma',
    'clock.ready': 'Pronto para registrar',
    'clock.punch': 'Bater ponto',
    'clock.punching': 'Registrando…',
    'clock.or': 'ou',
    'clock.chooseName': 'Escolher meu nome',
    'clock.today': 'Hoje',
    'clock.noPunches': 'Nenhuma batida registrada hoje.',
    'clock.serverTime': 'Horário oficial do servidor',
    'clock.nextIn': 'Próxima batida sugerida',
    'clock.in': 'Entrada',
    'clock.out': 'Saída',
    'clock.break': 'Intervalo',
    'clock.worked': 'Trabalhado hoje',
    'clock.receipt': 'Comprovante',
    'clock.doneTitle': 'Ponto registrado',
    'clock.doneBody': 'Sua batida foi gravada com o horário do servidor.',
    'clock.viewReceipt': 'Ver comprovante',
    'clock.close': 'Fechar',
    'clock.selectEmployee': 'Quem está batendo o ponto?',
    'clock.searchName': 'Buscar por nome ou matrícula',
    'clock.noResults': 'Nenhum funcionário encontrado.',
    'clock.back': 'Voltar',
    'clock.face': 'Reconhecimento facial',
    'clock.faceStart': 'Iniciar reconhecimento',
    'clock.faceUnsupported': 'Câmera indisponível neste dispositivo.',
    'clock.faceHint': 'Olhe para a câmera e pisque quando solicitado.',
    'clock.faceSuccess': 'Rosto reconhecido. Registrando…',
    'clock.faceFail': 'Não foi possível reconhecer. Tente novamente ou escolha seu nome.',
    'mirror.title': 'Meu espelho de ponto',
    'mirror.subtitle': 'Somente leitura. Alterações são feitas apenas pelo RH.',
    'mirror.month': 'Mês',
    'mirror.expected': 'Jornada prevista',
    'mirror.worked': 'Horas trabalhadas',
    'mirror.overtime': 'Horas extras',
    'mirror.deficit': 'Horas devidas',
    'mirror.balance': 'Saldo do mês',
    'mirror.night': 'Adicional noturno',
    'mirror.day': 'Dia',
    'mirror.punches': 'Batidas',
    'mirror.status': 'Situação',
    'mirror.noData': 'Sem registros neste mês.',
    'requests.title': 'Minhas solicitações',
    'requests.new': 'Nova solicitação',
    'requests.kind': 'Tipo',
    'requests.date': 'Data',
    'requests.reason': 'Motivo',
    'requests.attachment': 'Anexo (opcional)',
    'requests.send': 'Enviar para o RH',
    'requests.sent': 'Solicitação enviada',
    'requests.sentBody': 'O RH vai analisar e responder. Você acompanha o status aqui.',
    'requests.pending': 'Pendente',
    'requests.approved': 'Aprovada',
    'requests.rejected': 'Recusada',
    'requests.cancelled': 'Cancelada',
    'requests.empty': 'Você ainda não enviou solicitações.',
    'requests.kind.justification': 'Justificativa de ausência',
    'requests.kind.certificate': 'Atestado médico',
    'requests.kind.forgot': 'Esquecimento de batida',
    'requests.kind.adjustment': 'Ajuste de horário',
    'requests.kind.vacation': 'Férias',
    'common.save': 'Salvar',
    'common.cancel': 'Cancelar',
    'common.confirm': 'Confirmar',
    'common.delete': 'Excluir',
    'common.edit': 'Editar',
    'common.close': 'Fechar',
    'common.back': 'Voltar',
    'common.loading': 'Carregando…',
    'common.search': 'Buscar',
    'common.all': 'Todos',
    'common.none': 'Nenhum',
    'common.optional': 'opcional',
    'common.required': 'obrigatório',
    'common.today': 'Hoje',
    'common.yes': 'Sim',
    'common.no': 'Não',
    'common.demo': 'Demonstração',
    'common.demoNotice':
      'Esta é uma demonstração com dados fictícios. Nada é enviado para servidores.',
    'employee.exit': 'Sair do modo funcionário',
    'hr.login.title': 'Acesso do RH',
    'hr.login.subtitle': 'Área restrita à equipe de recursos humanos.',
    'hr.login.email': 'E-mail',
    'hr.login.password': 'Senha',
    'hr.login.submit': 'Entrar',
    'hr.login.error': 'E-mail ou senha incorretos.',
    'hr.login.back': 'Voltar para o ponto',
    'hr.logout': 'Sair',
  },
  en: {
    'app.name': 'PontoLivre',
    'app.tagline': 'time tracking and HR, made simple',
    'nav.employee': 'Employee',
    'nav.hr': 'HR',
    'nav.skip': 'Skip to content',
    'theme.toggle': 'Toggle theme',
    'lang.toggle': 'Change language',
    'clock.ready': 'Ready to clock in',
    'clock.punch': 'Clock in / out',
    'clock.punching': 'Recording…',
    'clock.or': 'or',
    'clock.chooseName': 'Choose my name',
    'clock.today': 'Today',
    'clock.noPunches': 'No punches recorded today.',
    'clock.serverTime': 'Official server time',
    'clock.nextIn': 'Suggested next punch',
    'clock.in': 'Clock in',
    'clock.out': 'Clock out',
    'clock.break': 'Break',
    'clock.worked': 'Worked today',
    'clock.receipt': 'Receipt',
    'clock.doneTitle': 'Punch recorded',
    'clock.doneBody': 'Your punch was saved with the server timestamp.',
    'clock.viewReceipt': 'View receipt',
    'clock.close': 'Close',
    'clock.selectEmployee': 'Who is clocking in?',
    'clock.searchName': 'Search by name or registration',
    'clock.noResults': 'No employees found.',
    'clock.back': 'Back',
    'clock.face': 'Face recognition',
    'clock.faceStart': 'Start recognition',
    'clock.faceUnsupported': 'Camera unavailable on this device.',
    'clock.faceHint': 'Look at the camera and blink when asked.',
    'clock.faceSuccess': 'Face recognized. Recording…',
    'clock.faceFail': 'Could not recognize. Try again or choose your name.',
    'mirror.title': 'My time records',
    'mirror.subtitle': 'Read-only. Only HR can make changes.',
    'mirror.month': 'Month',
    'mirror.expected': 'Expected hours',
    'mirror.worked': 'Worked hours',
    'mirror.overtime': 'Overtime',
    'mirror.deficit': 'Missing hours',
    'mirror.balance': 'Month balance',
    'mirror.night': 'Night pay',
    'mirror.day': 'Day',
    'mirror.punches': 'Punches',
    'mirror.status': 'Status',
    'mirror.noData': 'No records this month.',
    'requests.title': 'My requests',
    'requests.new': 'New request',
    'requests.kind': 'Type',
    'requests.date': 'Date',
    'requests.reason': 'Reason',
    'requests.attachment': 'Attachment (optional)',
    'requests.send': 'Send to HR',
    'requests.sent': 'Request sent',
    'requests.sentBody': 'HR will review it. You can follow the status here.',
    'requests.pending': 'Pending',
    'requests.approved': 'Approved',
    'requests.rejected': 'Rejected',
    'requests.cancelled': 'Cancelled',
    'requests.empty': 'You have not sent any requests yet.',
    'requests.kind.justification': 'Absence justification',
    'requests.kind.certificate': 'Medical certificate',
    'requests.kind.forgot': 'Forgot to punch',
    'requests.kind.adjustment': 'Time adjustment',
    'requests.kind.vacation': 'Vacation',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.confirm': 'Confirm',
    'common.delete': 'Delete',
    'common.edit': 'Edit',
    'common.close': 'Close',
    'common.back': 'Back',
    'common.loading': 'Loading…',
    'common.search': 'Search',
    'common.all': 'All',
    'common.none': 'None',
    'common.optional': 'optional',
    'common.required': 'required',
    'common.today': 'Today',
    'common.yes': 'Yes',
    'common.no': 'No',
    'common.demo': 'Demo',
    'common.demoNotice': 'This is a demo with fictional data. Nothing is sent to servers.',
    'employee.exit': 'Exit employee mode',
    'hr.login.title': 'HR sign in',
    'hr.login.subtitle': 'Restricted to the human resources team.',
    'hr.login.email': 'Email',
    'hr.login.password': 'Password',
    'hr.login.submit': 'Sign in',
    'hr.login.error': 'Wrong email or password.',
    'hr.login.back': 'Back to time clock',
    'hr.logout': 'Sign out',
  },
};

interface I18nContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'pt-BR' || saved === 'en') return saved;
  } catch {
    /* armazenamento indisponível */
  }
  return 'pt-BR';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(readLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* armazenamento indisponível */
    }
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      let text = dictionary[language][key] ?? dictionary['pt-BR'][key] ?? key;
      if (vars) {
        Object.entries(vars).forEach(([name, value]) => {
          text = text.replace(new RegExp(`\\{${name}\\}`, 'g'), String(value));
        });
      }
      return text;
    },
    [language],
  );

  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n precisa estar dentro de I18nProvider');
  return context;
}
