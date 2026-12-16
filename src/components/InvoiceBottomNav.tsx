import { Download, FileText, FolderKanban, History, Loader2 } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';

export type InvoiceTab = 'editor' | 'masters' | 'history';

interface InvoiceBottomNavProps {
  tab: InvoiceTab;
  onChangeTab: (tab: InvoiceTab) => void;
  onPrintPdf: () => void;
  exportingPdf?: boolean;
  historyCount?: number;
}

export function InvoiceBottomNav({
  tab,
  onChangeTab,
  onPrintPdf,
  exportingPdf = false,
  historyCount = 0,
}: InvoiceBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    { id: 'editor', label: '作成', icon: FileText },
    { id: 'masters', label: '登録', icon: FolderKanban },
    {
      id: 'history',
      label: '履歴',
      icon: History,
      badge: historyCount > 0 ? historyCount : undefined,
    },
    {
      id: 'pdf',
      label: exportingPdf ? '作成中...' : 'PDF保存',
      icon: exportingPdf ? Loader2 : Download,
      spinning: exportingPdf,
      disabled: exportingPdf,
    },
  ];

  return (
    <GlassBottomBar
      ariaLabel="請求書ナビゲーション"
      items={items}
      activeId={tab}
      onSelect={(id) => {
        if (id === 'pdf') {
          onPrintPdf();
        } else {
          onChangeTab(id as InvoiceTab);
        }
      }}
    />
  );
}
