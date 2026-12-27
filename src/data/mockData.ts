import type { QRItem } from '../types';

export const INITIAL_QR_CODES: QRItem[] = [
  {
    id: 'qr1',
    title: 'Office Guest Wi-Fi',
    subtitle: 'Wi-Fi (WPA2) • 2h ago',
    type: 'wifi',
    payload: 'WIFI:S:DocuPulse-Guest;T:WPA;P:PulseGuest2026;;',
    date: '2h ago'
  },
  {
    id: 'qr2',
    title: 'https://docupulse.local/specs',
    subtitle: 'Website URL • Yesterday',
    type: 'url',
    payload: 'https://docupulse.local/specs',
    date: 'Yesterday'
  },
  {
    id: 'qr3',
    title: 'Dr. Aris Vance (vCard)',
    subtitle: 'Contact card • Oct 12',
    type: 'contact',
    payload: 'BEGIN:VCARD\nVERSION:3.0\nN:Vance;Aris\nFN:Dr. Aris Vance\nORG:DocuPulse Labs\nTEL:+1-555-019-2834\nEMAIL:aris@docupulse.local\nEND:VCARD',
    date: 'Oct 12'
  }
];
