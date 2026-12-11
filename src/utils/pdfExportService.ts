import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Emenda } from '../types/emenda';
import { formatCurrency } from './csvParser';
import { getActiveLogo } from './logoManager';
import { EXERCICIO_ATUAL } from '../config/sheetConfig';

export interface MetricasVereadorPDF {
  totalPrevisto: number;
  totalSaude: number;
  percentualSaude: number;
  totalEmendas: number;
  comImpedimento: number;
}

/**
 * Gera e faz o download direto do Relatório Oficial em PDF de um Vereador.
 * Adapta automaticamente as colunas para 2025 (Impedimento + Razões) vs 2026/2027+ (Emenda Executada).
 */
export function exportVereadorPDF(
  vereadorNome: string,
  emendas: Emenda[],
  metricas: MetricasVereadorPDF,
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

        return [e.numero, e.area, objetoCompleto, e.valorPrevistoFormatado, impedimento, razoes];
      });

      autoTable(doc, {
        startY: 68,
        head: [['N.º', 'Área', 'Objeto / Finalidade', 'Valor (R$)', 'Impedimento Técnico', 'Razões Técnicas para o Impedimento']],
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
          2: { cellWidth: 58 },
          3: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
          4: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
          5: { cellWidth: 40, fontSize: 6.5 },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 4) {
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
        foot: [['', 'TOTAL GERAL', `${emendas.length} emendas relacionadas`, formatCurrency(metricas.totalPrevisto), '', '']],
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 7.5 },
        margin: { left: 14, right: 14 },
        didDrawPage: (data) => {
          const pageCount = (doc.internal as unknown as { getNumberOfPages: () => number }).getNumberOfPages();
          doc.setFontSize(7);
          doc.setTextColor(148, 163, 184);
          doc.text('Portal de Transparência das Emendas Parlamentares Impositivas • Câmara Municipal de Ubá - MG', 14, 290);
          doc.text(`Página ${data.pageNumber} de ${pageCount}`, 196, 290, { align: 'right' });
        },
      });
    } else {
      const tableBody = emendas.map((e) => {
        const executada = (e.emendaExecutada && e.emendaExecutada.trim()) || '-';
        const objetoCompleto = e.objeto + (e.remanejamentoObjeto ? `\n[Remanejamento: ${e.remanejamentoObjeto}]` : '');

        return [e.numero, e.area, objetoCompleto, e.valorPrevistoFormatado, executada];
      });

      autoTable(doc, {
        startY: 68,
        head: [['N.º', 'Área', 'Objeto / Destinação', 'Valor (R$)', 'Emenda Executada']],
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
          0: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
          1: { cellWidth: 32, fontStyle: 'bold' },
          2: { cellWidth: 84 },
          3: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
          4: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 4) {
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
        foot: [['', 'TOTAL GERAL', `${emendas.length} emendas relacionadas`, formatCurrency(metricas.totalPrevisto), '']],
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 7.5 },
        margin: { left: 14, right: 14 },
        didDrawPage: (data) => {
          const pageCount = (doc.internal as unknown as { getNumberOfPages: () => number }).getNumberOfPages();
          doc.setFontSize(7);
          doc.setTextColor(148, 163, 184);
          doc.text('Portal de Transparência das Emendas Parlamentares Impositivas • Câmara Municipal de Ubá - MG', 14, 290);
          doc.text(`Página ${data.pageNumber} de ${pageCount}`, 196, 290, { align: 'right' });
        },
      });
    }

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

    const totalPrevisto = emendas.reduce((acc, e) => acc + e.valorPrevisto, 0);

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
        head: [['N.º', 'Vereador(a) Autor(a)', 'Área', 'Tipo Despesa', 'Entidade / Beneficiário', 'Objeto da Emenda', 'Valor (R$)', 'Impedimento Técnico', 'Razões Técnicas para o Impedimento']],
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
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 7.5 },
        margin: { left: 14, right: 14 },
        didDrawPage: (data) => {
          const pageCount = (doc.internal as unknown as { getNumberOfPages: () => number }).getNumberOfPages();
          doc.setFontSize(7);
          doc.setTextColor(148, 163, 184);
          doc.text('Câmara Municipal de Ubá - MG • Sistema de Transparência Orçamentária', 14, 202);
          doc.text(`Página ${data.pageNumber} de ${pageCount}`, 283, 202, { align: 'right' });
        },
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
        head: [['N.º', 'Vereador(a) Autor(a)', 'Área', 'Tipo Despesa', 'Entidade / Beneficiário', 'Objeto da Emenda', 'Valor (R$)', 'Emenda Executada']],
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
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 7.5 },
        margin: { left: 14, right: 14 },
        didDrawPage: (data) => {
          const pageCount = (doc.internal as unknown as { getNumberOfPages: () => number }).getNumberOfPages();
          doc.setFontSize(7);
          doc.setTextColor(148, 163, 184);
          doc.text('Câmara Municipal de Ubá - MG • Sistema de Transparência Orçamentária', 14, 202);
          doc.text(`Página ${data.pageNumber} de ${pageCount}`, 283, 202, { align: 'right' });
        },
      });
    }

    doc.save(`relatorio-emendas-impositivas-uba-${exercicio}.pdf`);
    return true;
  } catch (err) {
    console.error('Erro ao exportar PDF geral:', err);
    return false;
  }
}
