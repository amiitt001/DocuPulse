import { PageEditor } from './components/viewer/PageEditor';
import { useRoute } from './hooks/useRoute';
import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { openFile, shortcut, previewTools } from './navigation';
import { importFile } from './library/media';
import { describeError } from './library/database';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import type { ScreenType, DocItem, QRPayloadType } from './types';
import { SyncProvider, useSync } from './context/SyncContext';
import { Header } from './components/common/Header';
import { BottomNav } from './components/common/BottomNav';
import { Toast } from './components/common/Toast';
import { SyncCacheModal } from './components/common/SyncCacheModal';
import { HomeScreen } from './components/home/HomeScreen';
import { DocumentViewerScreen } from './components/viewer/DocumentViewerScreen';
import { EditPdfScreen } from './components/edit/EditPdfScreen';
import { QrGeneratorScreen } from './components/qr/QrGeneratorScreen';
import { QrScannerScreen } from './components/qr/QrScannerScreen';
import { CameraScannerScreen } from './components/scanner/CameraScannerScreen';
import { FilesScreen } from './components/files/FilesScreen';
import { SettingsScreen } from './components/settings/SettingsScreen';

function AppContent() {
  const { files, failed, loading } = useSync();
  const { route, go, back: handleBack } = useRoute();
  const currentScreen = route.screen;
  const file = 'fileId' in route
    ? files.find(item => item.id === route.fileId)
    : undefined;
  const editingPage = 'fileId' in route && file?.type === 'pdf' && route.editPage && route.editPage <= file.pages
    ? route.editPage : null;
  const editPage = (page: number) => {
    if ('fileId' in route) go({ ...route, editPage: page });
  };
  const preview = currentScreen in previewTools ? previewTools[currentScreen as keyof typeof previewTools] : null;
  const picker = currentScreen === 'pdf-open' ? 'Open PDF' : currentScreen === 'pdf-edit' ? 'Edit PDF'
    : currentScreen === 'rotate' ? 'Rotate PDF' : currentScreen === 'pdf-crop' ? 'Crop PDF' : null;
  const [toastMessage, showToast] = useState<string | null>(null);

  // Handle files launched via Android native "Open with" / "Share" intents.
  useEffect(() => {
    const bridge = (window as unknown as {
      DocuPulseNative?: { consumePendingFiles: () => string };
    }).DocuPulseNative;
    if (!bridge) return;

    const consume = async () => {
      let items: Array<{ path: string; name: string; mime: string }> = [];
      try {
        items = JSON.parse(bridge.consumePendingFiles() || '[]');
      } catch {
        return;
      }
      if (!items.length) return;
      let firstOpened: DocItem | undefined;
      let imported = 0;
      let firstError = '';
      for (const item of items) {
        try {
          const response = await fetch(Capacitor.convertFileSrc(item.path));
          if (!response.ok) throw new Error('Could not read the shared file.');
          const blob = await response.blob();
          const file = new File([blob], item.name, { type: item.mime || blob.type });
          const importedFile = await importFile(file);
          firstOpened ??= importedFile;
          imported++;
        } catch (err) {
          firstError ||= describeError(err);
        }
      }
      if (firstOpened) {
        go(openFile(firstOpened));
        showToast(
          imported === 1
            ? `Opened ${firstOpened.filename}`
            : `Imported ${imported} files`,
        );
      } else if (firstError) {
        showToast(firstError);
      }
    };

    void consume();
    const listener = () => {
      void consume();
    };
    window.addEventListener('docupulse:incoming-file', listener);
    return () => window.removeEventListener('docupulse:incoming-file', listener);
  }, [go]);

  // Handle files launched via OS "Open with" (Web File Handling API).
  useEffect(() => {
    const queue = (window as unknown as {
      launchQueue?: {
        setConsumer: (consumer: (params: { files?: Array<{ getFile: () => Promise<File> }> }) => void) => void;
      };
    }).launchQueue;
    if (!queue) return;

    queue.setConsumer(async ({ files: handles }) => {
      if (!handles?.length) return;
      let firstOpened: DocItem | undefined;
      let imported = 0;
      let firstError = '';
      for (const handle of handles) {
        try {
          const importedFile = await importFile(await handle.getFile());
          firstOpened ??= importedFile;
          imported++;
        } catch (err) {
          firstError ||= describeError(err);
        }
      }
      if (firstOpened) {
        go(openFile(firstOpened));
        showToast(
          imported === 1
            ? `Opened ${firstOpened.filename}`
            : `Imported ${imported} files`,
        );
      } else if (firstError) {
        showToast(firstError);
      }
    });
  }, [go]);

  if (loading) return <p role="status" className="p-8">Opening local library…</p>;
  if (failed) return (
    <main role="alert" className="mx-auto max-w-md p-8">
      <p>Couldn’t read your library. Check browser storage permissions and try again.</p>
      <button className="mt-3 underline" onClick={() => location.reload()}>Retry</button>
    </main>
  );

  const navigateTo = (screen: ScreenType, type?: QRPayloadType) => go(shortcut(screen, files, type));
  const handleOpenFile = (item: DocItem) => go(openFile(item));

  // Screens that have their own specialized full-screen bottom bars or immersion
  const scanning = currentScreen === 'scanner' || currentScreen === 'gallery';
  const hideBottomNav =
    scanning ||
    currentScreen === 'viewer' ||
    currentScreen === 'edit-pdf' ||
    currentScreen === 'qr';

  const getHeaderMeta = () => {
    switch (currentScreen) {
      case 'viewer':
        return {
          title: 'Document Viewer',
          subtitle: file?.filename,
        };
      case 'edit-pdf':
        return {
          title: 'Edit PDF',
          subtitle: file?.filename,
        };
      case 'qr':
        return {
          title: 'QR Generator',
          subtitle: 'Zero-Cloud Engine',
        };
      case 'qr-scan':
        return {
          title: 'Scan QR Code',
          subtitle: 'On-Device Decoder',
        };
      case 'tools': return { title: 'Tools' };
      case 'files':
        return {
          title: 'Files',
          subtitle: `${files.length} items`,
        };
      case 'settings':
        return {
          title: 'Settings',
          subtitle: 'Security & Engine',
        };
      default:
        return {
          title: preview ?? picker ?? 'DocuPulse',
        };
    }
  };

  const headerMeta = getHeaderMeta();

  return (
    <div className="min-h-dvh bg-zinc-50 text-zinc-900 flex flex-col font-sans selection:bg-zinc-800 selection:text-white antialiased">
      {/* Universal Floating Header */}
      {!scanning && !(currentScreen === 'viewer' && file) && <Header
        currentScreen={currentScreen}
        title={headerMeta.title}
        subtitle={headerMeta.subtitle}
        onBack={currentScreen !== 'home' ? handleBack : undefined}
        onOpenSettings={() => navigateTo('settings')}
        onShowToast={showToast}
      />}

      {/* Primary Screen Body Container */}
      <main className="flex min-w-0 flex-1 flex-col">
        {'fileId' in route && !file && (
          <section role="alert" className="pt-32 text-center">
            <p>Document unavailable</p>
            <button className="underline" onClick={() => navigateTo('files')}>Open files</button>
          </section>
        )}
        {preview && (
          <section className="mx-auto w-full max-w-md px-4 pt-28">
            <h1 className="text-xl font-bold">{preview}</h1>
            <p className="my-4 text-sm text-zinc-600">This tool is still in development.</p>
            <button className="rounded-xl bg-zinc-900 px-4 py-3 text-sm text-white"
              onClick={() => navigateTo(currentScreen.startsWith('qr-') ? 'qr-tools' : 'pdf')}>
              Browse tools
            </button>
          </section>
        )}
        {picker && (
          <section className="mx-auto w-full max-w-2xl px-4 pt-24 pb-28">
            <h1 className="text-xl font-bold">{picker}</h1>
            <p className="my-3 text-sm text-zinc-600">
              {currentScreen === 'rotate' ? 'Select a PDF, tap a page, then choose Rotate and Save copy.'
                : currentScreen === 'pdf-crop' ? 'Select a PDF and tap the page you want to crop.'
                : 'Select a PDF from your local library.'}
            </p>
            {files.filter(item => item.type === 'pdf').map(item => (
              <button key={item.id} className="mb-2 block w-full truncate rounded-xl border border-zinc-200 p-4 text-left text-sm"
                onClick={() => go({ screen: currentScreen === 'pdf-edit' ? 'edit-pdf' : 'viewer', fileId: item.id })}>
                {item.filename}
              </button>
            ))}
            <button onClick={() => navigateTo('files')} className="mt-2 rounded-xl bg-zinc-900 px-4 py-3 text-sm text-white">Import from Files</button>
          </section>
        )}
        {currentScreen === 'tools' && (
          <section className="mx-auto w-full max-w-2xl px-4 pt-24 pb-28">
            <h1 className="mb-4 text-xl font-semibold">Tools</h1>
            {([
              ['scanner', 'Scan document'], ['gallery', 'Import photos to crop'],
              ['edit-pdf', 'Edit latest PDF'], ['qr', 'Generate QR code'], ['qr-scan', 'Scan QR code'],
            ] as const).map(([screen, label]) => (
              <button key={screen} onClick={() => navigateTo(screen)}
                className="mb-3 block w-full rounded-xl border border-zinc-200 bg-white p-4 text-left font-medium hover:bg-zinc-50">
                {label}
              </button>
            ))}
          </section>
        )}
        {(currentScreen === 'home' || currentScreen === 'pdf' || currentScreen === 'qr-tools') && (
          <HomeScreen
            mode={currentScreen}
            onNavigate={navigateTo}
            onOpenFile={handleOpenFile}
            onShowToast={showToast}
          />
        )}

        {scanning && (
          <CameraScannerScreen
            galleryOnly={currentScreen === 'gallery'}
            onBack={handleBack}
            onSaved={filename => {
              go({ screen: 'files' }, true);
              showToast(`Saved ${filename}`);
            }}
          />
        )}

        {currentScreen === 'viewer' && file && (
          <DocumentViewerScreen
            key={file.id}
            file={file}
            onBack={handleBack}
            onEdit={() => go({ screen: 'edit-pdf', fileId: file.id })}
            initialPage={'page' in route ? Math.min(file.pages, route.page ?? 1) : 1}
            onEditPage={editPage}
            onShowToast={showToast}
          />
        )}

        {currentScreen === 'edit-pdf' && file && (
          <EditPdfScreen
            key={file.id}
            file={file}
            onBack={handleBack}
            onEditPage={editPage}
            onClosePreview={() => {
              showToast('Preview closed. PDF saving is unavailable.');
              handleBack();
            }}
            onShowToast={showToast}
          />
        )}

        {route.screen === 'qr' && (
          <QrGeneratorScreen
            initialType={route.type}
            onTypeChange={type => go({ screen: 'qr', type }, true)}
            onBack={handleBack}
            onShowToast={showToast}
          />
        )}

        {route.screen === 'qr-scan' && (
          <QrScannerScreen
            onBack={handleBack}
            onShowToast={showToast}
            onOpenGenerator={type => go({ screen: 'qr', type })}
          />
        )}

        {currentScreen === 'files' && (
          <FilesScreen
            onOpenFile={handleOpenFile}
            onShowToast={showToast}
          />
        )}

        {currentScreen === 'settings' && (
          <SettingsScreen
            onBack={handleBack}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Floating Global Bottom Navigation Bar */}
      {!hideBottomNav && (
        <BottomNav
          currentScreen={currentScreen}
          onNavigate={navigateTo}
        />
      )}

      {editingPage !== null && file && (
        <PageEditor key={file.id + ':' + editingPage} file={file} number={editingPage}
          onCancel={handleBack}
          onSaved={(copy, page) => {
            go({ screen: 'viewer', fileId: copy.id, page }, true);
            showToast('Edited PDF saved to Files');
          }} />
      )}
      <SyncCacheModal />

      {/* Feedback Toast Notification */}
      <Toast
        message={toastMessage}
        onClose={() => showToast(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SyncProvider>
        <AppContent />
      </SyncProvider>
    </ErrorBoundary>
  );
}
