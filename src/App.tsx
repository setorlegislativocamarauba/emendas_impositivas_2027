import React, { useState, useEffect, useMemo } from 'react';
import { Header } from './components/Header';
import { FiltrosRelatorio } from './components/FiltrosRelatorio';
import { CardsMetricas } from './components/CardsMetricas';
import { GraficosEmendas } from './components/GraficosEmendas';
import { DestinoEmendas } from './components/DestinoEmendas';
import { AutoresInvestimentos } from './components/AutoresInvestimentos';
import { TabelaEmendas } from './components/TabelaEmendas';
import { ModalDetalhesEmenda } from './components/ModalDetalhesEmenda';
import { ModalVereadorEmendas } from './components/ModalVereadorEmendas';
import { SheetConfigModal } from './components/SheetConfigModal';
import { Footer } from './components/Footer';
import { DEFAULT_UBA_CSV } from './data/rawCsvData';
import { parseEmendasData, fetchSheetCsv } from './utils/csvParser';
import { exportToCSV, exportToExcel } from './utils/exportUtils';
import { exportGeralPDF } from './utils/pdfExportService';
import { Emenda, FiltrosState } from './types/emenda';
import { findParlamentar, getVereadoresAtivos, normalizeName } from './utils/parlamentarService';
import {
  EXERCICIO_ATUAL,
  FIXED_GOOGLE_SHEETS_URL,
  loadRuntimeConfig,
} from './config/sheetConfig';
import { ChevronRight, Home } from 'lucide-react';

const createInitialFiltros = (exercicio: string): FiltrosState => ({
  palavraChave: '',
  balanco: '',
  numero: '',
  exercicio,
  modalidade: '',
  autor: '',
  area: '',
  tipoDespesa: '',
  situacao: '',
});

export default function App() {
  const [exercicioAtual, setExercicioAtual] = useState<string>(EXERCICIO_ATUAL);
  const [emendas, setEmendas] = useState<Emenda[]>(() => parseEmendasData(DEFAULT_UBA_CSV));
  const [filtros, setFiltros] = useState<FiltrosState>(() => createInitialFiltros(EXERCICIO_ATUAL));
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [configuredUrl, setConfiguredUrl] = useState<string>(FIXED_GOOGLE_SHEETS_URL);
  const [customUrl, setCustomUrl] = useState<string>(FIXED_GOOGLE_SHEETS_URL);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState<boolean>(false);
  const [emendaEmDetalhes, setEmendaEmDetalhes] = useState<Emenda | null>(null);
  const [vereadorModalNome, setVereadorModalNome] = useState<string | null>(null);

  const getStorageKey = (ano: string) => {
    const pathScope = typeof window !== 'undefined' ? window.location.pathname.replace(/[^a-z0-9]/gi, '_') : 'root';
    return `uba_emendas_sheet_${pathScope}_${ano}`;
  };

  // Initialize data: load optional runtime ./config.json (so GitHub Pages can be updated without recompiling)
  useEffect(() => {
    let active = true;

    const initPortal = async () => {
      const runtime = await loadRuntimeConfig();
      if (!active) return;

      setExercicioAtual(runtime.exercicio);
      setFiltros((prev) => ({ ...prev, exercicio: runtime.exercicio }));
      setConfiguredUrl(runtime.googleSheetsUrl);
      document.title = `Câmara Municipal de Ubá - Emendas Impositivas ${runtime.exercicio} | Relatório`;

      const storageKey = getStorageKey(runtime.exercicio);
      const savedManualUrl = localStorage.getItem(storageKey) || '';

      // Priority: URL param / config.json / FIXED_GOOGLE_SHEETS_URL > manual localStorage override
      let urlToUse = runtime.googleSheetsUrl || savedManualUrl || '';

      if (urlToUse.includes('SEU_ID_DA_PLANILHA') || urlToUse.includes('...')) {
        urlToUse = '';
      }

      if (urlToUse && urlToUse.trim().length > 0) {
        setCustomUrl(urlToUse.trim());
        await loadFromUrl(urlToUse.trim(), false);
      } else {
        setCustomUrl('');
        setEmendas(parseEmendasData(DEFAULT_UBA_CSV));
      }
    };

    initPortal();

    // Keyboard shortcut to open configuration modal during testing: Alt + S or Ctrl + Shift + S
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.altKey && e.key.toLowerCase() === 's') || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 's')) {
        e.preventDefault();
        setIsConfigModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const loadFromUrl = async (url: string, persistManual = true) => {
    setIsLoading(true);
    setSyncError(null);
    try {
      const text = await fetchSheetCsv(url);
      const parsed = parseEmendasData(text);
      if (parsed.length > 0) {
        setEmendas(parsed);
        setCustomUrl(url);
        if (persistManual) {
          localStorage.setItem(getStorageKey(exercicioAtual), url);
        }
        setIsConfigModalOpen(false);
      } else {
        throw new Error('Nenhuma linha de emenda foi identificada nesta planilha.');
      }
    } catch (err: any) {
      console.warn('Falha ao sincronizar planilha online:', err);
      setSyncError(err.message || 'Erro ao sincronizar planilha.');
      setEmendas(parseEmendasData(DEFAULT_UBA_CSV));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefreshData = () => {
    const urlToUse = customUrl || configuredUrl || '';
    if (urlToUse && urlToUse.trim().length > 0) {
      loadFromUrl(urlToUse.trim(), false);
    } else {
      setEmendas(parseEmendasData(DEFAULT_UBA_CSV));
    }
  };

  // Distinct Filter options
  const autoresDisponiveis = useMemo(() => {
    const autoresMap = new Map<string, string>();
    const addAutor = (nome: string) => {
      const clean = nome.trim();
      if (!clean) return;
      const info = findParlamentar(clean);
      const key = info ? `id:${info.id}` : `nome:${normalizeName(clean)}`;
      if (!autoresMap.has(key)) {
        autoresMap.set(key, clean);
      }
    };

    emendas.forEach((e) => {
      if (e.vereador) addAutor(e.vereador);
    });
    getVereadoresAtivos().forEach((p) => addAutor(p.nomeParlamentar));

    return Array.from(autoresMap.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [emendas]);

  const areasDisponiveis = useMemo(() => {
    return Array.from(new Set(emendas.map((e) => e.area).filter(Boolean))).sort();
  }, [emendas]);

  const tiposDespesaDisponiveis = useMemo(() => {
    return Array.from(new Set(emendas.map((e) => e.tipoDespesa).filter(Boolean))).sort();
  }, [emendas]);

  // Filtered Emendas
  const emendasFiltradas = useMemo(() => {
    return emendas.filter((emenda) => {
      // Palavra-chave (Full text match)
      if (filtros.palavraChave.trim()) {
        const query = filtros.palavraChave.toLowerCase();
        const fullText = `${emenda.numero} ${emenda.vereador} ${emenda.area} ${emenda.tipoDespesa} ${emenda.objeto} ${emenda.palavraChave} ${emenda.entidadeBeneficiada || ''} ${emenda.razoesImpedimento || ''} ${emenda.remanejamentoObjeto || ''}`.toLowerCase();
        if (!fullText.includes(query)) return false;
      }

      // Número
      if (filtros.numero.trim()) {
        const cleanFiltroNum = filtros.numero.replace(/\D/g, '');
        const cleanEmendaNum = emenda.numero.replace(/\D/g, '');
        if (cleanFiltroNum && !cleanEmendaNum.includes(cleanFiltroNum)) {
          return false;
        }
      }

      // Autor / Vereador
      if (filtros.autor) {
        const infoFiltro = findParlamentar(filtros.autor);
        const infoEmenda = findParlamentar(emenda.vereador);
        const sameAutor =
          infoFiltro && infoEmenda
            ? infoFiltro.id === infoEmenda.id
            : normalizeName(emenda.vereador) === normalizeName(filtros.autor);
        if (!sameAutor) {
          return false;
        }
      }

      // Área
      if (filtros.area && emenda.area !== filtros.area) {
        return false;
      }

      // Tipo de Despesa
      if (filtros.tipoDespesa && emenda.tipoDespesa !== filtros.tipoDespesa) {
        return false;
      }

      // Situação
      if (filtros.situacao) {
        if (filtros.situacao === 'sem_impedimento' && emenda.temImpedimentoTecnico) {
          return false;
        }
        if (filtros.situacao === 'com_impedimento' && !emenda.temImpedimentoTecnico) {
          return false;
        }
        if (
          filtros.situacao === 'remanejada' &&
          (!emenda.remanejamentoObjeto || emenda.remanejamentoObjeto.trim().length === 0)
        ) {
          return false;
        }
        if (filtros.situacao === 'novas' && !emenda.isNovaEmenda) {
          return false;
        }
      }

      return true;
    });
  }, [emendas, filtros]);

  // Handlers
  const handleQuickSearch = (query: string) => {
    setFiltros((prev) => ({
      ...prev,
      palavraChave: query,
    }));
  };

  const handleSelectAutor = (autor: string) => {
    setFiltros((prev) => ({
      ...prev,
      autor: prev.autor === autor ? '' : autor,
    }));
    setTimeout(() => {
      document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  const handleSelectArea = (area: string) => {
    setFiltros((prev) => ({
      ...prev,
      area: prev.area === area ? '' : area,
    }));
    setTimeout(() => {
      document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  const handleSelectBeneficiario = (beneficiario: string) => {
    setFiltros((prev) => ({
      ...prev,
      palavraChave: beneficiario,
    }));
    setTimeout(() => {
      document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  const handleImprimirGeralPDF = () => {
    exportGeralPDF(emendasFiltradas, exercicioAtual);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      {/* Official Header */}
      <Header
        exercicio={exercicioAtual}
        emendas={emendas}
        onRefreshData={handleRefreshData}
        isLoading={isLoading}
        onQuickSearch={handleQuickSearch}
        onOpenConfigModal={() => setIsConfigModalOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 space-y-8" id="emendas">
        {/* Breadcrumbs */}
        <div className="flex items-center gap-2 text-xs text-slate-500 no-print">
          <a
            href="/"
            className="hover:text-blue-700 flex items-center gap-1 font-medium transition-colors"
          >
            <Home className="w-3.5 h-3.5" /> Início
          </a>
          <ChevronRight className="w-3 h-3 text-slate-300" />
          <span className="text-slate-800 font-bold">
            Emendas Impositivas | Exercício {exercicioAtual}
          </span>
        </div>

        {/* 1. Key Indicator KPI Cards */}
        <CardsMetricas emendas={emendasFiltradas} />

        {/* 2. Interactive Data Visualizations & Charts */}
        <GraficosEmendas
          emendas={emendasFiltradas}
          onSelectAutor={handleSelectAutor}
          onSelectArea={handleSelectArea}
          onSelectEntidade={handleSelectBeneficiario}
        />

        {/* 3. Destinations and Beneficiaries Showcase */}
        <DestinoEmendas
          emendas={emendasFiltradas}
          onSelectBeneficiario={handleSelectBeneficiario}
        />

        {/* 4. Council Members Authors Grid */}
        <AutoresInvestimentos
          emendas={emendas}
          onOpenVereadorModal={(nome) => setVereadorModalNome(nome)}
          onSelectAutor={handleSelectAutor}
          autorSelecionado={filtros.autor}
        />

        {/* 5. Filter Section and Complete List Together */}
        <section id="lista" className="space-y-4 pt-2">
          {/* Filters located directly above the list of results */}
          <FiltrosRelatorio
            filtros={filtros}
            onFiltrosChange={setFiltros}
            onResetFiltros={() => setFiltros(createInitialFiltros(exercicioAtual))}
            autoresDisponiveis={autoresDisponiveis}
            areasDisponiveis={areasDisponiveis}
            tiposDespesaDisponiveis={tiposDespesaDisponiveis}
            totalResultados={emendasFiltradas.length}
            totalGeral={emendas.length}
            onExportarCSV={() =>
              exportToCSV(emendasFiltradas, `emendas-impositivas-uba-${exercicioAtual}.csv`, exercicioAtual)
            }
            onExportarExcel={() =>
              exportToExcel(emendasFiltradas, `emendas-impositivas-uba-${exercicioAtual}.xls`, exercicioAtual)
            }
            onImprimirPDF={handleImprimirGeralPDF}
          />

          {/* Table / Cards List of Amendments */}
          <TabelaEmendas
            emendas={emendasFiltradas}
            onOpenDetalhes={(emenda) => setEmendaEmDetalhes(emenda)}
          />
        </section>
      </main>

      {/* Council Member Amendments Modal with Print / PDF */}
      <ModalVereadorEmendas
        vereadorNome={vereadorModalNome}
        emendas={emendas}
        exercicio={exercicioAtual}
        onClose={() => setVereadorModalNome(null)}
        onOpenDetalhesEmenda={(emenda) => setEmendaEmDetalhes(emenda)}
      />

      {/* Amendment Details Modal */}
      <ModalDetalhesEmenda
        emenda={emendaEmDetalhes}
        exercicio={exercicioAtual}
        onClose={() => setEmendaEmDetalhes(null)}
      />

      {/* Google Sheets Link Configuration Modal */}
      <SheetConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        currentUrl={customUrl}
        onSaveUrl={(url) => loadFromUrl(url, true)}
        onResetToDefault={() => {
          localStorage.removeItem(getStorageKey(exercicioAtual));
          if (configuredUrl) {
            setCustomUrl(configuredUrl);
            loadFromUrl(configuredUrl, false);
          } else {
            setCustomUrl('');
            setEmendas(parseEmendasData(DEFAULT_UBA_CSV));
            setIsConfigModalOpen(false);
          }
        }}
        isLoading={isLoading}
        error={syncError}
        totalLoaded={emendas.length}
        totalVereadores={autoresDisponiveis.length}
      />

      {/* Institutional Footer */}
      <Footer />
    </div>
  );
}
