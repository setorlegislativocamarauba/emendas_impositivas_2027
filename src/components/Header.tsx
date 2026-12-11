import React, { useState, useEffect, useRef } from 'react';
import {
  Share2,
  CheckCircle2,
  Download,
  ChevronDown,
  Files,
  FileText,
  Loader2,
} from 'lucide-react';
import { EXERCICIO_ATUAL, PORTAL_TITULO, PORTAL_SUBTITULO } from '../config/sheetConfig';
import { useCamaraLogo } from '../utils/logoManager';
import { Emenda } from '../types/emenda';
import { exportGeralPDF, exportTodosVereadoresSeparadosPDF } from '../utils/pdfExportService';

interface HeaderProps {
  exercicio?: string;
  emendas?: Emenda[];
  onRefreshData?: () => void;
  isLoading?: boolean;
  onQuickSearch?: (query: string) => void;
  onOpenConfigModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  exercicio = EXERCICIO_ATUAL,
  emendas = [],
  onOpenConfigModal,
}) => {
  const [showShareMenu, setShowShareMenu] = useState<boolean>(false);
  const [showDownloadMenu, setShowDownloadMenu] = useState<boolean>(false);
  const [isDownloadingBatch, setIsDownloadingBatch] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const downloadMenuRef = useRef<HTMLDivElement>(null);
  const { logo } = useCamaraLogo();

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(event.target as Node)) {
        setShowDownloadMenu(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowDownloadMenu(false);
        setShowShareMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const handleDownloadSeparadas = async () => {
    setShowDownloadMenu(false);
    if (isDownloadingBatch || emendas.length === 0) return;

    setIsDownloadingBatch(true);
    try {
      const total = await exportTodosVereadoresSeparadosPDF(emendas, exercicio, (atual, qtd, vereador) => {
        setToastMessage(`Baixando PDFs separados (${atual}/${qtd}): ${vereador}...`);
      });
      showNotification(`${total} relatórios individuais em PDF baixados com sucesso!`);
    } catch (err) {
      console.error('Erro ao baixar emendas separadas:', err);
      showNotification('Não foi possível concluir o download dos relatórios separados.');
    } finally {
      setIsDownloadingBatch(false);
    }
  };

  const handleDownloadJuntas = () => {
    setShowDownloadMenu(false);
    if (isDownloadingBatch || emendas.length === 0) return;

    const ok = exportGeralPDF(emendas, exercicio);
    if (ok) {
      showNotification('Relatório completo com todas as emendas baixado com sucesso!');
    } else {
      showNotification('Não foi possível gerar o PDF consolidado.');
    }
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
      if (navigator.clipboard?.writeText) {
        navigator.clipboard
          .writeText(url)
          .then(() => showNotification('Link copiado com sucesso para a área de transferência!'))
          .catch(() => showNotification('Copie o link diretamente na barra de endereço do navegador.'));
      } else {
        showNotification('Copie o link diretamente na barra de endereço do navegador.');
      }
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
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-wrap items-center justify-between gap-2 py-2">
          <ul className="flex items-center gap-1 sm:gap-6 overflow-x-auto text-xs sm:text-sm font-semibold tracking-wide py-0.5">
            <li>
              <a href="#emendas" className="text-slate-300 hover:text-white px-2 py-1 rounded transition-colors whitespace-nowrap">
                Início
              </a>
            </li>
            <li>
              <a href="#graficos" className="text-slate-300 hover:text-white px-2 py-1 rounded transition-colors whitespace-nowrap">
                Indicadores & Gráficos
              </a>
            </li>
            <li>
              <a href="#destinos" className="text-slate-300 hover:text-white px-2 py-1 rounded transition-colors whitespace-nowrap">
                Destino dos Recursos
              </a>
            </li>
            <li>
              <a href="#autores" className="text-slate-300 hover:text-white px-2 py-1 rounded transition-colors whitespace-nowrap">
                Vereadores Autores
              </a>
            </li>
          </ul>

          <div className="relative shrink-0" ref={downloadMenuRef}>
            <button
              type="button"
              disabled={isDownloadingBatch || emendas.length === 0}
              onClick={() => setShowDownloadMenu((prev) => !prev)}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              {isDownloadingBatch ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>Download de todas as emendas</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showDownloadMenu ? 'rotate-180' : ''}`} />
            </button>

            {showDownloadMenu && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-white text-slate-800 rounded-xl shadow-2xl border border-slate-200 py-1.5 z-50">
                <button
                  type="button"
                  onClick={handleDownloadSeparadas}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-blue-50 flex items-start gap-2.5 transition-colors cursor-pointer"
                >
                  <Files className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-xs font-bold text-slate-900">
                      Baixar todas as emendas separadas
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Download automático de 1 PDF por vereador
                    </span>
                  </div>
                </button>
                <hr className="my-1 border-slate-100" />
                <button
                  type="button"
                  onClick={handleDownloadJuntas}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-blue-50 flex items-start gap-2.5 transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-xs font-bold text-slate-900">
                      Baixar todas as emendas juntas
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Download automático de 1 PDF único consolidado
                    </span>
                  </div>
                </button>
              </div>
            )}
          </div>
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
