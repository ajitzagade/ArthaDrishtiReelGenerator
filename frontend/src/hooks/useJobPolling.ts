'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { getJobStatus } from '@/lib/api';
import type { JobStatusResponse } from '@/types';

interface UseJobPollingOptions {
  jobId: string | null;
  intervalMs?: number;
  onComplete?: (data: JobStatusResponse) => void;
  onError?: (err: Error) => void;
}

export function useJobPolling({
  jobId,
  intervalMs = 3000,
  onComplete,
  onError,
}: UseJobPollingOptions) {
  const [data, setData] = useState<JobStatusResponse | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  
  const onCompleteRef = useRef(onComplete);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onCompleteRef.current = onComplete;
    onErrorRef.current = onError;
  }, [onComplete, onError]);

  const poll = useCallback(async () => {
    if (!jobId) return;
    try {
      const status = await getJobStatus(jobId) as JobStatusResponse;
      setData(status);

      if (status.status === 'completed') {
        setIsPolling(false);
        onCompleteRef.current?.(status);
        return; // stop polling
      }

      if (status.status === 'failed') {
        setIsPolling(false);
        onErrorRef.current?.(new Error(status.error || 'Job failed'));
        return;
      }

      // Keep polling
      timerRef.current = setTimeout(poll, intervalMs);
    } catch (err) {
      onErrorRef.current?.(err instanceof Error ? err : new Error(String(err)));
    }
  }, [jobId, intervalMs]);

  useEffect(() => {
    if (!jobId) return;
    setIsPolling(true);
    poll();

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setIsPolling(false);
    };
  }, [jobId, poll]);

  return { data, isPolling };
}
