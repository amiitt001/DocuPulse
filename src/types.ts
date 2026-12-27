export type ScreenType = 
  | 'home'
  | 'pdf'
  | 'qr-tools'
  | 'merge'
  | 'split'
  | 'compress'
  | 'rotate'
  | 'pdf-images'
  | 'qr-scan'
  | 'qr-location'
  | 'pdf-open'
  | 'pdf-crop'
  | 'pdf-edit'
  | 'viewer'
  | 'scanner'
  | 'gallery'
  | 'edit-pdf'
  | 'qr'
  | 'files'
  | 'tools'
  | 'settings';

export type HomeMode = 'home' | 'pdf' | 'qr-tools';

export type QRPayloadType = 'url' | 'text' | 'wifi' | 'contact' | 'email' | 'phone' | 'location';

export type QRErrorCorrection = 'L' | 'M' | 'Q' | 'H';

export type QRModuleStyle = 'square' | 'dots' | 'smooth';

export type DocumentFilter = 'original' | 'magic' | 'grayscale' | 'bw' | 'warm';

export interface DocItem {
  id: string;
  filename: string;
  pages: number;
  size: string;
  date: string;
  type: 'pdf' | 'image' | 'qr';
  qrType?: QRPayloadType;
  tag?: string;
  isLocked?: boolean;
  isOcr?: boolean;
  rawText?: string;
}

export interface QRItem {
  id: string;
  title: string;
  subtitle: string;
  type: QRPayloadType;
  payload: string;
  date: string;
}

export interface DocumentPage {
  id: number;
  pageNum: number;
  rotation: number;
}

export interface PageCardItem extends DocumentPage {
  title: string;
  type: string;
  isSelected: boolean;
  statBadge?: string;
  footerLabel: string;
}
