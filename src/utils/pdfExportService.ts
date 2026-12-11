import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Emenda } from '../types/emenda';
import { formatCurrency, getBaseEmendasForTotal } from './csvParser';
import { getActiveLogo } from './logoManager';
import { EXERCICIO_ATUAL } from '../config/sheetConfig';
import { findParlamentar, normalizeName } from './parlamentarService';

export interface MetricasVereadorPDF {
  totalPrevisto: number;
  totalSaude: number;
  percentualSaude: number;
  totalEmendas: number;
  comImpedimento: number;
  countOrig: number;
  countRem: number;
  totalEntidades: number;
}

/**
 * Calcula métricas consolidadas das emendas de um vereador.
 */
export function computeVereadorMetricas(emendasDoVereador: Emenda[]): MetricasVereadorPDF {
  let totalPrevisto = 0;
  let totalSaude = 0;
  let countOrig = 0;
  let countRem = 0;
  let comImpedimento = 0;
  const entidadesSet = new Set<string>();

  emendasDoVereador.forEach((e) => {
    if (!e.isNovaEmenda) {
      totalPrevisto += e.valorPrevisto;
      countOrig += 1;
    } else {
      countRem += 1;
    }

    if (e.area.toLowerCase().includes('saúde') || e.area.toLowerCase().includes('saude')) {
      totalSaude += e.valorPrevisto;
    }

    if (e.entidadeBeneficiada && e.entidadeBeneficiada.trim()) {
      entidadesSet.add(e.entidadeBeneficiada.trim());
    }

    if (e.temImpedimentoTecnico) {
      comImpedimento += 1;
    }
  });

  const percentualSaude = totalPrevisto > 0 ? (totalSaude / totalPrevisto) * 100 : 0;

  return {
    totalPrevisto,
    totalSaude,
    percentualSaude,
    countOrig,
    countRem,
    totalEmendas: emendasDoVereador.length,
    comImpedimento,
    totalEntidades: entidadesSet.size,
  };
}

/**
 * Desenha o rodapé institucional com a contagem correta de páginas em todas as folhas do PDF.
 */
function drawPdfPageNumbers(doc: jsPDF, footerText: string, rightX: number, y: number): void {
  const pageCount = (doc.internal as unknown as { getNumberOfPages: () => number }).getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(footerText, 14, y);
    doc.text(`Página ${p} de ${pageCount}`, rightX, y, { align: 'right' });
  }
}

/**
 * Gera e faz o download direto do Relatório Oficial em PDF de um Vereador.
 * Adapta automaticamente as colunas para 2025 (Impedimento + Razões) vs 2026/2027+ (Emenda Executada).
 */
export function exportVereadorPDF(
  vereadorNome: string,
  emendas: Emenda[],
  metricas: Pick<MetricasVereadorPDF, 'totalPrevisto' | 'totalSaude' | 'percentualSaude' | 'totalEmendas' | 'comImpedimento'>,
  exercicio: string = EXERCICIO_ATUAL
): boolean {
  try {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const isLayout2025 = exercicio === '2025';
    const primaryColor = [15, 35, 80] as [number, number, number]; // #0f2350
    const goldColor = [180, 130, 20] as [number, number, number];

    // Cabeçalho Institucional
    doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.rect(0, 0, 210, 30, 'F');

    // Logo / Brasão Oficial da Câmara Municipal de Ubá no lado esquerdo do título
    try {
      const activeLogo = getActiveLogo();
      doc.addImage(activeLogo, 'PNG', 14, 4.5, 22, 20.5);
    } catch (e) {
      console.warn('Erro ao carregar brasão no PDF:', e);
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.text('CÂMARA MUNICIPAL DE UBÁ - MINAS GERAIS', 39, 11);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('EMENDAS PARLAMENTARES IMPOSITIVAS', 39, 17.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`Exercício Financeiro de ${exercicio} • Lei Orçamentária Anual`, 39, 23.5);

    const now = new Date();
    const dataEmissao = `${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR')}`;
    doc.setFontSize(7.5);
    doc.text(`Emissão: ${dataEmissao}`, 196, 23.5, { align: 'right' });

    // Faixa dourada decorativa
    doc.setFillColor(goldColor[0], goldColor[1], goldColor[2]);
    doc.rect(0, 30, 210, 1.5, 'F');

    // Título do Relatório
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(`RELATÓRIO INDIVIDUAL: ${vereadorNome.toUpperCase()}`, 14, 40);

    // Box com Resumo de Métricas
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(14, 44, 182, 20, 2, 2, 'FD');

    // Coluna 1: Total Destinado
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('TOTAL DESTINADO (COTA)', 18, 50);
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(formatCurrency(metricas.totalPrevisto), 18, 58);

    // Coluna 2: Destinação Saúde
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('DESTINAÇÃO SAÚDE (MÍN. 50%)', 70, 50);
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(16, 120, 70);
    doc.text(`${formatCurrency(metricas.totalSaude)} (${metricas.percentualSaude.toFixed(1)}%)`, 70, 58);

    // Coluna 3: Quantidade de Emendas
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('TOTAL DE EMENDAS', 126, 50);

    const impInfo = metricas.comImpedimento > 0 ? ` (${metricas.comImpedimento} c/ impedimento)` : '';
    const fullTextEmendas = `${metricas.totalEmendas} emendas${impInfo}`;

    doc.setFont('helvetica', 'bold');
    let fontSizeEmendas = 10;
    doc.setFontSize(fontSizeEmendas);
    if (doc.getTextWidth(fullTextEmendas) > 66) {
      fontSizeEmendas = 8.5;
      doc.setFontSize(fontSizeEmendas);
    }

    doc.setTextColor(15, 23, 42);
    doc.text(`${metricas.totalEmendas} emendas`, 126, 58);

    if (metricas.comImpedimento > 0) {
      const emendasWidth = doc.getTextWidth(`${metricas.totalEmendas} emendas `);
      doc.setTextColor(185, 28, 28);
      doc.text(`(${metricas.comImpedimento} c/ impedimento)`, 126 + emendasWidth, 58);
    }

    if (isLayout2025) {
      const tableBody = emendas.map((e) => {
        const objetoCompleto = e.objeto + (e.remanejamentoObjeto ? `\n[Remanejamento: ${e.remanejamentoObjeto}]` : '');
        const impedimento = e.temImpedimentoTecnico ? 'Sim' : 'Não';
        const razoes = e.razoesImpedimento && e.razoesImpedimento.trim().length > 0 ? e.razoesImpedimento.trim() : '-';
        const natureza = (e.tipoDespesa && e.tipoDespesa.trim()) || '-';

        return [e.numero, e.area, natureza, objetoCompleto, e.valorPrevistoFormatado, impedimento, razoes];
      });

      autoTable(doc, {
        startY: 68,
        head: [['N.º', 'Área', 'Natureza da Despesa', 'Objeto / Finalidade', 'Valor (R$)', 'Impedimento Técnico', 'Razões Técnicas para o Impedimento']],
        body: tableBody,
        theme: 'grid',
        headStyles: {
          fillColor: [15, 35, 80],
          textColor: [255, 255, 255],
          fontSize: 7.5,
          fontStyle: 'bold',
          halign: 'left',
        },
        columnStyles: {
          0: { cellWidth: 11, halign: 'center', fontStyle: 'bold' },
          1: { cellWidth: 24, fontStyle: 'bold' },
          2: { cellWidth: 24 },
          3: { cellWidth: 45 },
          4: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
          5: { cellWidth: 19, halign: 'center', fontStyle: 'bold' },
          6: { cellWidth: 37, fontSize: 6.5 },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 5) {
            const val = String(data.cell.raw).trim().toLowerCase();
            if (val === 'sim') {
              data.cell.styles.textColor = [190, 18, 60];
              data.cell.styles.fontStyle = 'bold';
            } else if (val === 'não' || val === 'nao') {
              data.cell.styles.textColor = [22, 101, 52];
            }
          }
        },
        styles: {
          fontSize: 7,
          cellPadding: 2,
          valign: 'top',
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.2,
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        foot: [['', 'TOTAL GERAL', '', `${emendas.length} emendas relacionadas`, formatCurrency(metricas.totalPrevisto), '', '']],
        showFoot: 'lastPage',
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 7.5 },
        margin: { left: 14, right: 14 },
      });
    } else {
      const tableBody = emendas.map((e) => {
        const executada = (e.emendaExecutada && e.emendaExecutada.trim()) || '-';
        const objetoCompleto = e.objeto + (e.remanejamentoObjeto ? `\n[Remanejamento: ${e.remanejamentoObjeto}]` : '');
        const natureza = (e.tipoDespesa && e.tipoDespesa.trim()) || '-';

        return [e.numero, e.area, natureza, objetoCompleto, e.valorPrevistoFormatado, executada];
      });

      autoTable(doc, {
        startY: 68,
        head: [['N.º', 'Área', 'Natureza da Despesa', 'Objeto / Destinação', 'Valor (R$)', 'Emenda Executada']],
        body: tableBody,
        theme: 'grid',
        headStyles: {
          fillColor: [15, 35, 80],
          textColor: [255, 255, 255],
          fontSize: 7.5,
          fontStyle: 'bold',
          halign: 'left',
        },
        columnStyles: {
          0: { cellWidth: 12, halign: 'center', fontStyle: 'bold' },
          1: { cellWidth: 28, fontStyle: 'bold' },
          2: { cellWidth: 28 },
          3: { cellWidth: 64 },
          4: { cellWidth: 25, halign: 'right', fontStyle: 'bold' },
          5: { cellWidth: 25, halign: 'center', fontStyle: 'bold' },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 5) {
            const val = String(data.cell.raw).trim().toLowerCase();
            if (val === 'sim') {
              data.cell.styles.textColor = [22, 101, 52];
            } else if (val === 'não' || val === 'nao') {
              data.cell.styles.textColor = [190, 18, 60];
            }
          }
        },
        styles: {
          fontSize: 7,
          cellPadding: 2,
          valign: 'top',
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.2,
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        foot: [['', 'TOTAL GERAL', '', `${emendas.length} emendas relacionadas`, formatCurrency(metricas.totalPrevisto), '']],
        showFoot: 'lastPage',
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 7.5 },
        margin: { left: 14, right: 14 },
      });
    }

    drawPdfPageNumbers(
      doc,
      'Portal de Transparência das Emendas Parlamentares Impositivas • Câmara Municipal de Ubá - MG',
      196,
      290
    );

    const safeName = vereadorNome.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    const filename = `relatorio-emendas-${exercicio}-${safeName}.pdf`;
    doc.save(filename);
    return true;
  } catch (err) {
    console.error('Erro ao gerar PDF do vereador:', err);
    return false;
  }
}

/**
 * Gera e faz o download direto do Relatório Oficial Geral em PDF contendo todas as emendas selecionadas.
 */
export function exportGeralPDF(emendas: Emenda[], exercicio: string = EXERCICIO_ATUAL): boolean {
  try {
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    const isLayout2025 = exercicio === '2025';
    const primaryColor = [15, 35, 80] as [number, number, number];
    const goldColor = [180, 130, 20] as [number, number, number];

    // Cabeçalho Institucional
    doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.rect(0, 0, 297, 28, 'F');

    // Logo / Brasão Oficial da Câmara Municipal de Ubá
    try {
      const activeLogo = getActiveLogo();
      doc.addImage(activeLogo, 'PNG', 14, 4, 21, 19.5);
    } catch (e) {
      console.warn('Erro ao carregar brasão no PDF geral:', e);
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('CÂMARA MUNICIPAL DE UBÁ - MINAS GERAIS', 39, 10.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('EMENDAS PARLAMENTARES IMPOSITIVAS', 39, 17);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`Exercício Financeiro de ${exercicio} • Lei Orçamentária Anual`, 39, 23);

    const now = new Date();
    doc.setFontSize(7.5);
    doc.text(`Emissão: ${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR')}`, 283, 23, { align: 'right' });

    doc.setFillColor(goldColor[0], goldColor[1], goldColor[2]);
    doc.rect(0, 28, 297, 1.5, 'F');

    const totalPrevisto = getBaseEmendasForTotal(emendas).reduce((acc, e) => acc + e.valorPrevisto, 0);

    if (isLayout2025) {
      const tableBody = emendas.map((e) => [
        e.numero,
        e.vereador,
        e.area,
        e.tipoDespesa,
        e.entidadeBeneficiada || 'Administração Direta',
        e.objeto,
        e.valorPrevistoFormatado,
        e.temImpedimentoTecnico ? 'Sim' : 'Não',
        e.razoesImpedimento && e.razoesImpedimento.trim().length > 0 ? e.razoesImpedimento.trim() : '-',
      ]);

      autoTable(doc, {
        startY: 33,
        head: [['N.º', 'Vereador(a) Autor(a)', 'Área', 'Natureza da Despesa', 'Entidade / Beneficiário', 'Objeto da Emenda', 'Valor (R$)', 'Impedimento Técnico', 'Razões Técnicas para o Impedimento']],
        body: tableBody,
        theme: 'grid',
        headStyles: { fillColor: [15, 35, 80], textColor: [255, 255, 255], fontSize: 7.5, fontStyle: 'bold' },
        columnStyles: {
          0: { cellWidth: 12, halign: 'center', fontStyle: 'bold' },
          1: { cellWidth: 36, fontStyle: 'bold' },
          2: { cellWidth: 24 },
          3: { cellWidth: 22 },
          4: { cellWidth: 34, fontStyle: 'bold' },
          5: { cellWidth: 50 },
          6: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
          7: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
          8: { cellWidth: 47, fontSize: 6 },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 7) {
            const val = String(data.cell.raw).trim().toLowerCase();
            if (val === 'sim') {
              data.cell.styles.textColor = [190, 18, 60];
              data.cell.styles.fontStyle = 'bold';
            } else if (val === 'não' || val === 'nao') {
              data.cell.styles.textColor = [22, 101, 52];
            }
          }
        },
        styles: { fontSize: 7, cellPadding: 1.8, valign: 'top', lineColor: [226, 232, 240] },
        foot: [['', `TOTAL GERAL (${emendas.length} emendas)`, '', '', '', '', formatCurrency(totalPrevisto), '', '']],
        showFoot: 'lastPage',
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 7.5 },
        margin: { left: 14, right: 14 },
      });
    } else {
      const tableBody = emendas.map((e) => [
        e.numero,
        e.vereador,
        e.area,
        e.tipoDespesa,
        e.entidadeBeneficiada || 'Administração Direta',
        e.objeto,
        e.valorPrevistoFormatado,
        (e.emendaExecutada && e.emendaExecutada.trim()) || '-',
      ]);

      autoTable(doc, {
        startY: 33,
        head: [['N.º', 'Vereador(a) Autor(a)', 'Área', 'Natureza da Despesa', 'Entidade / Beneficiário', 'Objeto da Emenda', 'Valor (R$)', 'Emenda Executada']],
        body: tableBody,
        theme: 'grid',
        headStyles: { fillColor: [15, 35, 80], textColor: [255, 255, 255], fontSize: 7.5, fontStyle: 'bold' },
        columnStyles: {
          0: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
          1: { cellWidth: 44, fontStyle: 'bold' },
          2: { cellWidth: 26 },
          3: { cellWidth: 26 },
          4: { cellWidth: 44, fontStyle: 'bold' },
          5: { cellWidth: 68 },
          6: { cellWidth: 25, halign: 'right', fontStyle: 'bold' },
          7: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 7) {
            const val = String(data.cell.raw).trim().toLowerCase();
            if (val === 'sim') {
              data.cell.styles.textColor = [22, 101, 52];
            } else if (val === 'não' || val === 'nao') {
              data.cell.styles.textColor = [190, 18, 60];
            }
          }
        },
        styles: { fontSize: 7, cellPadding: 1.8, valign: 'top', lineColor: [226, 232, 240] },
        foot: [['', `TOTAL GERAL (${emendas.length} emendas)`, '', '', '', '', formatCurrency(totalPrevisto), '']],
        showFoot: 'lastPage',
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 7.5 },
        margin: { left: 14, right: 14 },
      });
    }

    drawPdfPageNumbers(doc, 'Câmara Municipal de Ubá - MG • Sistema de Transparência Orçamentária', 283, 202);

    doc.save(`relatorio-emendas-impositivas-uba-${exercicio}.pdf`);
    return true;
  } catch (err) {
    console.error('Erro ao exportar PDF geral:', err);
    return false;
  }
}

/**
 * Gera e dispara o download automático de um relatório em PDF separado para cada vereador com emendas.
 */
export async function exportTodosVereadoresSeparadosPDF(
  emendas: Emenda[],
  exercicio: string = EXERCICIO_ATUAL,
  onProgress?: (atual: number, total: number, vereador: string) => void
): Promise<number> {
  const grupos = new Map<string, { nome: string; emendas: Emenda[] }>();

  emendas.forEach((e) => {
    if (!e.vereador) return;
    const info = findParlamentar(e.vereador);
    const key = info ? `id:${info.id}` : `nome:${normalizeName(e.vereador)}`;
    const grupo = grupos.get(key) || { nome: e.vereador, emendas: [] };
    grupo.emendas.push(e);
    grupos.set(key, grupo);
  });

  const lista = Array.from(grupos.values());
  let baixados = 0;

  for (let i = 0; i < lista.length; i++) {
    const item = lista[i];
    onProgress?.(i + 1, lista.length, item.nome);
    const metricas = computeVereadorMetricas(item.emendas);
    const ok = exportVereadorPDF(item.nome, item.emendas, metricas, exercicio);
    if (ok) baixados += 1;

    if (i < lista.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  return baixados;
}
