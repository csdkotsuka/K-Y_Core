import { FileText, FolderKanban, Printer } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';

export type InvoiceTab = 'editor' | 'masters';

interface InvoiceBottomNavProps {
  tab: InvoiceTab;
  onChangeTab: (tab: InvoiceTab) => void;
  onPrintPdf: () => void;
}

export function InvoiceBottomNav({
  tab,
  onChangeTab,
  onPrintPdf,
}: InvoiceBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    { id: 'editor', label: '請求書作成', icon: FileText },
    { id: 'masters', label: '登録リスト', icon: FolderKanban },
    { id: 'pdf', label: 'PDF出力', icon: Printer },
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
