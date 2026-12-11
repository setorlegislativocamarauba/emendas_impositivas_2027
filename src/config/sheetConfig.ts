/**
 * Configuração do Portal de Emendas Impositivas - Ubá / MG
 *
 * Para alterar o ano ou o link da planilha diretamente no GitHub Pages
 * SEM precisar recompilar o site, edite o arquivo `config.json` na raiz
 * do repositório (ao lado do `index.html`).
 */

// Ano padrão do exercício financeiro/legislativo (fallback se config.json não existir)
export const EXERCICIO_ATUAL = '2027';

// Link fixo padrão do Google Sheets (fallback se config.json não existir)
export const FIXED_GOOGLE_SHEETS_URL: string =
  'https://docs.google.com/spreadsheets/d/166dHcjAtxzQpKuqf855VOl1rY_b29u5WhJqQY97Nrw8/edit?gid=1205018761#gid=1205018761';

// Título e Subtítulo oficiais do portal
export const PORTAL_TITULO = 'Câmara Municipal de Ubá';
export const PORTAL_SUBTITULO = 'Estado de Minas Gerais';
export const PORTAL_EXERCICIO_LABEL = `Exercício ${EXERCICIO_ATUAL}`;

export interface RuntimePortalConfig {
  exercicio: string;
  googleSheetsUrl: string;
}

/**
 * Carrega configuração dinâmica em tempo de execução a partir de `./config.json`
 * (se existir ao lado do index.html no GitHub Pages) e parâmetros da URL (?ano=...&sheet=...).
 */
export async function loadRuntimeConfig(): Promise<RuntimePortalConfig> {
  let exercicio = EXERCICIO_ATUAL;
  let googleSheetsUrl = FIXED_GOOGLE_SHEETS_URL;

  try {
    const res = await fetch(`./config.json?v=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('text/html')) {
        const data = await res.json();
        if (data && typeof data === 'object') {
          if (typeof data.exercicio === 'string' && data.exercicio.trim()) {
            exercicio = data.exercicio.trim();
          }
          if (typeof data.googleSheetsUrl === 'string') {
            googleSheetsUrl = data.googleSheetsUrl.trim();
          }
        }
      }
    }
  } catch {
    // config.json é opcional; usa os valores padrão embutidos
  }

  // Sobrescrita opcional via parâmetros de URL (?ano=2027&sheet=...)
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const paramAno = params.get('ano') || params.get('exercicio');
    const paramSheet = params.get('sheet') || params.get('url');
    if (paramAno && paramAno.trim()) {
      exercicio = paramAno.trim();
    }
    if (paramSheet && paramSheet.trim()) {
      googleSheetsUrl = paramSheet.trim();
    }
  }

  return { exercicio, googleSheetsUrl };
}
