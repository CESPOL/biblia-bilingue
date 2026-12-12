// Mapeia cada opção do select para o caminho exato do arquivo na pasta do projeto
// ATENÇÃO: Confira se o nome do arquivo em português abaixo é idêntico ao da sua pasta!
const SOURCE_FILES = {
  pt: './ACF.csv',
  en: './kjvlite_utf8.csv'
};

// Cache em memória para cada versão já carregada
const loadedSources = {
  pt: null,
  en: null
};

// Armazena os versículos combinados por "Livro__Capítulo__Versículo"
let mergedData = {};

// Armazena a lista de livros encontrados
let booksList = [];

// Armazena o alinhamento atual exclusivo da linha em Português ('left', 'center', 'right' ou 'justify')
let ptAlignMode = 'left';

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

document.addEventListener('DOMContentLoaded', () => {
  const topSourceSelect = document.getElementById('topSourceSelect');
  const mainSourceSelect = document.getElementById('mainSourceSelect');
  const modeSelect = document.getElementById('modeSelect');
  const alignButtons = document.querySelectorAll('.align-btn[data-pt-align]');

  if (topSourceSelect) topSourceSelect.addEventListener('change', handleSourceSelection);
  if (mainSourceSelect) mainSourceSelect.addEventListener('change', handleSourceSelection);

  if (modeSelect) {
    modeSelect.addEventListener('change', () => {
      if (booksList.length) renderChapter();
    });
  }

  alignButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      ptAlignMode = btn.getAttribute('data-pt-align') || 'left';

      alignButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      if (!booksList.length) return;

      const searchInput = document.getElementById('searchInput');
      if (searchInput && searchInput.value.trim()) {
        searchVerses();
      } else {
        renderChapter();
      }
    });
  });

  window.addEventListener('resize', () => {
    requestAnimationFrame(alignPtToEnglishStart);
  });
});

// Carrega uma fonte específica apenas se ainda não estiver em memória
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

// Disparado somente quando o usuário muda algum dos seletores de versão
async function handleSourceSelection() {
  const topLang = document.getElementById('topSourceSelect')?.value || '';
  const mainLang = document.getElementById('mainSourceSelect')?.value || '';
  const reader = document.getElementById('reader');
  const controls = document.getElementById('controls');

  // Exige que as duas versões sejam selecionadas antes de exibir
  if (!topLang || !mainLang) {
    if (controls) controls.style.display = 'none';
    if (reader) {
      reader.innerHTML = '<p class="empty-msg">Selecione as duas versões acima para exibir a Bíblia.</p>';
    }
    return;
  }

  if (reader) {
    reader.innerHTML = '<p class="empty-msg">Carregando versões selecionadas...</p>';
  }

  try {
    // Carrega apenas as versões escolhidas (ou pega do cache se já foram carregadas)
    await Promise.all([
      ensureSourceLoaded(topLang),
      ensureSourceLoaded(mainLang)
    ]);

    const hadBooksBefore = booksList.length > 0;
    const prevBook = document.getElementById('bookSelect')?.value || '';
    const prevChapter = document.getElementById('chapterSelect')?.value || '';

    processSelectedBibles(topLang, mainLang);

    // Mantém o livro e capítulo atuais se o usuário apenas trocou as versões de lado
    if (hadBooksBefore && prevBook) {
      const bookSelect = document.getElementById('bookSelect');
      if (bookSelect && Array.from(bookSelect.options).some(o => o.value === prevBook)) {
        bookSelect.value = prevBook;
        populateChapters(prevChapter);
      }
    }
  } catch (err) {
    if (controls) controls.style.display = 'none';
    if (reader) {
      reader.innerHTML = `<p class="empty-msg">Erro ao carregar: ${escapeHtml(err.message)}</p>`;
    }
  }
}

function cleanBibleText(raw) {
  if (!raw) return '';

  return String(raw)
    .replace(/<rf>[\s\S]*?<\/?rf>/gi, ' ')
    .replace(/\b(Heb|Gr)\.\s+[^.?!;]+[.?!;]?/g, ' ')
    .replace(/<\/?fi>/gi, '')
    .replace(/<(cm|cl|pi\d*|ts\d*|fo|fr)>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/ÔÇª/g, '...')
    .replace(/ÔÇ£|ÔÇØ/g, '"')
    .replace(/ÔÇÿ|ÔÇÖ/g, "'")
    .replace(/ÔÇö|ÔÇô/g, '—')
    .replace(/\s+/g, ' ')
    .trim();
}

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
  if (controls) controls.style.display = 'flex';
}

function populateBooks() {
  const bookSelect = document.getElementById('bookSelect');
  if (!bookSelect) return;

  bookSelect.innerHTML = booksList
    .map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`)
    .join('');
  bookSelect.onchange = () => populateChapters();
  populateChapters();
}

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

function renderChapter() {
  const book = document.getElementById('bookSelect')?.value || '';
  const chapter = document.getElementById('chapterSelect')?.value || '';
  const verses = Object.values(mergedData).filter(v => v.book === book && v.chapter === chapter);

  renderInterlinear(verses, `${book} ${chapter}`, false);
}

function searchVerses() {
  const term = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();

  if (!term) return renderChapter();

  const results = Object.values(mergedData)
    .filter(v => v.topText.toLowerCase().includes(term) || v.mainText.toLowerCase().includes(term))
    .slice(0, 60);

  renderInterlinear(results, `Resultados para "${term}"`, true);
}

function renderInterlinear(verses, title, showFullRef) {
  const reader = document.getElementById('reader');
  if (!reader) return;

  if (!verses.length) {
    reader.innerHTML = '<p class="empty-msg">Nenhum versículo encontrado.</p>';
    return;
  }

  const mode = document.getElementById('modeSelect')?.value || 'chunks';

  let html = `
    <div class="chapter-heading">${escapeHtml(title)}</div>
    <div class="interlinear-flow" data-mode="${escapeHtml(mode)}" data-pt-align="${escapeHtml(ptAlignMode)}">
  `;

  verses.forEach(v => {
    const refLabel = showFullRef ? `${v.book} ${v.chapter}:${v.verse}` : v.verse;
    const topClass = v.topLang === 'pt' ? 'verse-pt-line lang-pt' : 'verse-en-line lang-en';
    const mainClass = v.mainLang === 'pt' ? 'verse-pt-line lang-pt' : 'verse-en-line lang-en';

    html += `
      <span class="verse-unit">
        <span class="${topClass}">${escapeHtml(v.topText)}</span>
        <span class="verse-badge">${escapeHtml(refLabel)}</span><span class="${mainClass}">${escapeHtml(v.mainText)}</span>
      </span>
    `;
  });

  html += `</div>`;
  reader.innerHTML = html;

  requestAnimationFrame(alignPtToEnglishStart);
}

function alignPtToEnglishStart() {
  const flow = document.querySelector('.interlinear-flow');
  if (!flow) return;

  const flowRect = flow.getBoundingClientRect();
  const units = flow.querySelectorAll('.verse-unit');

  units.forEach(unit => {
    const ptEl = unit.querySelector('.lang-pt');
    const mainEl = unit.querySelector('.verse-badge + span');

    if (!ptEl || !mainEl) return;

    ptEl.style.marginLeft = '0px';
    ptEl.style.maxWidth = '100%';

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

    ptEl.style.marginLeft = `${safeOffset}px`;
    ptEl.style.maxWidth = `calc(100% - ${safeOffset}px)`;
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}