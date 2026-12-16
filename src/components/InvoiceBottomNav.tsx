import { Download, FileText, FolderKanban, Loader2 } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';

export type InvoiceTab = 'editor' | 'masters';

interface InvoiceBottomNavProps {
  tab: InvoiceTab;
  onChangeTab: (tab: InvoiceTab) => void;
  onPrintPdf: () => void;
  exportingPdf?: boolean;
}

export function InvoiceBottomNav({
  tab,
  onChangeTab,
  onPrintPdf,
  exportingPdf = false,
}: InvoiceBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    { id: 'editor', label: '請求書作成', icon: FileText },
    { id: 'masters', label: '登録リスト', icon: FolderKanban },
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
