import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Download,
  Factory,
  LayoutDashboard,
  Menu,
  Package,
  RotateCcw,
  TrendingUp,
  Upload,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

export type PageId =
  | 'dashboard'
  | 'materials'
  | 'recipes'
  | 'production'
  | 'financial'
  | 'optimizer';

interface LayoutProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  mathTag: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard Geral', mathTag: 'Visão Geral', icon: LayoutDashboard },
  { id: 'materials', label: 'Matérias-Primas', mathTag: 'Razão e %', icon: Package },
  { id: 'recipes', label: 'Fichas & Preços', mathTag: 'Matriz R e K=U·R', icon: UtensilsCrossed },
  { id: 'production', label: 'Saída & Baixa', mathTag: 'C = R·P', icon: Factory },
  { id: 'financial', label: 'Ponto de Equilíbrio', mathTag: 'Função 1º Grau', icon: TrendingUp },
  { id: 'optimizer', label: 'Otimizador Linear', mathTag: 'Inequações 2×2', icon: Calculator },
];

export const Layout: React.FC<LayoutProps> = ({ activePage, onSelectPage, children }) => {
  const { didacticMode, setDidacticMode, restoreSeedData, exportJson, importJson } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = () => {
    const json = exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `matestoque-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importJson(String(reader.result ?? ''));
      setFeedback(res.ok ? 'Dados importados com sucesso!' : res.error ?? 'Erro ao importar.');
      setTimeout(() => setFeedback(null), 4000);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleRestore = () => {
    restoreSeedData();
    setFeedback('Dados de exemplo da Confeitaria restaurados!');
    setTimeout(() => setFeedback(null), 3500);
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];

  const SidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100">
      <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white">
              M
            </div>
            <span className="font-bold text-lg tracking-tight">MatEstoque</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">Confeitaria & Matemática Aplicada</p>
        </div>
        <button
          type="button"
          className="lg:hidden p-1 text-slate-400 hover:text-white"
          onClick={() => setMobileOpen(false)}
          aria-label="Fechar menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.id === activePage;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectPage(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{item.label}</div>
                <div
                  className={`text-[11px] font-mono truncate ${
                    active ? 'text-blue-100' : 'text-slate-400'
                  }`}
                >
                  {item.mathTag}
                </div>
              </div>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
            title="Exportar dados em JSON"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
            title="Importar dados de um JSON"
          >
            <Upload className="w-3.5 h-3.5" />
            Importar
          </button>
        </div>
        <button
          type="button"
          onClick={handleRestore}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Restaurar Dados de Exemplo
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={handleImportFile}
        />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar fixa em telas grandes */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Drawer mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{SidebarContent}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {currentNav.label}
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                Gestão de Estoque, Fichas Técnicas e Otimização para Pequenas Lojas
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={didacticMode}
            onClick={() => setDidacticMode(!didacticMode)}
            className={`flex items-center gap-2.5 px-3.5 py-2 rounded-full border text-xs sm:text-sm font-semibold transition-all cursor-pointer shrink-0 ${
              didacticMode
                ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">Modo Didático (Mostrar Matemática)</span>
            <span className="sm:hidden">Modo Didático</span>
            <span
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                didacticMode ? 'bg-indigo-400 justify-end' : 'bg-slate-300 justify-start'
              }`}
            >
              <span className="w-3.5 h-3.5 rounded-full bg-white shadow" />
            </span>
          </button>
        </header>

        {feedback && (
          <div className="mx-4 sm:mx-6 mt-4 px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
            {feedback}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">{children}</main>
      </div>
    </div>
  );
};
