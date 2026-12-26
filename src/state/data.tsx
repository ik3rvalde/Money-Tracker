import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { errorMessage } from '../lib/validation';

interface DataCtx {
  version: number;
  bump: () => void;
}

const Ctx = createContext<DataCtx>({ version: 0, bump: () => {} });

/** Contador que sube cada vez que cambian los datos, para que las pantallas vuelvan a consultar. */
export function DataProvider({ children }: { children: React.ReactNode }) {
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const value = useMemo(() => ({ version, bump }), [version, bump]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useDataVersion = () => useContext(Ctx);

export interface QueryResult<T> {
  data: T | undefined;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** Ejecuta una consulta y la repite cuando cambian los datos o las dependencias. La última petición siempre gana. */
export function useQuery<T>(fn: (db: SQLiteDatabase) => Promise<T>, deps: React.DependencyList = []): QueryResult<T> {
  const db = useSQLiteContext();
  const { version } = useDataVersion();
  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const req = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    const id = ++req.current;
    setLoading(true);
    fnRef
      .current(db)
      .then((r) => {
        if (id !== req.current) return;
        setData(r);
        setError(null);
        setLoading(false);
      })
      .catch((e) => {
        if (id !== req.current) return;
        setError(errorMessage(e));
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, version, tick, ...deps]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, loading, error, reload };
}
