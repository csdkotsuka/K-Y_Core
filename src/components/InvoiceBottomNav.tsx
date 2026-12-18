import { Building2, FileText, History, ListChecks } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';

export type InvoiceTab = 'editor' | 'parties' | 'items' | 'history';

interface InvoiceBottomNavProps {
  tab: InvoiceTab;
  onChangeTab: (tab: InvoiceTab) => void;
  historyCount?: number;
}

export function InvoiceBottomNav({
  tab,
  onChangeTab,
  historyCount = 0,
}: InvoiceBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    { id: 'editor', label: '作成', icon: FileText },
    { id: 'parties', label: '振込元･先', icon: Building2 },
    { id: 'items', label: '明細', icon: ListChecks },
    {
      id: 'history',
      label: '履歴',
      icon: History,
      badge: historyCount > 0 ? historyCount : undefined,
    },
  ];

  return (
    <GlassBottomBar
      ariaLabel="請求書ナビゲーション"
      items={items}
      activeId={tab}
      onSelect={(id) => onChangeTab(id as InvoiceTab)}
    />
  );
}
