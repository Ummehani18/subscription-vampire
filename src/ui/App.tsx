import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { applyMapping, parseStatement, type ColumnMapping } from '../core/parseStatement';
import sampleStatement from '../../data/sample-statement.csv?raw';
import { appReducer, initialState } from './appState';
import ClearDataButton from './components/ClearDataButton';
import ColumnMapper from './components/ColumnMapper';
import Dashboard from './components/Dashboard';
import { browserDownloadDeps, downloadText, revokeAll, todayIso } from './download';
import { STAKE_LIST_FILENAME, STAKE_LIST_MIME, buildStakeListMarkdown, hasStaked } from './stakeList';
import PrivacyBadge from './components/PrivacyBadge';
import SiteHeader from './components/SiteHeader';
import InfoModal from './components/InfoModal';
import PageWebs from './components/PageWebs';
import type { InfoKey } from './components/infoContent';
import SplashScreen from './components/SplashScreen';
import UploadZone from './components/UploadZone';
import { readStatementFile } from './fileIntake';
import { containerClassFor } from './layout';

export default function App() {
  const [state, dispatch] = useReducer(appReducer, initialState);
  // The splash covers the app for 3 s on every page load. The app is already mounted underneath, so nothing waits for it.
  const [splash, setSplash] = useState(true);
  const [info, setInfo] = useState<InfoKey | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const appRef = useRef<HTMLDivElement>(null);
  const endSplash = useCallback(() => setSplash(false), []);
  const closeInfo = useCallback(() => setInfo(null), []);
  const covered = splash || info !== null;
  useEffect(() => {
    // Keep the covered app out of the Tab order and the accessibility tree while the splash or a modal is on top.
    const node = appRef.current;
    if (!node) return;
    if (covered) node.setAttribute('inert', '');
    else node.removeAttribute('inert');
  }, [covered]);
  const containerWidth = containerClassFor(state.stage, state.vampires.length > 0);
  /** Object URLs created by Export, revoked by "Clear all data" (Req 9.3) or when the app unmounts. */
  const exportUrls = useRef<string[]>([]);

  useEffect(
    () => () => {
      revokeAll(exportUrls.current, (url) => URL.revokeObjectURL(url));
      exportUrls.current = [];
    },
    [],
  );

  const handleExport = () => {
    if (!hasStaked(state.vampires, state.decisions)) return;
    const markdown = buildStakeListMarkdown(state.vampires, state.decisions, state.counted, todayIso());
    exportUrls.current.push(downloadText(markdown, STAKE_LIST_FILENAME, STAKE_LIST_MIME, browserDownloadDeps));
  };

  const handleClear = () => {
    revokeAll(exportUrls.current, (url) => URL.revokeObjectURL(url));
    exportUrls.current = [];
    dispatch({ type: 'reset' });
  };

  const handleFile = async (file: File) => {
    dispatch({ type: 'readStarted' });
    const read = await readStatementFile(file);
    if (read.ok) dispatch({ type: 'statementParsed', result: parseStatement(read.text) });
    else dispatch({ type: 'fileRejected', error: read.error });
  };

  const handleSample = () => {
    // The sample is bundled into the app, so loading it makes no network request.
    dispatch({ type: 'statementParsed', result: parseStatement(sampleStatement) });
  };

  const handleMapping = (mapping: ColumnMapping) => {
    if (!state.mapping) return;
    dispatch({ type: 'mappingApplied', result: applyMapping(state.mapping.rawRows, state.mapping.headers, mapping) });
  };

  const onDashboard = state.stage === 'dashboard' && state.vampires.length > 0;

  return (
    <>
    {info && !splash && <InfoModal key={info} which={info} onClose={closeInfo} />}
    {splash && <SplashScreen onDone={endSplash} />}
    <PageWebs />
    <div
      id="top"
      ref={appRef}
      aria-hidden={covered ? true : undefined}
      className={`relative z-10 mx-auto flex min-h-screen w-full ${containerWidth} flex-col gap-8 px-3 py-6 sm:px-4 lg:px-6 ${onDashboard ? 'has-tabbar has-sidebar' : ''}`}
    >
      <SiteHeader
        showNav={state.stage === 'upload'}
        hideOnDesktop={onDashboard}
        onOpen={setInfo}
        onToggleDrawer={onDashboard ? () => setDrawerOpen((open) => !open) : undefined}
        drawerOpen={drawerOpen}
      />

      <main className="flex flex-col gap-6">
        {state.stage === 'upload' && (
          <UploadZone onFile={handleFile} onSample={handleSample} busy={state.busy} error={state.uploadError} />
        )}

        {state.stage === 'mapping' && state.mapping && (
          <ColumnMapper
            headers={state.mapping.headers}
            rawRows={state.mapping.rawRows}
            problem={state.mapping.problem}
            onApply={handleMapping}
            onCancel={handleClear}
          />
        )}

        {state.stage === 'dashboard' && (
          <Dashboard
            vampires={state.vampires}
            decisions={state.decisions}
            counted={state.counted}
            skippedRows={state.skippedRows}
            onDecide={(key, decision) => dispatch({ type: 'decide', key, decision })}
            onCount={(key) => dispatch({ type: 'count', key })}
            onUndo={(key) => dispatch({ type: 'undo', key })}
            onExport={handleExport}
            onClear={handleClear}
            drawerOpen={drawerOpen}
            onDrawerClose={closeDrawer}
          />
        )}

        {/* On the dashboard from 1024 px the sidebar has its own "Clear all data", so this one hides (index.css). */}
        {state.stage !== 'upload' && <ClearDataButton onClear={handleClear} />}
        {state.stage !== 'upload' && (
          <div className="privacy-footer">
            <PrivacyBadge />
          </div>
        )}
      </main>
    </div>
    </>
  );
}
