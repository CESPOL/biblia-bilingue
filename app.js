// Armazena as linhas brutas do CSV em português
let biblePt = [];

// Armazena as linhas brutas do CSV em inglês
let bibleEn = [];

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

// Conecta os eventos de arquivos, selects e dos 4 botões de alinhamento do português
document.addEventListener('DOMContentLoaded', () => {
  // Busca os elementos principais na página
  const csvPt = document.getElementById('csvPt');
  const csvEn = document.getElementById('csvEn');
  const modeSelect = document.getElementById('modeSelect');
  const orderSelect = document.getElementById('orderSelect');
  const alignButtons = document.querySelectorAll('.align-btn[data-pt-align]');

  // Registra o evento de upload do CSV em português
  if (csvPt) csvPt.addEventListener('change', (e) => loadCSV(e.target.files[0], 'pt'));

  // Registra o evento de upload do CSV em inglês
  if (csvEn) csvEn.addEventListener('change', (e) => loadCSV(e.target.files[0], 'en'));

  // Re-renderiza o capítulo quando o modo de exibição muda
  if (modeSelect) modeSelect.addEventListener('change', () => renderChapter());

  // Re-renderiza o capítulo quando a ordem PT/EN muda
  if (orderSelect) orderSelect.addEventListener('change', () => renderChapter());

  // Percorre os 4 botões de alinhamento para ativar o clique de cada um
  alignButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      // Lê o modo de alinhamento definido no atributo data-pt-align do botão clicado
      ptAlignMode = btn.getAttribute('data-pt-align') || 'left';

      // Atualiza a classe visual .active apenas no botão clicado
      alignButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Re-renderiza o conteúdo atual aplicando o novo alinhamento na linha em português
      const searchInput = document.getElementById('searchInput');
      if (searchInput && searchInput.value.trim()) {
        searchVerses();
      } else {
        renderChapter();
      }
    });
  });

  // Recalcula o deslocamento horizontal do português quando a janela é redimensionada
  window.addEventListener('resize', () => {
    requestAnimationFrame(alignPtToEnglishStart);
  });
});

// Remove tags e caracteres mal codificados do texto bíblico
function cleanBibleText(raw) {
  // Retorna vazio se não houver texto
  if (!raw) return '';

  // Limpa marcações, notas e ruídos de codificação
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

// Lê o CSV usando PapaParse e chama processBibles() quando ambos os idiomas estiverem carregados
function loadCSV(file, lang) {
  // Encerra se nenhum arquivo foi escolhido
  if (!file) return;

  // Faz o parse UTF-8 do CSV
  Papa.parse(file, {
    header: false,
    skipEmptyLines: true,
    encoding: "UTF-8",
    complete: function(results) {
      let rows = results.data || [];

      // Remove linha de cabeçalho caso a coluna 1 não seja numérica
      if (rows.length && isNaN(parseInt(rows[0][1]))) {
        rows.shift();
      }

      // Guarda as linhas no array correspondente ao idioma
      if (lang === 'pt') biblePt = rows;
      if (lang === 'en') bibleEn = rows;

      // Processa os dados quando PT e EN estiverem prontos
      if (biblePt.length && bibleEn.length) {
        processBibles();
      }
    }
  });
}

// Cruza os versículos PT e EN e exibe os controles da aplicação
function processBibles() {
  mergedData = {};
  booksList = [];
  const bookSet = new Set();

  // Percorre cada linha do CSV em português
  biblePt.forEach((row, index) => {
    // Ignora linhas incompletas
    if (!row || row.length < 4) return;

    const rawBook = String(row[0] || '').trim();
    const bookName = BOOK_NAMES[rawBook] || rawBook;
    const chapter = String(row[1] || '').trim();
    const verse = String(row[2] || '').trim();

    const textPt = cleanBibleText(row[3]);
    const textEn = (bibleEn[index] && bibleEn[index][3]) ? cleanBibleText(bibleEn[index][3]) : '';

    // Exige livro, capítulo e versículo válidos
    if (!bookName || !chapter || !verse) return;

    const key = `${bookName}__${chapter}__${verse}`;
    mergedData[key] = { book: bookName, chapter, verse, pt: textPt, en: textEn };

    // Registra o livro na lista caso ainda não exista
    if (!bookSet.has(bookName)) {
      bookSet.add(bookName);
      booksList.push(bookName);
    }
  });

  // Exibe mensagem caso nenhum livro tenha sido identificado
  if (!booksList.length) {
    const reader = document.getElementById('reader');
    if (reader) {
      reader.innerHTML =
        '<p class="empty-msg">Não foi possível ler livros/capítulos/versículos. Verifique a estrutura das colunas do CSV.</p>';
    }
    return;
  }

  populateBooks();

  // Exibe a barra de controles
  const controls = document.getElementById('controls');
  if (controls) controls.style.display = 'flex';
}

// Preenche o seletor de livros
function populateBooks() {
  const bookSelect = document.getElementById('bookSelect');
  if (!bookSelect) return;

  bookSelect.innerHTML = booksList
    .map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`)
    .join('');
  bookSelect.onchange = populateChapters;
  populateChapters();
}

// Preenche o seletor de capítulos para o livro selecionado
function populateChapters() {
  const selectedBook = document.getElementById('bookSelect')?.value || '';
  const chapters = new Set();

  // Coleta os capítulos pertencentes ao livro escolhido
  Object.values(mergedData).forEach(item => {
    if (item.book === selectedBook) chapters.add(item.chapter);
  });

  const chapterSelect = document.getElementById('chapterSelect');
  if (!chapterSelect) return;

  chapterSelect.innerHTML = Array.from(chapters)
    .map(c => `<option value="${escapeHtml(c)}">Capítulo ${escapeHtml(c)}</option>`)
    .join('');
  chapterSelect.onchange = renderChapter;
  renderChapter();
}

// Renderiza o capítulo selecionado no livro atual
function renderChapter() {
  const book = document.getElementById('bookSelect')?.value || '';
  const chapter = document.getElementById('chapterSelect')?.value || '';
  const verses = Object.values(mergedData).filter(v => v.book === book && v.chapter === chapter);

  renderInterlinear(verses, `${book} ${chapter}`, false);
}

// Busca versículos em PT ou EN contendo o termo digitado
function searchVerses() {
  const term = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();

  // Volta ao capítulo atual se o campo estiver vazio
  if (!term) return renderChapter();

  const results = Object.values(mergedData)
    .filter(v => v.pt.toLowerCase().includes(term) || v.en.toLowerCase().includes(term))
    .slice(0, 60);

  renderInterlinear(results, `Resultados para "${term}"`, true);
}

// Renderiza os versículos em fluxo contínuo com português em cima e inglês em baixo
function renderInterlinear(verses, title, showFullRef) {
  const reader = document.getElementById('reader');
  if (!reader) return;

  // Exibe mensagem caso nenhum versículo seja encontrado
  if (!verses.length) {
    reader.innerHTML = '<p class="empty-msg">Nenhum versículo encontrado.</p>';
    return;
  }

  const mode = document.getElementById('modeSelect')?.value || 'chunks';
  const order = document.getElementById('orderSelect')?.value || 'pt-top-en-bottom';
  const isPtTop = order === 'pt-top-en-bottom';

  let html = `
    <div class="chapter-heading">${escapeHtml(title)}</div>
    <div class="interlinear-flow" data-mode="${escapeHtml(mode)}" data-pt-align="${escapeHtml(ptAlignMode)}">
  `;

  // Percorre cada versículo em sequência contínua sem forçar quebra de parágrafo entre versículos
  verses.forEach(v => {
    const refLabel = showFullRef ? `${v.book} ${v.chapter}:${v.verse}` : v.verse;
    const topText = isPtTop ? v.pt : v.en;
    const bottomText = isPtTop ? v.en : v.pt;
    const topClass = isPtTop ? 'verse-pt-line lang-pt' : 'verse-en-line lang-en';
    const bottomClass = isPtTop ? 'verse-en-line lang-en' : 'verse-pt-line lang-pt';

    html += `
      <span class="verse-unit">
        <span class="${topClass}">${escapeHtml(topText)}</span>
        <span class="verse-badge">${escapeHtml(refLabel)}</span><span class="${bottomClass}">${escapeHtml(bottomText)}</span>
      </span>
    `;
  });

  html += `</div>`;
  reader.innerHTML = html;

  // Posiciona o início do português alinhado ao ponto de início do versículo em inglês na tela
  requestAnimationFrame(alignPtToEnglishStart);
}

// Alinha o início horizontal do texto em Português ao ponto onde o versículo em Inglês começa
// Alinha o início do texto em Português exatamente à primeira palavra do versículo em Inglês
function alignPtToEnglishStart() {
  const flow = document.querySelector('.interlinear-flow');
  if (!flow) return;

  const flowRect = flow.getBoundingClientRect();
  const units = flow.querySelectorAll('.verse-unit');

  // Percorre cada unidade para medir onde começa a primeira palavra do texto em inglês
  units.forEach(unit => {
    const ptEl = unit.querySelector('.lang-pt');
    const enEl = unit.querySelector('.verse-en-line');

    // Ignora unidades incompletas
    if (!ptEl || !enEl) return;

    // Reseta o deslocamento anterior antes de medir
    ptEl.style.marginLeft = '0px';
    ptEl.style.maxWidth = '100%';

    // Localiza o primeiro nó de texto não vazio dentro do elemento em inglês
    const walker = document.createTreeWalker(enEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.nodeValue && node.nodeValue.trim().length > 0
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      }
    });

    const firstTextNode = walker.nextNode();
    let firstWordLeft = enEl.getBoundingClientRect().left;

    // Usa um Range para pegar a posição exata da primeira palavra visível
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

    // Aplica o deslocamento à esquerda e ajusta a largura máxima até o limite da página
    ptEl.style.marginLeft = `${safeOffset}px`;
    ptEl.style.maxWidth = `calc(100% - ${safeOffset}px)`;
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