const STORAGE_KEY = 'cyber-study-book-state-v1';
const sampleBook = {
  id: crypto.randomUUID(),
  title: 'Cyber Security Essentials',
  author: 'Shoo',
  type: 'TXT',
  createdAt: new Date().toISOString(),
  content: `Cyber security is the discipline of protecting networks, systems, and data from unauthorized access and misuse. In modern organizations, every device and every endpoint is a possible entry point, and strong defense begins with awareness, discipline, and layered controls.


A secure environment combines technical controls such as encryption, multi-factor authentication, firewalls, and monitoring. It also depends on well-trained users who can spot suspicious emails, verify unusual prompts, and report incidents early.

Threat intelligence helps defenders understand common attack patterns such as phishing, ransomware, credential theft, and social engineering. By studying attacker behavior, security teams can improve detection rules, build better response playbooks, and reduce the impact of compromise.

Zero trust is a guiding philosophy for modern architecture. Instead of assuming that internal networks are safe, zero trust treats every access request as potentially risky and verifies identity, device health, and context continuously.

The best defenders think like investigators. They preserve evidence, document changes, review logs, and test recovery plans. Prevention matters, but resilience and quick response matter just as much.

A strong cyber security practice values both proactive planning and calm execution under pressure. When a breach happens, the team that has practiced response routines will recover faster and protect critical assets more effectively.

Learning cyber security is not only about tools and tactics. It is also about building a mindset of caution, curiosity, and responsibility. Every layer of knowledge you gain becomes a shield for the systems and people you protect.

The future of security depends on professionals who can connect technology, policy, and human behavior. Study deeply, practice regularly, and prepare to defend the digital world with clarity and confidence.`,
  pages: []
};

function createInitialState() {
  return {
    books: [sampleBook],
    currentBookId: sampleBook.id,
    currentPage: 1,
    theme: 'dark',
    fontSize: 18,
    lineSpacing: 1.6,
    fontFamily: 'Georgia',
    zoom: 100,
    twoPage: false,
    searchQuery: '',
    searchResults: [],
    highlights: [],
    underlines: [],
    notes: [],
    bookmarks: [],
    favorites: [],
    history: [],
    readAloud: {
      isPlaying: false,
      currentParagraph: 0,
      currentSentence: 0,
      speed: 1,
      volume: 1,
      voiceName: '',
      activeSentence: '',
      lastBookId: null
    },
    readingTime: 0,
    lastPosition: null
  };
}

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (parsed) {
      return {
        ...createInitialState(),
        ...parsed,
        readAloud: { ...createInitialState().readAloud, ...(parsed.readAloud || {}) },
        books: (parsed.books || [sampleBook]).map((book) => ({ ...book, pages: book.pages || [] }))
      };
    }
  } catch (error) {
    console.warn('Unable to restore state', error);
  }
  return createInitialState();
}

const state = loadState();

function persistState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getCurrentBook() {
  return state.books.find((book) => book.id === state.currentBookId) || state.books[0];
}

function normalizeBook(book) {
  if (!book.pages || !book.pages.length) {
    book.pages = createPages(book.content || '');
  }
  return book;
}

function createPages(content) {
  const words = (content || '').split(/\s+/).filter(Boolean);
  const pages = [];
  let current = [];
  let currentChars = 0;
  const maxChars = 920;
  words.forEach((word) => {
    const next = currentChars + word.length + 1;
    if (current.length && next > maxChars) {
      pages.push(current.join(' '));
      current = [word];
      currentChars = word.length;
    } else {
      current.push(word);
      currentChars = next;
    }
  });
  if (current.length) pages.push(current.join(' '));
  return pages.length ? pages : [''];
}

function getPageText(book, pageIndex) {
  const bookData = normalizeBook(book);
  return bookData.pages[pageIndex - 1] || '';
}

function getAllParagraphs(book) {
  const content = book.content || '';
  return content.split(/\n{2,}/).map((item) => item.trim()).filter(Boolean);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function applyMarkup(text, replacements) {
  let content = escapeHtml(text);
  replacements.forEach((item) => {
    const pattern = new RegExp(escapeRegExp(item.text), 'gi');
    content = content.replace(pattern, (match) => `<span class="${item.className}">${match}</span>`);
  });
  return content.replace(/\n/g, '<br />');
}

function renderBookList() {
  const list = document.getElementById('bookList');
  list.innerHTML = '';
  state.books.forEach((book) => {
    const item = document.createElement('div');
    item.className = `book-item${book.id === state.currentBookId ? ' active' : ''}`;
    item.innerHTML = `<strong>${book.title}</strong><small>${book.type} · ${book.author}</small>`;
    item.addEventListener('click', () => openBook(book.id));
    list.appendChild(item);
  });
}

function renderToc() {
  const toc = document.getElementById('tocList');
  const book = getCurrentBook();
  if (!book) return;
  toc.innerHTML = '';
  const pages = normalizeBook(book).pages;
  pages.forEach((page, index) => {
    const item = document.createElement('div');
    item.className = `toc-item${state.currentPage === index + 1 ? ' active' : ''}`;
    const heading = page.split(/(?<=[.!?])\s+/)[0].slice(0, 70) || `Page ${index + 1}`;
    item.innerHTML = `<strong>${heading}</strong><small>Page ${index + 1}</small>`;
    item.addEventListener('click', () => { state.currentPage = index + 1; persistState(); render(); });
    toc.appendChild(item);
  });
}

function renderStacks() {
  const bookmarkList = document.getElementById('bookmarkList');
  const noteList = document.getElementById('noteList');
  const favoriteList = document.getElementById('favoriteList');
  const historyList = document.getElementById('historyList');

  bookmarkList.innerHTML = state.bookmarks.length ? '' : '<div class="stack-item"><strong>No bookmarks yet</strong><small>Use the bookmark button to save important pages.</small></div>';
  noteList.innerHTML = state.notes.length ? '' : '<div class="stack-item"><strong>No notes yet</strong><small>Add a note while reading to keep study points.</small></div>';
  favoriteList.innerHTML = state.favorites.length ? '' : '<div class="stack-item"><strong>No favorites</strong><small>Tap Favorite to pin a book.</small></div>';
  historyList.innerHTML = state.history.length ? '' : '<div class="stack-item"><strong>No history</strong><small>Read a page and it will appear here.</small></div>';

  state.bookmarks.forEach((bookmark) => {
    const item = document.createElement('div');
    item.className = 'stack-item';
    item.innerHTML = `<strong>Page ${bookmark.page}</strong><small>${bookmark.title}</small>`;
    bookmarkList.appendChild(item);
  });

  state.notes.forEach((note) => {
    const item = document.createElement('div');
    item.className = 'stack-item';
    item.innerHTML = `<strong>Page ${note.page}</strong><small>${note.text}</small>`;
    noteList.appendChild(item);
  });

  state.favorites.forEach((bookId) => {
    const book = state.books.find((entry) => entry.id === bookId);
    if (!book) return;
    const item = document.createElement('div');
    item.className = 'stack-item';
    item.innerHTML = `<strong>${book.title}</strong><small>${book.author}</small>`;
    favoriteList.appendChild(item);
  });

  state.history.slice(0, 4).forEach((entry) => {
    const item = document.createElement('div');
    item.className = 'stack-item';
    item.innerHTML = `<strong>${entry.title}</strong><small>Page ${entry.page}</small>`;
    historyList.appendChild(item);
  });
}

function renderSearchResults() {
  const container = document.getElementById('searchResults');
  if (!state.searchQuery.trim()) {
    container.innerHTML = '<div class="result-item"><strong>Search ready</strong><small>Search any topic, phrase, or keyword.</small></div>';
    return;
  }
  if (!state.searchResults.length) {
    container.innerHTML = '<div class="result-item"><strong>No results</strong><small>Try a different keyword or phrase.</small></div>';
    return;
  }
  container.innerHTML = '';
  state.searchResults.forEach((result, index) => {
    const item = document.createElement('div');
    item.className = 'result-item';
    item.innerHTML = `<div><strong>Page ${result.page}</strong><div class="preview">${result.preview}</div></div><small>${index + 1}</small>`;
    item.addEventListener('click', () => openSearchResult(result));
    container.appendChild(item);
  });
}

function renderReader() {
  const area = document.getElementById('readerArea');
  const book = getCurrentBook();
  const totalPages = normalizeBook(book).pages.length;
  if (!book) return;

  state.currentPage = Math.min(Math.max(1, state.currentPage), totalPages);
  const pageText = getPageText(book, state.currentPage);
  const replacements = [];

  if (state.searchQuery.trim()) {
    const regex = new RegExp(escapeRegExp(state.searchQuery), 'gi');
    const matched = pageText.match(regex);
    if (matched && matched.length) {
      replacements.push({ text: state.searchQuery, className: 'search-highlight' });
    }
  }

  state.highlights.filter((item) => item.bookId === book.id && item.page === state.currentPage).forEach((item) => {
    replacements.push({ text: item.text, className: `highlight-${item.color}` });
  });

  state.underlines.filter((item) => item.bookId === book.id && item.page === state.currentPage).forEach((item) => {
    replacements.push({ text: item.text, className: 'underline' });
  });

  const activeSentence = state.readAloud.activeSentence && state.readAloud.lastBookId === book.id ? state.readAloud.activeSentence : '';
  if (activeSentence) {
    replacements.push({ text: activeSentence, className: 'active-sentence' });
  }

  area.innerHTML = `<div class="reader-page${state.twoPage ? ' turning' : ''}" style="font-size:${state.fontSize}px; line-height:${state.lineSpacing}; font-family:${state.fontFamily}; zoom:${state.zoom / 100}">${applyMarkup(pageText, replacements)}</div>`;

  document.getElementById('statusPage').textContent = state.currentPage;
  document.getElementById('statusTotal').textContent = totalPages;
  const progress = Math.round((state.currentPage / totalPages) * 100) || 0;
  document.getElementById('statusProgress').textContent = `${progress}%`;
  document.getElementById('statusTime').textContent = `${Math.max(1, Math.round(state.readingTime / 60))} min`;
  document.getElementById('heroPages').textContent = totalPages;
  document.getElementById('heroProgress').textContent = `${progress}%`;
  document.getElementById('heroTime').textContent = `${Math.max(1, Math.round(state.readingTime / 60))} min`;
  document.getElementById('ttsStatus').textContent = `Read Aloud: ${state.readAloud.isPlaying ? 'Playing' : 'Stopped'}`;
  document.getElementById('pageJumpInput').value = state.currentPage;
  document.documentElement.style.setProperty('--reader-font-size', `${state.fontSize}px`);
  document.body.className = state.theme;
}

function renderControls() {
  document.getElementById('fontSizeRange').value = state.fontSize;
  document.getElementById('lineSpacingRange').value = state.lineSpacing;
  document.getElementById('zoomRange').value = state.zoom;
  document.getElementById('fontFamilySelect').value = state.fontFamily;
  document.getElementById('ttsSpeedRange').value = state.readAloud.speed;
  document.getElementById('ttsVolumeRange').value = state.readAloud.volume;
  renderVoiceSelect();
}

function renderVoiceSelect() {
  const select = document.getElementById('voiceSelect');
  if (!select) return;
  const voices = (window.speechSynthesis && window.speechSynthesis.getVoices()) || [];
  const currentValue = state.readAloud.voiceName || '';
  const options = voices.filter((voice) => voice.lang && voice.lang.toLowerCase().startsWith('en'));
  const selected = options.find((voice) => voice.name === currentValue) || options[0] || null;
  const currentSelectedName = selected ? selected.name : currentValue;
  select.innerHTML = '<option value="">Default Voice</option>';
  options.forEach((voice) => {
    const option = document.createElement('option');
    option.value = voice.name;
    option.textContent = `${voice.name} (${voice.lang})`;
    if (voice.name === currentSelectedName) option.selected = true;
    select.appendChild(option);
  });
  if (!currentSelectedName && options.length) {
    select.value = options[0].name;
  }
}

function render() {
  renderBookList();
  renderToc();
  renderStacks();
  renderSearchResults();
  renderReader();
  renderControls();
  persistState();
}

function openBook(bookId) {
  state.currentBookId = bookId;
  state.currentPage = state.lastPosition?.bookId === bookId ? state.lastPosition.page : 1;
  state.readAloud.lastBookId = bookId;
  addHistory(bookId, state.currentPage);
  render();
}

function addHistory(bookId, page) {
  const book = state.books.find((entry) => entry.id === bookId);
  if (!book) return;
  state.history = [{ title: book.title, page, bookId }, ...state.history.filter((entry) => entry.bookId !== bookId)].slice(0, 8);
}

function handleSearch() {
  const query = document.getElementById('searchInput').value.trim();
  state.searchQuery = query;
  if (!query) {
    state.searchResults = [];
    render();
    return;
  }
  const book = getCurrentBook();
  state.searchResults = [];
  normalizeBook(book).pages.forEach((page, index) => {
    const regex = new RegExp(escapeRegExp(query), 'gi');
    if (regex.test(page)) {
      const preview = page.slice(Math.max(0, page.search(regex) - 40), Math.max(0, page.search(regex) + 80));
      state.searchResults.push({ page: index + 1, preview: preview || page.slice(0, 100) });
    }
  });
  if (state.searchResults.length) {
    state.currentPage = state.searchResults[0].page;
  }
  render();
}

function openSearchResult(result) {
  state.currentPage = result.page;
  render();
}

function addHighlight(color) {
  const selection = window.getSelection()?.toString().trim();
  const book = getCurrentBook();
  if (!selection) {
    showToast('Select text first to add a highlight.');
    return;
  }
  state.highlights.push({ bookId: book.id, page: state.currentPage, text: selection, color });
  showToast('Highlight added.');
  render();
}

function addUnderline() {
  const selection = window.getSelection()?.toString().trim();
  const book = getCurrentBook();
  if (!selection) {
    showToast('Select text first to add an underline.');
    return;
  }
  state.underlines.push({ bookId: book.id, page: state.currentPage, text: selection });
  showToast('Underline added.');
  render();
}

function addNote() {
  const book = getCurrentBook();
  const text = prompt('Add a note for this page');
  if (!text) return;
  state.notes.push({ bookId: book.id, page: state.currentPage, text });
  showToast('Note saved.');
  render();
}

function addBookmark() {
  const book = getCurrentBook();
  state.bookmarks.push({ bookId: book.id, page: state.currentPage, title: book.title });
  showToast('Bookmark added.');
  render();
}

function toggleFavorite() {
  const book = getCurrentBook();
  if (state.favorites.includes(book.id)) {
    state.favorites = state.favorites.filter((id) => id !== book.id);
    showToast('Removed from favorites.');
  } else {
    state.favorites.push(book.id);
    showToast('Added to favorites.');
  }
  render();
}

function changeTheme(nextTheme) {
  state.theme = nextTheme;
  render();
}

function jumpToPage() {
  const value = parseInt(document.getElementById('pageJumpInput').value, 10);
  if (Number.isFinite(value)) {
    state.currentPage = Math.min(Math.max(1, value), normalizeBook(getCurrentBook()).pages.length);
    render();
  }
}

function nextPage() {
  state.currentPage += 1;
  render();
}

function prevPage() {
  state.currentPage -= 1;
  render();
}

function toggleTwoPage() {
  state.twoPage = !state.twoPage;
  render();
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen();
  } else {
    document.exitFullscreen();
  }
}

function exportNotes() {
  const payload = { highlights: state.highlights, underlines: state.underlines, notes: state.notes };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'cyber-study-notes.json';
  link.click();
  URL.revokeObjectURL(url);
  showToast('Notes exported.');
}

function importNotes(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const payload = JSON.parse(reader.result);
      state.highlights = payload.highlights || [];
      state.underlines = payload.underlines || [];
      state.notes = payload.notes || [];
      render();
      showToast('Notes imported.');
    } catch (error) {
      showToast('Import failed.');
    }
  };
  reader.readAsText(file);
}

async function handleBookUpload(file) {
  let content = '';
  const lowerName = file.name.toLowerCase();
  try {
    if (lowerName.endsWith('.pdf')) {
      content = await extractPdfText(file);
    } else if (lowerName.endsWith('.html')) {
      const html = await file.text();
      const parsed = new DOMParser().parseFromString(html, 'text/html');
      content = parsed.body.innerText || parsed.body.textContent || '';
    } else {
      content = await file.text();
    }

    const book = {
      id: crypto.randomUUID(),
      title: file.name.replace(/\.[^.]+$/, ''),
      author: 'Uploaded',
      type: file.name.split('.').pop().toUpperCase(),
      createdAt: new Date().toISOString(),
      content,
      pages: []
    };
    state.books.unshift(book);
    state.currentBookId = book.id;
    state.currentPage = 1;
    addHistory(book.id, 1);
    render();
    showToast(`Loaded ${book.title}`);
  } catch (error) {
    showToast('Unable to load file.');
  }
}

async function extractPdfText(file) {
  if (!window.pdfjsLib) throw new Error('PDF support unavailable');
  const data = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const chunks = [];
  for (let pageIndex = 1; pageIndex <= pdf.numPages; pageIndex += 1) {
    const page = await pdf.getPage(pageIndex);
    const textContent = await page.getTextContent();
    const strings = textContent.items.map((item) => item.str);
    chunks.push(strings.join(' '));
  }
  return chunks.join('\n\n');
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 1800);
}

function setupEvents() {
  document.getElementById('searchButton').addEventListener('click', handleSearch);
  document.getElementById('searchInput').addEventListener('keydown', (event) => { if (event.key === 'Enter') handleSearch(); });
  document.getElementById('fontSizeRange').addEventListener('input', (event) => { state.fontSize = Number(event.target.value); renderReader(); });
  document.getElementById('lineSpacingRange').addEventListener('input', (event) => { state.lineSpacing = Number(event.target.value); renderReader(); });
  document.getElementById('zoomRange').addEventListener('input', (event) => { state.zoom = Number(event.target.value); renderReader(); });
  document.getElementById('fontFamilySelect').addEventListener('change', (event) => { state.fontFamily = event.target.value; renderReader(); });
  document.getElementById('ttsSpeedRange').addEventListener('input', (event) => {
    state.readAloud.speed = Number(event.target.value);
    if (state.readAloud.isPlaying) {
      speechSynthesis.cancel();
      const book = getCurrentBook();
      const paragraphs = getAllParagraphs(book);
      speakParagraph(state.readAloud.currentParagraph, paragraphs);
    }
    persistState();
  });
  document.getElementById('ttsVolumeRange').addEventListener('input', (event) => {
    state.readAloud.volume = Number(event.target.value);
    if (state.readAloud.isPlaying) {
      speechSynthesis.cancel();
      const book = getCurrentBook();
      const paragraphs = getAllParagraphs(book);
      speakParagraph(state.readAloud.currentParagraph, paragraphs);
    }
    persistState();
  });
  document.getElementById('voiceSelect').addEventListener('change', (event) => {
    state.readAloud.voiceName = event.target.value;
    if (state.readAloud.isPlaying) {
      speechSynthesis.cancel();
      const book = getCurrentBook();
      const paragraphs = getAllParagraphs(book);
      speakParagraph(state.readAloud.currentParagraph, paragraphs);
    }
    persistState();
  });
  document.getElementById('bookUpload').addEventListener('change', (event) => { const [file] = event.target.files; if (file) handleBookUpload(file); });
  document.getElementById('importInput').addEventListener('change', (event) => { const [file] = event.target.files; if (file) importNotes(file); });

  document.querySelectorAll('[data-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const action = button.getAttribute('data-action');
      switch (action) {
        case 'theme': changeTheme(state.theme === 'dark' ? 'light' : 'dark'); break;
        case 'theme-light': changeTheme('light'); break;
        case 'theme-dark': changeTheme('dark'); break;
        case 'theme-sepia': changeTheme('sepia'); break;
        case 'highlight-yellow': addHighlight('yellow'); break;
        case 'underline': addUnderline(); break;
        case 'note': addNote(); break;
        case 'bookmark': addBookmark(); break;
        case 'read-aloud': toggleReadAloud(); break;
        case 'settings': showToast('Settings panel ready.'); break;
        case 'prev-page': prevPage(); break;
        case 'next-page': nextPage(); break;
        case 'jump-page': jumpToPage(); break;
        case 'favorite': toggleFavorite(); break;
        case 'two-page': toggleTwoPage(); break;
        case 'fullscreen': toggleFullscreen(); break;
        case 'export': exportNotes(); break;
        case 'import': document.getElementById('importInput').click(); break;
        case 'toggle-tts': toggleReadAloud(); break;
        case 'prev-paragraph': moveReadAloud(-1); break;
        case 'next-paragraph': moveReadAloud(1); break;
        default: break;
      }
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.target.matches('input, textarea')) return;
    switch (event.key) {
      case 'ArrowRight': nextPage(); break;
      case 'ArrowLeft': prevPage(); break;
      case 'f': toggleFullscreen(); break;
      case '/': event.preventDefault(); document.getElementById('searchInput').focus(); break;
      default: break;
    }
  });

  window.addEventListener('beforeunload', () => {
    state.lastPosition = { bookId: state.currentBookId, page: state.currentPage };
    persistState();
  });

  window.setInterval(() => {
    state.readingTime += 1;
    document.getElementById('statusTime').textContent = `${Math.max(1, Math.round(state.readingTime / 60))} min`;
    document.getElementById('heroTime').textContent = `${Math.max(1, Math.round(state.readingTime / 60))} min`;
    persistState();
  }, 60000);
}

function toggleReadAloud() {
  if (state.readAloud.isPlaying) {
    speechSynthesis.pause();
    state.readAloud.isPlaying = false;
    render();
    return;
  }
  if (speechSynthesis.paused) {
    speechSynthesis.resume();
    state.readAloud.isPlaying = true;
    render();
    return;
  }
  const book = getCurrentBook();
  state.readAloud.lastBookId = book.id;
  state.readAloud.isPlaying = true;
  const paragraphs = getAllParagraphs(book);
  const startIndex = Math.min(state.readAloud.currentParagraph, paragraphs.length - 1);
  speakParagraph(startIndex, paragraphs);
}

function moveReadAloud(step) {
  const book = getCurrentBook();
  const paragraphs = getAllParagraphs(book);
  state.readAloud.currentParagraph = Math.max(0, Math.min(paragraphs.length - 1, state.readAloud.currentParagraph + step));
  state.readAloud.currentSentence = 0;
  state.readAloud.activeSentence = '';
  if (state.readAloud.isPlaying) {
    speechSynthesis.cancel();
  }
  speakParagraph(state.readAloud.currentParagraph, paragraphs);
}

function speakParagraph(index, paragraphs) {
  const book = getCurrentBook();
  if (!paragraphs.length) return;
  const paragraph = paragraphs[index];
  const sentences = paragraph.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (!sentences.length) {
    state.readAloud.currentParagraph += 1;
    if (state.readAloud.currentParagraph < paragraphs.length) {
      speakParagraph(state.readAloud.currentParagraph, paragraphs);
    } else {
      stopReadAloud();
    }
    return;
  }

  const sentence = sentences[state.readAloud.currentSentence] || sentences[0];
  state.readAloud.activeSentence = sentence;
  const utterance = new SpeechSynthesisUtterance(sentence);
  utterance.rate = state.readAloud.speed;
  utterance.volume = state.readAloud.volume;
  utterance.lang = 'en-US';
  const voices = speechSynthesis.getVoices();
  const preferredVoice = voices.find((voice) => voice.name === state.readAloud.voiceName) || voices.find((voice) => /Samantha|Google US English|David/i.test(voice.name)) || voices.find((voice) => voice.lang.startsWith('en'));
  if (preferredVoice) utterance.voice = preferredVoice;
  utterance.onend = () => {
    state.readAloud.currentSentence += 1;
    if (state.readAloud.currentSentence >= sentences.length) {
      state.readAloud.currentSentence = 0;
      state.readAloud.currentParagraph += 1;
      if (state.readAloud.currentParagraph >= paragraphs.length) {
        stopReadAloud();
      } else {
        speakParagraph(state.readAloud.currentParagraph, paragraphs);
      }
    } else {
      speakParagraph(index, paragraphs);
    }
    render();
  };
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
  render();
}

function stopReadAloud() {
  speechSynthesis.cancel();
  state.readAloud.isPlaying = false;
  state.readAloud.activeSentence = '';
  render();
}

function initVoices() {
  if (typeof window.speechSynthesis !== 'undefined') {
    window.speechSynthesis.onvoiceschanged = () => {
      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find((entry) => entry.lang.startsWith('en') && /Samantha|Google US English|en-US|David/i.test(entry.name)) || voices.find((entry) => entry.lang.startsWith('en'));
      if (preferred) {
        state.readAloud.voiceName = preferred.name;
        renderVoiceSelect();
      }
    };
    window.speechSynthesis.onvoiceschanged();
  }
}

function boot() {
  state.books = state.books.map(normalizeBook);
  if (!state.books.length) state.books = [sampleBook];
  if (!state.currentBookId) state.currentBookId = state.books[0].id;
  state.currentPage = Math.max(1, state.currentPage || 1);
  state.lastPosition = state.lastPosition || { bookId: state.currentBookId, page: state.currentPage };
  state.readAloud.lastBookId = state.readAloud.lastBookId || state.currentBookId;
  render();
  setupEvents();
  initVoices();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(console.warn);
  }
}

boot();
