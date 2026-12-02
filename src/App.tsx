import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CareerMap from './components/CareerMap';
import ConfirmDialog from './components/ConfirmDialog';
import DetailPanel from './components/DetailPanel';
import type { SheetMode } from './components/DetailPanel';
import Footer from './components/Footer';
import FullscreenMap from './components/FullscreenMap';
import Header from './components/Header';
import Legend, { ArrowLegend, LegendPopoverButton } from './components/Legend';
import ListView from './components/ListView';
import Notices from './components/Notices';
import type { Notice } from './components/Notices';
import ViewToggle, { MobileMapModeToggle, panelIdFor, tabIdFor } from './components/ViewToggle';
import type { View } from './components/ViewToggle';
import { Icon } from './components/icons';
import type { Selection } from './components/meta';
import { useMediaQuery } from './components/useMediaQuery';
import { DEFAULT_CAREER_ID, careers, getCareer } from './data/catalog';
import { approvedCredits, countApprovedSubjects, countByState, creditsPercent, totalCredits } from './engine';
import type { Status } from './engine';
import { downloadText, exportFilename } from './store/files';
import { useProgress } from './store/progress';
import { parseJson } from './store/state';
import {
  loadCareerId,
  loadHintSeen,
  loadMapViewSeen,
  loadMobileMapMode,
  saveCareerId,
  saveHintSeen,
  saveMapViewSeen,
  saveMobileMapMode,
} from './store/storage';
import type { MobileMapMode } from './store/storage';
import { useTheme } from './store/useTheme';

let noticeId = 0;

type Pending = { kind: 'reset' } | { kind: 'import'; text: string; entries: number };

export default function App() {
  const { state, storage, persistence, setStatus, chooseOption, reset, importJson, exportJson } = useProgress();
  const { theme, toggle: toggleTheme } = useTheme(storage);
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const [careerId, setCareerId] = useState(() => {
    const saved = loadCareerId(storage);
    if (saved && getCareer(saved)) return saved;
    return getCareer(DEFAULT_CAREER_ID) ? DEFAULT_CAREER_ID : (careers[0]?.id ?? '');
  });
  const [view, setView] = useState<View>('mapa');
  const [mobileMapMode, setMobileMapMode] = useState<MobileMapMode>(() => loadMobileMapMode(storage));
  const [mapViewSeen, setMapViewSeen] = useState(
    () => loadMapViewSeen(storage) || loadMobileMapMode(storage) === 'mapa',
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fitRouteSignal, setFitRouteSignal] = useState(0);
  const [showAllEdges, setShowAllEdges] = useState(false);
  const [hintSeen, setHintSeen] = useState(() => loadHintSeen(storage));
  const [selection, setSelection] = useState<Selection | null>(null);
  const [sheetMode, setSheetMode] = useState<SheetMode>('compact');
  const [sheetHeight, setSheetHeight] = useState(0);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);

  const savedScrollRef = useRef({ x: 0, y: 0 });
  const pushedHistoryRef = useRef(false);
  const wasFullscreenRef = useRef(false);

  const career = getCareer(careerId);

  const markInteracted = useCallback(() => {
    setHintSeen((prev) => {
      if (!prev) saveHintSeen(storage);
      return true;
    });
  }, [storage]);

  const handleMobileMapModeChange = useCallback(
    (next: MobileMapMode) => {
      setMobileMapMode(next);
      saveMobileMapMode(storage, next);
      if (next === 'mapa') {
        setMapViewSeen(true);
        saveMapViewSeen(storage);
      }
    },
    [storage],
  );

  const handleSelect = useCallback(
    (next: Selection) => {
      markInteracted();
      setSelection((prev) => {
        if (!prev) setSheetMode('compact');
        return next;
      });
    },
    [markInteracted],
  );

  const handleMapCardSelect = useCallback(
    (next: Selection) => {
      markInteracted();
      setSheetMode('compact');
      setSelection(next);
    },
    [markInteracted],
  );

  const handleSetStatus = useCallback(
    (code: string, status: Status) => {
      markInteracted();
      setStatus(code, status);
    },
    [markInteracted, setStatus],
  );

  const handleChooseOption = useCallback(
    (slotId: string, code: string | null) => {
      markInteracted();
      chooseOption(slotId, code);
    },
    [chooseOption, markInteracted],
  );

  const notify = useCallback((notice: Omit<Notice, 'id'>) => {
    setNotices((prev) => [...prev.filter((n) => n.title !== notice.title), { ...notice, id: ++noticeId }]);
  }, []);
  const dismiss = useCallback((id: number) => setNotices((prev) => prev.filter((n) => n.id !== id)), []);
  const closePanel = useCallback(() => {
    setSelection(null);
    setSheetHeight(0);
  }, []);
  const cancelPending = useCallback(() => setPending(null), []);

  const openFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      if (prev) return prev;
      savedScrollRef.current = { x: window.scrollX, y: window.scrollY };
      try {
        window.history.pushState({ correlativasFullscreen: true }, '');
        pushedHistoryRef.current = true;
      } catch {
        /* navegación sin history disponible */
      }
      return true;
    });
  }, []);

  const closeFullscreen = useCallback(() => {
    setIsFullscreen(false);
    if (pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      try {
        window.history.back();
      } catch {
        /* ignorar */
      }
    }
  }, []);

  // Botón "atrás" del celular cierra pantalla completa sin salir de la página
  useEffect(() => {
    const onPopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        setIsFullscreen(false);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Restaura la posición de scroll anterior al salir de pantalla completa y la cierra si pasa a escritorio
  useEffect(() => {
    if (isDesktop && isFullscreen) {
      closeFullscreen();
      return;
    }
    if (wasFullscreenRef.current && !isFullscreen) {
      const { x, y } = savedScrollRef.current;
      requestAnimationFrame(() => window.scrollTo(x, y));
    }
    wasFullscreenRef.current = isFullscreen;
  }, [closeFullscreen, isDesktop, isFullscreen]);

  const handleRequestFitRoute = useCallback(() => {
    setSheetMode('compact');
    openFullscreen();
    setFitRouteSignal((n) => n + 1);
  }, [openFullscreen]);

  const handleViewChange = useCallback(
    (next: View) => {
      if (next !== 'mapa' && isFullscreen) closeFullscreen();
      setView(next);
    },
    [closeFullscreen, isFullscreen],
  );

  useEffect(() => {
    const title = persistence.warning;
    if (title) notify({ kind: 'warning', title });
    return () => {
      if (title) setNotices((prev) => prev.filter((n) => n.title !== title));
    };
  }, [persistence.warning, notify]);

  const counts = useMemo(
    () =>
      career
        ? countByState(career, state.statuses, state.slotChoices)
        : { bloqueada: 0, disponible: 0, cursando: 0, regular: 0, aprobada: 0 },
    [career, state.statuses, state.slotChoices],
  );

  const subjectsProgress = useMemo(
    () => (career ? countApprovedSubjects(career, state.statuses, state.slotChoices) : { approved: 0, total: 0 }),
    [career, state.statuses, state.slotChoices],
  );

  if (!career) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <h1 className="text-xl font-semibold">Mapa de Correlativas</h1>
        <p role="alert" className="mt-4 rounded-xl border border-danger-border bg-danger-bg p-4 text-danger-fg">
          No se pudo cargar ninguna carrera. Revisá la consola del navegador para ver qué datos son inválidos.
        </p>
      </main>
    );
  }

  const approved = approvedCredits(career, state.statuses, state.slotChoices);
  const planTotalCredits = totalCredits(career);
  const percent = creditsPercent(career, state.statuses, state.slotChoices);

  const handleCareerChange = (id: string) => {
    setCareerId(id);
    setSelection(null);
    saveCareerId(storage, id);
  };

  const handleExport = () => {
    downloadText(exportFilename(), exportJson());
    notify({ kind: 'info', title: 'Progreso exportado. Guardá el archivo en un lugar seguro.' });
  };

  const handleImportFile = async (file: File) => {
    let text: string;
    try {
      text = await file.text();
    } catch {
      notify({ kind: 'error', title: 'No se pudo leer el archivo.' });
      return;
    }
    const result = parseJson(text);
    if (!result.ok) {
      notify({
        kind: 'error',
        title: 'No se pudo importar el archivo. Tu progreso actual no se modificó.',
        details: result.errors,
      });
      return;
    }
    setPending({ kind: 'import', text, entries: Object.keys(result.state.statuses).length });
  };

  const confirmPending = () => {
    if (!pending) return;
    if (pending.kind === 'reset') {
      reset();
      setSelection(null);
      notify({ kind: 'info', title: 'Progreso reiniciado.' });
    } else {
      const result = importJson(pending.text);
      if (result.ok) {
        markInteracted();
        setSelection(null);
        notify({ kind: 'info', title: 'Progreso importado correctamente.' });
      } else {
        notify({ kind: 'error', title: 'No se pudo importar el archivo.', details: result.errors });
      }
    }
    setPending(null);
  };

  const showArrowLegendDesktop = view === 'mapa' && (selection !== null || showAllEdges);
  const isMobileFullMap = view === 'mapa' && mobileMapMode === 'mapa';
  const nonModalMobileSheet = isMobileFullMap;

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <a
        href="#contenido"
        className="sr-only z-[70] rounded-lg bg-accent px-4 py-2 text-accent-fg focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Saltar al contenido
      </a>
      <Header
        careers={careers.map((c) => ({ id: c.id, name: c.name }))}
        careerId={career.id}
        planName={career.planName}
        onCareerChange={handleCareerChange}
        approvedSubjects={subjectsProgress.approved}
        totalSubjects={subjectsProgress.total}
        approvedCredits={approved}
        totalCredits={planTotalCredits}
        creditsPercent={percent}
        counts={counts}
        theme={theme}
        onToggleTheme={toggleTheme}
        onExport={handleExport}
        onImportFile={handleImportFile}
        onReset={() => setPending({ kind: 'reset' })}
      />
      <Notices notices={notices} onDismiss={dismiss} />

      {/* Única fila fija (sticky, ~48 px): pestañas principales a la izquierda y botón Leyenda a la derecha */}
      <div className="sticky top-0 z-30 border-b border-border bg-surface-2 dark:bg-surface">
        <div className="flex min-h-[48px] items-center justify-between gap-2 px-3 sm:px-6">
          <ViewToggle view={view} onChange={handleViewChange} />
          <LegendPopoverButton />
        </div>
      </div>

      {/* Panel activo de la pestaña seleccionada */}
      <div
        id={panelIdFor(view)}
        role="tabpanel"
        aria-labelledby={tabIdFor(view)}
        className="flex min-w-0 flex-1 flex-col bg-bg"
      >
        {view === 'mapa' && (
          <>
            {/* Mobile (< 768 px): interruptor neutro "Por años | Mapa de rutas" a la izquierda y ⤢ a la derecha */}
            <div className="px-4 pt-3 md:hidden">
              <div className="flex items-center justify-between gap-2">
                <MobileMapModeToggle
                  mode={mobileMapMode}
                  showNewBadge={!mapViewSeen}
                  onChange={handleMobileMapModeChange}
                />
                {mobileMapMode === 'mapa' && (
                  <button
                    type="button"
                    onClick={openFullscreen}
                    aria-label="Expandir mapa"
                    title="Expandir mapa"
                    className="btn-icon shrink-0"
                  >
                    <Icon name="expand" className="h-4 w-4" />
                  </button>
                )}
              </div>
              {mobileMapMode === 'mapa' && selection !== null && <ArrowLegend className="mt-2" />}
            </div>

            {/* Escritorio (>= 768 px): chips de estado a la izquierda y "Mostrar todas las correlativas" a la derecha */}
            <div className="hidden items-center justify-between gap-4 px-4 pb-1 pt-3 sm:px-6 md:flex">
              <Legend showArrowLegend={showArrowLegendDesktop} />
              <button
                type="button"
                aria-pressed={showAllEdges}
                onClick={() => setShowAllEdges((v) => !v)}
                className={`btn shrink-0 !py-1.5 text-xs lg:text-sm ${
                  showAllEdges ? '!border-accent !bg-accent-soft !text-accent-soft-fg' : ''
                }`}
              >
                <Icon name="eye" className="h-4 w-4" />
                <span>Mostrar todas las correlativas</span>
              </button>
            </div>
          </>
        )}

        {/* Ayuda inicial chica: solo hasta la primera interacción */}
        {!hintSeen && (
          <div className="px-4 pt-2.5 sm:px-6">
            <div className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-surface py-0.5 pl-3 pr-1 text-xs text-muted md:py-1 md:pr-2">
              <span>Tocá una materia para marcar su estado y ver qué correlativas necesita o desbloquea.</span>
              <button
                type="button"
                onClick={markInteracted}
                aria-label="Ocultar ayuda"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded p-1 text-muted transition hover:bg-surface-2 hover:text-fg md:min-h-0 md:min-w-0"
              >
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Dos zonas en desktop; en "Mapa de rutas" mobile el padding inferior acompaña la altura actual de la hoja */}
        <div className="flex-1 md:flex md:items-start">
          <main
            id="contenido"
            tabIndex={-1}
            style={
              nonModalMobileSheet && selection !== null && sheetHeight > 0
                ? { paddingBottom: `${sheetHeight + 16}px` }
                : undefined
            }
            className="min-w-0 flex-1 py-3"
          >
            {view === 'mapa' ? (
              <CareerMap
                career={career}
                progress={state.statuses}
                choices={state.slotChoices}
                selection={selection}
                showAllEdges={showAllEdges}
                mobileMapMode={mobileMapMode}
                bottomSheetHeight={nonModalMobileSheet ? sheetHeight : 0}
                onSelect={handleMapCardSelect}
                onClearSelection={closePanel}
              />
            ) : (
              <ListView
                career={career}
                progress={state.statuses}
                choices={state.slotChoices}
                selection={selection}
                onSelect={handleSelect}
              />
            )}
          </main>
          {selection && (
            <DetailPanel
              career={career}
              progress={state.statuses}
              choices={state.slotChoices}
              selection={selection}
              collapsibleMobile={nonModalMobileSheet}
              sheetMode={sheetMode}
              onSheetModeChange={setSheetMode}
              onHeightChange={setSheetHeight}
              onFitRoute={nonModalMobileSheet ? handleRequestFitRoute : undefined}
              onSelect={handleSelect}
              onClose={closePanel}
              onSetStatus={handleSetStatus}
              onChooseOption={handleChooseOption}
            />
          )}
        </div>
      </div>

      {isFullscreen && !isDesktop && (
        <FullscreenMap
          career={career}
          progress={state.statuses}
          choices={state.slotChoices}
          selection={selection}
          bottomSheetHeight={selection ? sheetHeight : 0}
          fitRouteSignal={fitRouteSignal}
          onSelect={handleMapCardSelect}
          onClearSelection={closePanel}
          onClose={closeFullscreen}
        />
      )}

      <Footer careerId={career.id} planName={career.planName} />

      {pending?.kind === 'reset' && (
        <ConfirmDialog
          title="¿Reiniciar todo el progreso?"
          description="Se borra el estado de todas las materias de todas las carreras. Si querés conservarlo, exportalo antes. Esta acción no se puede deshacer."
          confirmLabel="Sí, reiniciar"
          danger
          onConfirm={confirmPending}
          onCancel={cancelPending}
        />
      )}
      {pending?.kind === 'import' && (
        <ConfirmDialog
          title="¿Importar este progreso?"
          description={`El archivo tiene ${pending.entries} ${
            pending.entries === 1 ? 'materia con progreso' : 'materias con progreso'
          }. Importarlo reemplaza tu progreso actual. Si querés conservarlo, exportalo antes.`}
          confirmLabel="Importar y reemplazar"
          onConfirm={confirmPending}
          onCancel={cancelPending}
        />
      )}
    </div>
  );
}
