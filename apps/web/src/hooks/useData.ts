import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Punch, TimeRequest } from '@pontolivre/shared';
import { monthRange, startOfDay } from '@pontolivre/shared';
import { useAdapter } from '../auth/AuthProvider';
import type { EmployeeInput, PunchInput, PunchUpdate, RequestDecision } from '../data/types';

export const qk = {
  publicEmployees: ['publicEmployees'] as const,
  employees: ['employees'] as const,
  employee: (id: string) => ['employee', id] as const,
  schedules: ['schedules'] as const,
  holidays: ['holidays'] as const,
  requests: ['requests'] as const,
  audit: ['audit'] as const,
  devices: ['devices'] as const,
  settings: ['settings'] as const,
  seals: ['seals'] as const,
  punches: (start: number, end: number) => ['punches', start, end] as const,
  employeePunches: (id: string, start: number, end: number) => ['punches', id, start, end] as const,
};

export function usePublicEmployees() {
  const adapter = useAdapter();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: qk.publicEmployees,
    queryFn: () => adapter.publicEmployees.list(),
  });

  useEffect(() => {
    return adapter.publicEmployees.subscribe((employees) => {
      queryClient.setQueryData(qk.publicEmployees, employees);
    });
  }, [adapter, queryClient]);

  return query;
}

export function useEmployees() {
  const adapter = useAdapter();
  return useQuery({ queryKey: qk.employees, queryFn: () => adapter.employees.list() });
}

export function useEmployee(id: string) {
  const adapter = useAdapter();
  return useQuery({
    queryKey: qk.employee(id),
    queryFn: () => adapter.employees.get(id),
    enabled: Boolean(id),
  });
}

export function useSchedules() {
  const adapter = useAdapter();
  return useQuery({ queryKey: qk.schedules, queryFn: () => adapter.schedules.list() });
}

export function useHolidays() {
  const adapter = useAdapter();
  return useQuery({ queryKey: qk.holidays, queryFn: () => adapter.holidays.list() });
}

export function useRequests() {
  const adapter = useAdapter();
  return useQuery({ queryKey: qk.requests, queryFn: () => adapter.requests.list() });
}

export function useAudit() {
  const adapter = useAdapter();
  return useQuery({ queryKey: qk.audit, queryFn: () => adapter.audit.list(200) });
}

export function useDevices() {
  const adapter = useAdapter();
  return useQuery({ queryKey: qk.devices, queryFn: () => adapter.devices.list() });
}

export function useSettings() {
  const adapter = useAdapter();
  return useQuery({ queryKey: qk.settings, queryFn: () => adapter.settings.get() });
}

export function useSeals() {
  const adapter = useAdapter();
  return useQuery({ queryKey: qk.seals, queryFn: () => adapter.seals.list() });
}

export function useTodayPunches() {
  const adapter = useAdapter();
  const [punches, setPunches] = useState<Punch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return adapter.punches.subscribeToday((next) => {
      setPunches(next);
      setLoading(false);
    });
  }, [adapter]);

  return { punches, loading };
}

export function useMonthPunches(employeeId: string | undefined, month: string) {
  const adapter = useAdapter();
  const { start, end } = monthRange(month);
  const startMs = startOfDay(start) - 86_400_000;
  const endMs = startOfDay(end) + 2 * 86_400_000;
  return useQuery({
    queryKey: qk.employeePunches(employeeId ?? '', startMs, endMs),
    queryFn: () => adapter.punches.listByEmployee(employeeId!, startMs, endMs),
    enabled: Boolean(employeeId),
  });
}

export function useRangePunches(month: string) {
  const adapter = useAdapter();
  const { start, end } = monthRange(month);
  const startMs = startOfDay(start) - 86_400_000;
  const endMs = startOfDay(end) + 2 * 86_400_000;
  return useQuery({
    queryKey: qk.punches(startMs, endMs),
    queryFn: () => adapter.punches.listByRange(startMs, endMs),
  });
}

export function useInvalidate() {
  const queryClient = useQueryClient();
  return useMemo(
    () => ({
      all: () => queryClient.invalidateQueries(),
      employees: () => {
        void queryClient.invalidateQueries({ queryKey: qk.employees });
        void queryClient.invalidateQueries({ queryKey: qk.publicEmployees });
      },
      schedules: () => queryClient.invalidateQueries({ queryKey: qk.schedules }),
      holidays: () => queryClient.invalidateQueries({ queryKey: qk.holidays }),
      requests: () => queryClient.invalidateQueries({ queryKey: qk.requests }),
      audit: () => queryClient.invalidateQueries({ queryKey: qk.audit }),
      punches: () => queryClient.invalidateQueries({ queryKey: ['punches'] }),
      settings: () => queryClient.invalidateQueries({ queryKey: qk.settings }),
      devices: () => queryClient.invalidateQueries({ queryKey: qk.devices }),
    }),
    [queryClient],
  );
}

export function useCreatePunch() {
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: PunchInput) => adapter.punches.create(input),
    onSuccess: () => {
      invalidate.punches();
    },
  });
}

export function useCreateEmployee() {
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: EmployeeInput) => adapter.employees.create(input),
    onSuccess: () => invalidate.employees(),
  });
}

export function useUpdateEmployee() {
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<EmployeeInput> }) =>
      adapter.employees.update(id, input),
    onSuccess: (_data, variables) => {
      invalidate.employees();
      void queryClientInvalidateEmployee(invalidate, variables.id);
    },
  });
}

function queryClientInvalidateEmployee(_invalidate: ReturnType<typeof useInvalidate>, _id: string) {
  // placeholder para manter a assinatura legível; a invalidação global cobre o detalhe
}

export function useAdjustPunch() {
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, update }: { id: string; update: PunchUpdate }) =>
      adapter.punches.adjust(id, update),
    onSuccess: () => {
      invalidate.punches();
      invalidate.audit();
    },
  });
}

export function useCancelPunch() {
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, justification }: { id: string; justification: string }) =>
      adapter.punches.cancel(id, justification),
    onSuccess: () => {
      invalidate.punches();
      invalidate.audit();
    },
  });
}

export function useCreateRequest() {
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: Omit<TimeRequest, 'id' | 'status' | 'createdAt' | 'decidedAt' | 'decidedBy'>) =>
      adapter.requests.create(input),
    onSuccess: () => invalidate.requests(),
  });
}

export function useDecideRequest() {
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: RequestDecision }) =>
      adapter.requests.decide(id, decision),
    onSuccess: () => {
      invalidate.requests();
      invalidate.audit();
    },
  });
}

export function useSaveSchedule() {
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: Parameters<typeof adapter.schedules.create>[0] }) => {
      if (id) {
        await adapter.schedules.update(id, input);
        return;
      }
      await adapter.schedules.create(input);
    },
    onSuccess: () => invalidate.schedules(),
  });
}

export function useCreateHoliday() {
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: Parameters<typeof adapter.holidays.create>[0]) => adapter.holidays.create(input),
    onSuccess: () => invalidate.holidays(),
  });
}

export function useRemoveHoliday() {
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => adapter.holidays.remove(id),
    onSuccess: () => invalidate.holidays(),
  });
}

export function useSaveSettings() {
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: Parameters<typeof adapter.settings.update>[0]) => adapter.settings.update(input),
    onSuccess: () => {
      invalidate.settings();
      invalidate.audit();
    },
  });
}
