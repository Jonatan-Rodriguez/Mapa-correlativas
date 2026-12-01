import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { ProgressState, Status } from '../engine';
import { buildExport, emptyState, parseJson, setSlotChoice, setStatus } from './state';
import type { ParseResult } from './state';
import { getStorage, loadState, saveState } from './storage';

type Action =
  | { type: 'setStatus'; code: string; status: Status }
  | { type: 'chooseOption'; slotId: string; code: string | null }
  | { type: 'replace'; state: ProgressState }
  | { type: 'reset' };

function reducer(state: ProgressState, action: Action): ProgressState {
  switch (action.type) {
    case 'setStatus':
      return setStatus(state, action.code, action.status);
    case 'chooseOption':
      return setSlotChoice(state, action.slotId, action.code);
    case 'replace':
      return action.state;
    case 'reset':
      return emptyState();
  }
}

export interface Persistence {
  /** false = solo en memoria. */
  available: boolean;
  warning: string | null;
}

/** Estado de progreso + persistencia en localStorage (con fallback en memoria). */
export function useProgress() {
  const [initial] = useState(() => {
    const storage = getStorage();
    return { storage, ...loadState(storage) };
  });
  const [state, dispatch] = useReducer(reducer, initial.state);
  const [saveFailed, setSaveFailed] = useState(false);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (!initial.available) return;
    setSaveFailed(!saveState(initial.storage, state));
  }, [state, initial]);

  const persistence: Persistence = useMemo(() => {
    if (saveFailed) {
      return {
        available: false,
        warning: 'No se pudo guardar tu progreso en el navegador (¿almacenamiento lleno o bloqueado?). Exportalo para no perderlo.',
      };
    }
    return { available: initial.available, warning: initial.warning };
  }, [saveFailed, initial]);

  const setStatusFor = useCallback((code: string, status: Status) => dispatch({ type: 'setStatus', code, status }), []);
  const chooseOption = useCallback(
    (slotId: string, code: string | null) => dispatch({ type: 'chooseOption', slotId, code }),
    [],
  );
  const reset = useCallback(() => dispatch({ type: 'reset' }), []);
  const importJson = useCallback((text: string): ParseResult => {
    const result = parseJson(text);
    if (result.ok) dispatch({ type: 'replace', state: result.state });
    return result;
  }, []);
  const exportJson = useCallback(() => buildExport(state), [state]);

  return {
    state,
    storage: initial.storage,
    persistence,
    setStatus: setStatusFor,
    chooseOption,
    reset,
    importJson,
    exportJson,
  };
}
