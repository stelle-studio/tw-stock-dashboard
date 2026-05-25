import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchCandles, fetchChip, fetchQuote, fetchValuation } from '@/api/twStockApi';
import { rememberQuote } from '@/lib/intraday';

export function useLiveStock(code: string) {
  const quote = useQuery({
    queryKey: ['quote', code],
    queryFn: ({ signal }) => fetchQuote(code, signal),
    enabled: Boolean(code),
    refetchInterval: 10_000,
    staleTime: 4_000,
    retry: 1,
  });
  const daily = useQuery({
    queryKey: ['candles', code, 'D', 'analysis'],
    queryFn: ({ signal }) => fetchCandles(code, 'D', signal),
    enabled: Boolean(code),
    staleTime: 1000 * 60 * 10,
    retry: 1,
  });
  const valuation = useQuery({
    queryKey: ['valuation', code],
    queryFn: ({ signal }) => fetchValuation(code, signal),
    enabled: Boolean(code),
    staleTime: 1000 * 60 * 30,
    retry: 1,
  });
  const chip = useQuery({
    queryKey: ['chip', code],
    queryFn: ({ signal }) => fetchChip(code, signal),
    enabled: Boolean(code),
    staleTime: 1000 * 60 * 15,
    retry: 1,
  });
  useEffect(() => { if (quote.data) rememberQuote(quote.data); }, [quote.data]);
  return { quote, daily, valuation, chip };
}
