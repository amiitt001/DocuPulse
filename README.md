# DocuPulse

DocuPulse is a React and TypeScript prototype for scanning documents, editing PDFs and generating QR codes. It uses Vite, Tailwind CSS and a production PWA service worker.

## Run locally

Use Node.js 22.18 or newer and npm. No API key or environment file is required.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. See [.env.example](.env.example) for the optional development setting.

## Verify changes

- `npm test` runs the navigation, document, scanner and OpenCV tests using Node's test runner.
- `npm run lint` checks strict TypeScript types.
- `npm run build` builds the app and service worker into `dist/`.
- `npm run preview` serves the production build locally.

## Routes

Home (`/`) shows all tools. Use `/pdf` or `/qr` to focus on a category. Direct links work with browser history. When deploying, configure your host to serve `index.html` for application paths.

| Screen | URL |
| --- | --- |
| Library, scanner, tools, settings | `/files`, `/scanner`, `/tools`, `/settings` |
| Images to PDF | `/pdf/images-to-pdf` |
| PDF selection | `/pdf/view`, `/pdf/crop`, `/pdf/rotate`, `/pdf/edit` |
| Document viewer and page editor | `/pdf/view/:id`, `/pdf/view/:id?edit=2` |
| PDF page grid | `/pdf/edit/:id` |
| QR generator | `/qr/generate`, `/qr/generate/wifi` and other supported formats |
| Preview tools | `/pdf/merge`, `/pdf/split`, `/pdf/compress`, `/pdf/to-images`, `/qr/scan`, `/qr/location` |

Document URLs reference files on this browser and device. They do not share a document. QR links contain the format only.

## Local library

Go to **Files → Import** to add PDFs, JPEGs, PNGs or WebP images. Multiple files can be selected at once. Each successful import gets a thumbnail and a separate copy of the original. Duplicate names receive a numeric suffix. Password-protected PDFs are unsupported.

Select a file to preview it. Its menu supports rename, duplicate, pin, download and confirmed deletion. Renaming preserves the extension. Search matches filenames, and filters include PDFs, images and pinned files. Storage totals count the original bytes and thumbnails, excluding database overhead.

Data lives in IndexedDB for this browser profile and origin. Switching ports or browsers opens a separate library. Clearing site data or losing browser storage can remove local copies. Keep backups. There is no app-level encryption or cloud sync.

## Scan documents

Open **Scan Document** on HTTPS or localhost and allow camera access. The scanner requests a rear-facing camera at up to 3840 × 2160 and saves the actual video frame resolution. Switch cameras or use the torch when supported. The grid is a guide and is excluded from the saved image.

**Single** opens review after capture. In **Batch**, capture multiple pages and select **Review**. Step between pages to retake or remove a page, or add more. Save a single page as a JPEG or PDF and multiple pages as one PDF. Review drafts are temporary until saved to Files.

Use **Gallery** if the camera is unavailable. **Images to PDF** opens a photo-only flow without camera access. Gallery photos are rendered to JPEG on a white background for the scan. Use Files → Import to preserve originals.

## Crop and enhance

In scan review, choose a page and select **Crop & enhance**. OpenCV checks brightness, paper color and straight edges for a page boundary. **Auto-crop** detects the corners and previews the straightened page. Select **Adjust** to refine it or **Apply** to keep the crop. If it misses the page, drag each corner or focus its handle and use the arrow keys. **Reset** returns to the full frame.

Choose a filter, clockwise rotation and JPEG quality. **Preview** shows the actual encoded result and size. **Apply** updates only the selected page. **Cancel** leaves the previous edit intact. The original is kept in the draft for further adjustments until you save or discard it. Unedited pages bypass crop processing.

Processing runs locally in a web worker. Detection uses a smaller image. Edited pages are limited to 4096 pixels on the long side and about 12 megapixels to limit memory use. The production offline cache includes the OpenCV worker (about 15 MB).

## PDF reading and edits

Scroll vertically to read a PDF. Tap any page or choose **Edit page** to crop, rotate or filter it. **Save copy** opens a new PDF with the selected page rendered as an image. That page loses selectable text and interactive elements. Keep the original for those features. Cropping is not secure redaction.

QR generation and bulk PDF reordering are still previews. The production service worker caches the application and PDF worker. Some sample images and fonts require network access.

## Code map

- `src/library/database.ts` defines Dexie tables, transactions, search and storage totals.
- `src/components/crop/` contains the boundary detector, perspective correction, image filters and crop editor.
- `src/components/scanner/` handles camera access and scan review. `src/library/scans.ts` assembles the output.
- `src/library/media.ts` handles image decoding, PDF.js rendering, thumbnails and downloads.
- `src/context/SyncContext.tsx` subscribes to library changes.
- `src/navigation.ts` defines routes, history and shortcut selection.
- `src/types.ts` and `src/documents.ts` define document metadata, pages and scan drafts.
- `src/App.tsx` connects routes to screens.

[Portfolio](https://www.amitverma.dev/)
