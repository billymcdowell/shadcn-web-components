import type { TemplateResult } from 'lit';
import { renderCards } from './cards.js';
import { renderChat } from './chat.js';
import { renderComponents } from './components.js';
import { renderDashboard } from './dashboard.js';

export type PreviewTab = 'cards' | 'dashboard' | 'chat' | 'components';

export const previewTabs: { id: PreviewTab; title: string }[] = [
  { id: 'cards', title: 'Cards' },
  { id: 'dashboard', title: 'Dashboard' },
  { id: 'chat', title: 'Chat' },
  { id: 'components', title: 'Components' },
];

export function renderPreview(tab: PreviewTab): TemplateResult {
  if (tab === 'cards') return renderCards();
  if (tab === 'dashboard') return renderDashboard();
  if (tab === 'chat') return renderChat();
  return renderComponents();
}
