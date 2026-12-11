import React, { useState } from 'react';
import {
  Share2,
  CheckCircle2,
} from 'lucide-react';
import { EXERCICIO_ATUAL, PORTAL_TITULO, PORTAL_SUBTITULO } from '../config/sheetConfig';
import { useCamaraLogo } from '../utils/logoManager';

interface HeaderProps {
  exercicio?: string;
  onRefreshData?: () => void;
  isLoading?: boolean;
  onQuickSearch?: (query: string) => void;
  onOpenConfigModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  exercicio = EXERCICIO_ATUAL,
  onOpenConfigModal,
}) => {
  const [showShareMenu, setShowShareMenu] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const { logo } = useCamaraLogo();

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const handleShare = (platform: 'whatsapp' | 'facebook' | 'twitter' | 'copy') => {
    const title = `Emendas Parlamentares Impositivas ${exercicio} - Câmara Municipal de Ubá`;
    const url = window.location.href;

    if (platform === 'whatsapp') {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(title + ' ' + url)}`, '_blank');
    } else if (platform === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank');
    } else if (platform === 'twitter') {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`, '_blank');
    } else if (platform === 'copy') {
      navigator.clipboard.writeText(url);
      showNotification('Link copiado com sucesso para a área de transferência!');
    }
    setShowShareMenu(false);
  };

  return (
    <header className="w-full bg-white border-b border-slate-200 shadow-xs no-print">
      {/* Main Brand & Identification Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5">
        <div className="flex flex-col md:flex-row items-center justify-between gap-5">
          {/* Official Emblem & Title - Logo com fundo 100% transparente */}
          <div className="flex items-center gap-4 text-center sm:text-left">
            <div className="shrink-0 flex items-center justify-center bg-transparent py-1 px-1.5">
              <img
                src={logo}
                alt="Brasão Oficial da Câmara Municipal de Ubá"
                className="h-16 w-auto sm:h-20 max-w-none object-contain bg-transparent"
              />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200">
                  Transparência Legislativa
                </span>
                <button
                  type="button"
                  onClick={onOpenConfigModal}
                  title="Clique para testar ou vincular o link de outra planilha"
                  className="text-xs text-slate-500 hover:text-blue-700 hover:underline font-medium transition-colors cursor-pointer"
                >
                  Exercício {exercicio}
                </button>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5">
                {PORTAL_TITULO}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 font-medium">
                {PORTAL_SUBTITULO}
              </p>
            </div>
          </div>

          {/* Quick Actions & Share */}
          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={() => setShowShareMenu(!showShareMenu)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-blue-700" />
              <span>Compartilhar</span>
            </button>

            {showShareMenu && (
              <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 text-xs">
                <button
                  onClick={() => handleShare('whatsapp')}
                  className="w-full px-3 py-2 text-left hover:bg-slate-100 flex items-center gap-2 cursor-pointer font-medium text-slate-700"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span> WhatsApp
                </button>
                <button
                  onClick={() => handleShare('facebook')}
                  className="w-full px-3 py-2 text-left hover:bg-slate-100 flex items-center gap-2 cursor-pointer font-medium text-slate-700"
                >
                  <span className="w-2 h-2 rounded-full bg-blue-600"></span> Facebook
                </button>
                <button
                  onClick={() => handleShare('twitter')}
                  className="w-full px-3 py-2 text-left hover:bg-slate-100 flex items-center gap-2 cursor-pointer font-medium text-slate-700"
                >
                  <span className="w-2 h-2 rounded-full bg-sky-500"></span> Twitter / X
                </button>
                <hr className="my-1 border-slate-100" />
                <button
                  onClick={() => handleShare('copy')}
                  className="w-full px-3 py-2 text-left hover:bg-slate-100 flex items-center gap-2 cursor-pointer font-medium text-blue-700"
                >
                  Copiar Link da Página
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <nav className="bg-slate-900 text-white border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <ul className="flex items-center gap-1 sm:gap-6 overflow-x-auto text-xs sm:text-sm font-semibold tracking-wide py-2.5">
            <li>
              <a href="#emendas" className="text-slate-300 hover:text-white px-2 py-1 rounded transition-colors">
                Início
              </a>
            </li>
            <li>
              <a href="#graficos" className="text-slate-300 hover:text-white px-2 py-1 rounded transition-colors">
                Indicadores & Gráficos
              </a>
            </li>
            <li>
              <a href="#destinos" className="text-slate-300 hover:text-white px-2 py-1 rounded transition-colors">
                Destino dos Recursos
              </a>
            </li>
            <li>
              <a href="#autores" className="text-slate-300 hover:text-white px-2 py-1 rounded transition-colors">
                Vereadores Autores
              </a>
            </li>
          </ul>
        </div>
      </nav>

      {/* Floating Notification Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-2xl border border-slate-700 flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-2 duration-200 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </header>
  );
};
