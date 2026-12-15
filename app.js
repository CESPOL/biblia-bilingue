// Mapeia cada opção do select para o caminho exato do arquivo na pasta do projeto
const SOURCE_FILES = {
  pt: './biblialivre.csv',
  en: './kjvlite_utf8.csv',
  it: './itriveduta.csv',
  fr: './DarbyFR2.csv',
  es: './sparv.csv'
};

// Cache em memória para cada versão já carregada
const loadedSources = {
  pt: null,
  en: null,
  it: null,
  fr: null,
  es: null
};

// valores iniciais para o tamanho da fonte do texto da biblia
let topFontSizeRem = 0.82;
let mainFontSizeRem = 1.22;

// Armazena os versículos combinados por "Livro__Capítulo__Versículo"
let mergedData = {};

// Armazena a lista de livros encontrados
let booksList = [];

// Armazena o alinhamento atual da linha superior ('left', 'center', 'right' ou 'justify')
let ptAlignMode = 'left';

// Armazena o alinhamento atual da linha principal ('left', 'center', 'right' ou 'justify')
let mainAlignMode = 'left';

// Mapeia números de livros (1 a 66) para nomes em português
const BOOK_NAMES = {
  "1": "Gênesis", "2": "Êxodo", "3": "Levítico", "4": "Números", "5": "Deuteronômio",
  "6": "Josué", "7": "Juízes", "8": "Rute", "9": "1 Samuel", "10": "2 Samuel",
  "11": "1 Reis", "12": "2 Reis", "13": "1 Crônicas", "14": "2 Crônicas", "15": "Esdras",
  "16": "Neemias", "17": "Ester", "18": "Jó", "19": "Salmos", "20": "Provérbios",
  "21": "Eclesiastes", "22": "Cantares", "23": "Isaías", "24": "Jeremias", "25": "Lamentações",
  "26": "Ezequiel", "27": "Daniel", "28": "Oséias", "29": "Joel", "30": "Amós",
  "31": "Obadias", "32": "Jonas", "33": "Miquéias", "34": "Naum", "35": "Habacuque",
  "36": "Sofonias", "37": "Ageu", "38": "Zacarias", "39": "Malaquias",
  "40": "Mateus", "41": "Marcos", "42": "Lucas", "43": "João", "44": "Atos",
  "45": "Romanos", "46": "1 Coríntios", "47": "2 Coríntios", "48": "Gálatas", "49": "Efésios",
  "50": "Filipenses", "51": "Colossenses", "52": "1 Tessalonicenses", "53": "2 Tessalonicenses",
  "54": "1 Timóteo", "55": "2 Timóteo", "56": "Tito", "57": "Filemom", "58": "Hebreus",
  "59": "Tiago", "60": "1 Pedro", "61": "2 Pedro", "62": "1 João", "63": "2 João",
  "64": "3 João", "65": "Judas", "66": "Apocalipse"
};

// Conecta eventos da página, seletores de versão, alinhamentos e redimensionamento
document.addEventListener('DOMContentLoaded', () => {
  const topSourceSelect = document.getElementById('topSourceSelect');
  const mainSourceSelect = document.getElementById('mainSourceSelect');
  const topAlignButtons = document.querySelectorAll('.align-btn[data-pt-align]');
  const mainAlignButtons = document.querySelectorAll('.align-btn[data-main-align]');
  const searchInput = document.getElementById('searchInput');

  // Dispara carregamento quando a versão superior ou principal muda
  if (topSourceSelect) topSourceSelect.addEventListener('change', handleSourceSelection);
  if (mainSourceSelect) mainSourceSelect.addEventListener('change', handleSourceSelection);

  // Permite buscar pressionando Enter no campo de pesquisa
  if (searchInput) {
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') searchVerses();
    });
  }

  const topFontDown = document.getElementById('topFontDown');
  const topFontUp = document.getElementById('topFontUp');
  const mainFontDown = document.getElementById('mainFontDown');
  const mainFontUp = document.getElementById('mainFontUp');

  if (topFontDown) {
    topFontDown.addEventListener('click', () => {
      topFontSizeRem = Math.max(0.60, +(topFontSizeRem - 0.06).toFixed(2));
      applyFontSizes();
    });
  }

  if (topFontUp) {
    topFontUp.addEventListener('click', () => {
      topFontSizeRem = Math.min(1.40, +(topFontSizeRem + 0.06).toFixed(2));
      applyFontSizes();
    });
  }

  if (mainFontDown) {
    mainFontDown.addEventListener('click', () => {
      mainFontSizeRem = Math.max(0.85, +(mainFontSizeRem - 0.08).toFixed(2));
      applyFontSizes();
    });
  }

  if (mainFontUp) {
    mainFontUp.addEventListener('click', () => {
      mainFontSizeRem = Math.min(2.00, +(mainFontSizeRem + 0.08).toFixed(2));
      applyFontSizes();
    });
  }

  // Configura os 4 botões de alinhamento da linha superior (texto menor)
  topAlignButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      ptAlignMode = btn.getAttribute('data-pt-align') || 'left';

      topAlignButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      if (!booksList.length) return;

      if (searchInput && searchInput.value.trim()) {
        searchVerses();
      } else {
        renderChapter();
      }
    });
  });

  // Configura os 4 botões de alinhamento da linha principal (texto maior)
  mainAlignButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      mainAlignMode = btn.getAttribute('data-main-align') || 'left';

      mainAlignButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      if (!booksList.length) return;

      if (searchInput && searchInput.value.trim()) {
        searchVerses();
      } else {
        renderChapter();
      }
    });
  });

  // Recalcula o posicionamento horizontal da linha superior ao redimensionar a tela
  window.addEventListener('resize', () => {
    requestAnimationFrame(alignTopToMainStart);
  });
});

// Retorna ao capítulo anterior; se for o primeiro capítulo, vai para o último do livro anterior;
// se for o primeiro capítulo do primeiro livro, não faz nada.
function goToPreviousChapter() {
  const bookSelect = document.getElementById('bookSelect');
  const chapterSelect = document.getElementById('chapterSelect');
  if (!bookSelect || !chapterSelect || !booksList.length) return;

  const currentBookIndex = bookSelect.selectedIndex;
  const currentChapterIndex = chapterSelect.selectedIndex;

  if (currentChapterIndex > 0) {
    chapterSelect.selectedIndex = currentChapterIndex - 1;
    renderChapter();
    return;
  }

  if (currentBookIndex <= 0) {
    return;
  }

  bookSelect.selectedIndex = currentBookIndex - 1;
  const prevBook = bookSelect.value;
  const prevChapters = Array.from(
    new Set(
      Object.values(mergedData)
        .filter(item => item.book === prevBook)
        .map(item => item.chapter)
    )
  );

  const lastChapter = prevChapters[prevChapters.length - 1] || '';
  populateChapters(lastChapter);
}

// Avança para o próximo capítulo; se for o último do livro, vai para o primeiro do próximo livro.
function goToNextChapter() {
  const bookSelect = document.getElementById('bookSelect');
  const chapterSelect = document.getElementById('chapterSelect');
  if (!bookSelect || !chapterSelect || !booksList.length) return;

  const currentBookIndex = bookSelect.selectedIndex;
  const currentChapterIndex = chapterSelect.selectedIndex;
  const totalChapters = chapterSelect.options.length;

  if (currentChapterIndex < totalChapters - 1) {
    chapterSelect.selectedIndex = currentChapterIndex + 1;
    renderChapter();
    return;
  }

  if (currentBookIndex >= bookSelect.options.length - 1) {
    return;
  }

  bookSelect.selectedIndex = currentBookIndex + 1;
  populateChapters();
}

// Carrega uma versão específica apenas se ainda não estiver no cache em memória
async function ensureSourceLoaded(langKey) {
  if (!langKey || !SOURCE_FILES[langKey]) return null;
  if (loadedSources[langKey]) return loadedSources[langKey];

  const url = SOURCE_FILES[langKey];
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Arquivo não encontrado: ${url} (HTTP ${response.status})`);
  }

  const csvText = await response.text();
  const rows = await new Promise((resolve, reject) => {
    Papa.parse(csvText, {
      header: false,
      skipEmptyLines: true,
      complete: function(results) {
        let data = results.data || [];
        if (data.length && isNaN(parseInt(data[0][1], 10))) {
          data.shift();
        }
        resolve(data);
      },
      error: function(err) {
        reject(err);
      }
    });
  });

  loadedSources[langKey] = rows;
  return rows;
}

// Carrega e aplica as versões escolhidas mantendo livro e capítulo atuais quando já carregados
async function handleSourceSelection() {
  const topLang = document.getElementById('topSourceSelect')?.value || '';
  const mainLang = document.getElementById('mainSourceSelect')?.value || '';
  const reader = document.getElementById('reader');
  const controls = document.getElementById('controls');
  const chapterNav = document.getElementById('chapterNav');
  const chapterNavBottom = document.getElementById('chapterNavBottom');

  if (!topLang || !mainLang) {
    if (controls) controls.style.display = 'none';
    if (chapterNav) chapterNav.style.display = 'none';
    if (chapterNavBottom) chapterNavBottom.style.display = 'none';
    if (reader) {
      reader.innerHTML = '<p class="empty-msg">Selecione as duas versões acima para exibir a Bíblia.</p>';
    }
    return;
  }

  if (reader) {
    reader.innerHTML = '<p class="empty-msg">Carregando versões selecionadas...</p>';
  }

  try {
    await Promise.all([
      ensureSourceLoaded(topLang),
      ensureSourceLoaded(mainLang)
    ]);

    const hadBooksBefore = booksList.length > 0;
    const prevBook = document.getElementById('bookSelect')?.value || '';
    const prevChapter = document.getElementById('chapterSelect')?.value || '';

    processSelectedBibles(topLang, mainLang);

    if (hadBooksBefore && prevBook) {
      const bookSelect = document.getElementById('bookSelect');
      if (bookSelect && Array.from(bookSelect.options).some(o => o.value === prevBook)) {
        bookSelect.value = prevBook;
        populateChapters(prevChapter);
      }
    }
  } catch (err) {
    if (controls) controls.style.display = 'none';
    if (chapterNav) chapterNav.style.display = 'none';
    if (chapterNavBottom) chapterNavBottom.style.display = 'none';
    if (reader) {
      reader.innerHTML = `<p class="empty-msg">Erro ao carregar: ${escapeHtml(err.message)}</p>`;
    }
  }
}

// Limpa marcações e ruídos de codificação do texto bíblico
// Limpa notas/referências (<RF>...<Rf>), marcações (<FI>...<Fi>) e espaços extras
function cleanBibleText(raw) {
  if (!raw) return '';

  return String(raw)
    // Remove blocos de referência/nota <RF>...<Rf> (ou </Rf>)
    .replace(/<RF>[\s\S]*?<\/?rf>/gi, ' ')
    // Remove qualquer "Ref. Livro cap:vers..." solto caso exista fora das tags
    .replace(
      /\bRef\.\s*-?\s*(?:\d\s*)?[A-ZÀ-Úa-zà-ú]+\s+\d+:\d+(?:[-–,;\s]+\d+(?::\d+)?|\s*[-–]\s*\d+)*(?:\s*;\s*(?:\d\s*)?[A-ZÀ-Úa-zà-ú]+\s+\d+:\d+(?:[-–,;\s]+\d+(?::\d+)?)*)*/g,
      ' '
    )
    // Remove tags de itálico/acréscimo <FI> / <Fi> mantendo o texto interno
    .replace(/<\/?fi>/gi, '')
    // Remove eventuais outras tags HTML/XML remanescentes
    .replace(/<[^>]*>/g, ' ')
    // Corrige artefatos de codificação caso apareçam
    .replace(/ÔÇª/g, '...')
    .replace(/ÔÇ£|ÔÇØ/g, '"')
    .replace(/ÔÇÿ|ÔÇÖ/g, "'")
    .replace(/ÔÇö|ÔÇô/g, '—')
    // Normaliza espaços múltiplos e remove espaço antes de pontuação
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}

// Cruza os versículos das versões superior e principal escolhidas
function processSelectedBibles(topLang, mainLang) {
  const topRows = loadedSources[topLang] || [];
  const mainRows = loadedSources[mainLang] || [];

  mergedData = {};
  booksList = [];
  const bookSet = new Set();

  mainRows.forEach((row, index) => {
    if (!row || row.length < 4) return;

    const rawBook = String(row[0] || '').trim();
    const bookName = BOOK_NAMES[rawBook] || rawBook;
    const chapter = String(row[1] || '').trim();
    const verse = String(row[2] || '').trim();

    const mainText = cleanBibleText(row[3]);
    const topText = (topRows[index] && topRows[index][3]) ? cleanBibleText(topRows[index][3]) : '';

    if (!bookName || !chapter || !verse) return;

    const key = `${bookName}__${chapter}__${verse}`;
    mergedData[key] = {
      book: bookName,
      chapter,
      verse,
      topText,
      mainText,
      topLang,
      mainLang
    };

    if (!bookSet.has(bookName)) {
      bookSet.add(bookName);
      booksList.push(bookName);
    }
  });

  if (!booksList.length) {
    const reader = document.getElementById('reader');
    if (reader) {
      reader.innerHTML =
        '<p class="empty-msg">Não foi possível ler livros/capítulos/versículos. Verifique as colunas do CSV.</p>';
    }
    return;
  }

  populateBooks();

  const controls = document.getElementById('controls');
  const chapterNav = document.getElementById('chapterNav');
  const chapterNavBottom = document.getElementById('chapterNavBottom');
  if (controls) controls.style.display = 'flex';
  if (chapterNav) chapterNav.style.display = 'flex';
  if (chapterNavBottom) chapterNavBottom.style.display = 'flex';
}

// Preenche o seletor de livros
function populateBooks() {
  const bookSelect = document.getElementById('bookSelect');
  if (!bookSelect) return;

  bookSelect.innerHTML = booksList
    .map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`)
    .join('');
  bookSelect.onchange = () => populateChapters();
  populateChapters();
}

// Preenche o seletor de capítulos para o livro ativo
function populateChapters(preferredChapter = '') {
  const selectedBook = document.getElementById('bookSelect')?.value || '';
  const chapters = new Set();

  Object.values(mergedData).forEach(item => {
    if (item.book === selectedBook) chapters.add(item.chapter);
  });

  const chapterSelect = document.getElementById('chapterSelect');
  if (!chapterSelect) return;

  chapterSelect.innerHTML = Array.from(chapters)
    .map(c => `<option value="${escapeHtml(c)}">Capítulo ${escapeHtml(c)}</option>`)
    .join('');

  if (preferredChapter && chapters.has(preferredChapter)) {
    chapterSelect.value = preferredChapter;
  }

  chapterSelect.onchange = renderChapter;
  renderChapter();
}

// Renderiza o capítulo selecionado
function renderChapter() {
  const book = document.getElementById('bookSelect')?.value || '';
  const chapter = document.getElementById('chapterSelect')?.value || '';
  const verses = Object.values(mergedData).filter(v => v.book === book && v.chapter === chapter);

  renderInterlinear(verses, `${book} ${chapter}`, false);
}

// Busca versículos contendo o termo digitado nas versões carregadas
function searchVerses() {
  const term = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();

  if (!term) return renderChapter();

  const results = Object.values(mergedData)
    .filter(v => v.topText.toLowerCase().includes(term) || v.mainText.toLowerCase().includes(term))
    .slice(0, 60);

  renderInterlinear(results, `Resultados para "${term}"`, true);
}

// Renderiza os versículos com controles de alinhamento independentes
function renderInterlinear(verses, title, showFullRef) {
  const reader = document.getElementById('reader');
  const chapterNav = document.getElementById('chapterNav');
  const chapterNavBottom = document.getElementById('chapterNavBottom');
  if (!reader) return;

  const navDisplay = showFullRef ? 'none' : 'flex';
  if (chapterNav && booksList.length) chapterNav.style.display = navDisplay;
  if (chapterNavBottom && booksList.length) chapterNavBottom.style.display = navDisplay;

  if (!verses.length) {
    reader.innerHTML = '<p class="empty-msg">Nenhum versículo encontrado.</p>';
    return;
  }

  let html = `
    <div class="chapter-heading">${escapeHtml(title)}</div>
    <div class="interlinear-flow" data-pt-align="${escapeHtml(ptAlignMode)}" data-main-align="${escapeHtml(mainAlignMode)}">
  `;

  verses.forEach(v => {
    const refLabel = showFullRef ? `${v.book} ${v.chapter}:${v.verse}` : v.verse;

    html += `
      <span class="verse-unit">
        <span class="verse-top-line">${escapeHtml(v.topText)}</span>
        <span class="verse-badge">${escapeHtml(refLabel)}</span><span class="verse-main-line">${escapeHtml(v.mainText)}</span>
      </span>
    `;
  });

  html += `</div>`;
  reader.innerHTML = html;

  requestAnimationFrame(alignTopToMainStart);
}

// Posiciona a linha superior de forma independente do alinhamento do texto principal
function alignTopToMainStart() {
  const flow = document.querySelector('.interlinear-flow');
  if (!flow) return;

  const flowRect = flow.getBoundingClientRect();
  const units = flow.querySelectorAll('.verse-unit');

  units.forEach(unit => {
    const topEl = unit.querySelector('.verse-top-line');
    const mainEl = unit.querySelector('.verse-main-line');
    if (!topEl || !mainEl) return;

    topEl.style.marginLeft = '0px';
    topEl.style.width = '100%';
    topEl.style.maxWidth = '100%';

    if (ptAlignMode === 'left' && mainAlignMode === 'left') {
      const walker = document.createTreeWalker(mainEl, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          return node.nodeValue && node.nodeValue.trim().length > 0
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_REJECT;
        }
      });

      const firstTextNode = walker.nextNode();
      let firstWordLeft = mainEl.getBoundingClientRect().left;

      if (firstTextNode) {
        const text = firstTextNode.nodeValue;
        const match = text.match(/\S+/);
        if (match && typeof match.index === 'number') {
          const range = document.createRange();
          range.setStart(firstTextNode, match.index);
          range.setEnd(firstTextNode, match.index + match[0].length);
          const rect = range.getBoundingClientRect();
          if (rect && rect.width > 0) {
            firstWordLeft = rect.left;
          }
        }
      }

      const rawOffset = Math.max(0, Math.round(firstWordLeft - flowRect.left));
      const maxAllowedOffset = Math.max(0, Math.floor(flowRect.width * 0.75));
      const safeOffset = Math.min(rawOffset, maxAllowedOffset);

      topEl.style.marginLeft = `${safeOffset}px`;
      topEl.style.width = `calc(100% - ${safeOffset}px)`;
    }
  });
}

// Escapa caracteres especiais para evitar problemas de HTML na tela
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Atualiza as variáveis CSS de tamanho de fonte e recalcula o alinhamento
function applyFontSizes() {
  document.documentElement.style.setProperty('--top-font-size', `${topFontSizeRem.toFixed(2)}rem`);
  document.documentElement.style.setProperty('--main-font-size', `${mainFontSizeRem.toFixed(2)}rem`);

  const topLabel = document.getElementById('topFontLabel');
  const mainLabel = document.getElementById('mainFontLabel');
  if (topLabel) topLabel.textContent = `${Math.round(topFontSizeRem * 100)}%`;
  if (mainLabel) mainLabel.textContent = `${Math.round(mainFontSizeRem * 100)}%`;

  requestAnimationFrame(alignTopToMainStart);
}