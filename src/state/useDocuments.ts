import { useCallback, useRef, useState } from 'react';
import { savePassports, saveVisas } from '../services/storage';
import type { PassportDoc, VisaDoc } from '../types';
import { newId } from './tripUtils';

/** 护照 / 签证证件的状态与增删，数据由 AppProvider 初始化时注入。 */
export function useDocuments() {
  const [passports, setPassports] = useState<PassportDoc[]>([]);
  const [visas, setVisas] = useState<VisaDoc[]>([]);
  const passportsRef = useRef(passports);
  const visasRef = useRef(visas);

  const hydrateDocuments = useCallback((loadedPassports: PassportDoc[], loadedVisas: VisaDoc[]) => {
    passportsRef.current = loadedPassports;
    visasRef.current = loadedVisas;
    setPassports(loadedPassports);
    setVisas(loadedVisas);
  }, []);

  const addPassport = useCallback(async (doc: Omit<PassportDoc, 'id' | 'createdAt'>) => {
    const next = [...passportsRef.current, { ...doc, id: newId(), createdAt: Date.now() }];
    passportsRef.current = next;
    setPassports(next);
    await savePassports(next);
  }, []);

  const updatePassport = useCallback(async (id: string, doc: Omit<PassportDoc, 'id' | 'createdAt'>) => {
    const next = passportsRef.current.map((p) => (p.id === id ? { ...p, ...doc } : p));
    passportsRef.current = next;
    setPassports(next);
    await savePassports(next);
  }, []);

  const removePassport = useCallback(async (id: string) => {
    const next = passportsRef.current.filter((p) => p.id !== id);
    passportsRef.current = next;
    setPassports(next);
    await savePassports(next);
  }, []);

  const addVisa = useCallback(async (doc: Omit<VisaDoc, 'id' | 'createdAt'>) => {
    const next = [...visasRef.current, { ...doc, id: newId(), createdAt: Date.now() }];
    visasRef.current = next;
    setVisas(next);
    await saveVisas(next);
  }, []);

  const updateVisa = useCallback(async (id: string, doc: Omit<VisaDoc, 'id' | 'createdAt'>) => {
    const next = visasRef.current.map((v) => (v.id === id ? { ...v, ...doc } : v));
    visasRef.current = next;
    setVisas(next);
    await saveVisas(next);
  }, []);

  const removeVisa = useCallback(async (id: string) => {
    const next = visasRef.current.filter((v) => v.id !== id);
    visasRef.current = next;
    setVisas(next);
    await saveVisas(next);
  }, []);

  /** 加密备份恢复时整体替换证件，并写入安全存储。 */
  const replaceDocuments = useCallback(
    async (nextPassports: PassportDoc[], nextVisas: VisaDoc[]) => {
      passportsRef.current = nextPassports;
      visasRef.current = nextVisas;
      setPassports(nextPassports);
      setVisas(nextVisas);
      await savePassports(nextPassports);
      await saveVisas(nextVisas);
    },
    [],
  );


  return {
    passports,
    visas,
    hydrateDocuments,
    addPassport,
    updatePassport,
    removePassport,
    addVisa,
    updateVisa,
    removeVisa,
    replaceDocuments,
  };
}
