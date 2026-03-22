// ===========================
// Anime Next Watch Generator
// Uses Jikan API v4 (https://api.jikan.moe/v4)
// ===========================

// --- API Configuration ---
const API_BASE = 'https://api.jikan.moe/v4';
const RATE_LIMIT_MS = 1000; // Jikan allows ~3 req/sec, we play safe

// --- State ---
let currentPage = 1;
let currentMode = 'trending'; // 'trending' | 'genre' | 'search' | 'toprated'
let currentGenreId = '';
let currentSearchQuery = '';
let isLoading = false;
let hasNextPage = false;
let lastRequestTime = 0;

// --- DOM Elements ---
const animeGrid = document.getElementById('anime-grid');
const loadingEl = document.getElementById('loading');
const errorEl = document.getElementById('error-message');
const loadMoreContainer = document.getElementById('load-more-container');
const btnLoadMore = document.getElementById('btn-load-more');
const btnTopRated = document.getElementById('btn-top-rated');
const btnTrending = document.getElementById('btn-trending');
const genreSelect = document.getElementById('genre-select');
const searchInput = document.getElementById('search-input');
const resultsTitle = document.getElementById('results-title');
const resultsCount = document.getElementById('results-count');
const btnRetry = document.getElementById('btn-retry');

// ===========================
// Rate-limited Fetch
// ===========================
async function rateLimitedFetch(url) {
    const now = Date.now();
    const timeSinceLastRequest = now - lastRequestTime;

    if (timeSinceLastRequest < RATE_LIMIT_MS) {
        await new Promise(resolve =>
            setTimeout(resolve, RATE_LIMIT_MS - timeSinceLastRequest)
        );
    }

    lastRequestTime = Date.now();
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }

    return response.json();
}

// ===========================
// API Functions
// ===========================

// Fetch top/trending anime
async function fetchTopAnime(page = 1) {
    const url = `${API_BASE}/top/anime?page=${page}&limit=20`;
    return rateLimitedFetch(url);
}

// Fetch anime by genre
async function fetchAnimeByGenre(genreId, page = 1) {
    const url = `${API_BASE}/anime?genres=${genreId}&order_by=score&sort=desc&page=${page}&limit=20`;
    return rateLimitedFetch(url);
}

// Search anime by name
async function searchAnime(query, page = 1) {
    const url = `${API_BASE}/anime?q=${encodeURIComponent(query)}&order_by=score&sort=desc&page=${page}&limit=20`;
    return rateLimitedFetch(url);
}

// Fetch all genres
async function fetchGenres() {
    const url = `${API_BASE}/genres/anime`;
    return rateLimitedFetch(url);
}

// ===========================
// Rendering Functions
// ===========================

// Create a single anime card element
function createAnimeCard(anime, index) {
    const card = document.createElement('div');
    card.classList.add('anime-card');
    card.style.animationDelay = `${index * 0.05}s`;

    // Get data safely
    const title = anime.title_english || anime.title || 'Unknown Title';
    const imageUrl = anime.images?.jpg?.large_image_url || anime.images?.jpg?.image_url || '';
    const score = anime.score ? anime.score.toFixed(2) : 'N/A';
    const episodes = anime.episodes || '?';
    const type = anime.type || '—';
    const status = anime.status || '—';
    const rank = anime.rank || null;
    const synopsis = anime.synopsis || 'No synopsis available.';
    const genres = anime.genres || [];

    card.innerHTML = `
        <div class="anime-card-image">
            <img src="${imageUrl}" alt="${title}" loading="lazy">
            ${rank ? `<span class="anime-card-rank">#${rank}</span>` : ''}
            <span class="anime-card-score">⭐ ${score}</span>
        </div>
        <div class="anime-card-body">
            <h3 class="anime-card-title">${title}</h3>
            <div class="anime-card-meta">
                <span>📺 ${type}</span>
                <span>🎬 ${episodes} eps</span>
                <span>${status === 'Currently Airing' ? '🟢 Airing' : '✅ ' + status}</span>
            </div>
            <div class="anime-card-genres">
                ${genres.slice(0, 3).map(g => `<span class="genre-tag">${g.name}</span>`).join('')}
            </div>
            <div class="anime-card-synopsis">
                <button class="synopsis-toggle" onclick="toggleSynopsis(this)">
                    📖 Synopsis <span class="arrow">▼</span>
                </button>
                <div class="synopsis-text">${synopsis}</div>
            </div>
        </div>
    `;

    return card;
}

// Render anime cards into the grid
function renderAnimeCards(animeList, append = false) {
    if (!append) {
        animeGrid.innerHTML = '';
    }

    const startIndex = append ? animeGrid.children.length : 0;

    animeList.forEach((anime, i) => {
        const card = createAnimeCard(anime, startIndex + i);
        animeGrid.appendChild(card);
    });
}

// Show skeleton loading cards
function showSkeletons(count = 8) {
    animeGrid.innerHTML = '';
    for (let i = 0; i < count; i++) {
        const skeleton = document.createElement('div');
        skeleton.classList.add('skeleton-card');
        skeleton.innerHTML = `
            <div class="skeleton-image"></div>
            <div class="skeleton-body">
                <div class="skeleton-line"></div>
                <div class="skeleton-line short"></div>
                <div class="skeleton-line"></div>
            </div>
        `;
        animeGrid.appendChild(skeleton);
    }
}

// ===========================
// Synopsis Toggle
// ===========================
function toggleSynopsis(button) {
    const synopsisText = button.nextElementSibling;
    const isOpen = synopsisText.classList.contains('expanded');

    if (isOpen) {
        synopsisText.classList.remove('expanded');
        button.classList.remove('open');
    } else {
        synopsisText.classList.add('expanded');
        button.classList.add('open');
    }
}

// ===========================
// UI State Management
// ===========================
function showLoading() {
    isLoading = true;
    loadingEl.style.display = 'flex';
    errorEl.style.display = 'none';
    loadMoreContainer.style.display = 'none';
}

function hideLoading() {
    isLoading = false;
    loadingEl.style.display = 'none';
}

function showError(message) {
    errorEl.style.display = 'block';
    errorEl.querySelector('p').textContent = message || '⚠️ Something went wrong. Please try again later.';
    loadingEl.style.display = 'none';
    loadMoreContainer.style.display = 'none';
}

function hideError() {
    errorEl.style.display = 'none';
}

function updateResultsInfo(title, totalItems) {
    resultsTitle.textContent = title;
    if (totalItems !== undefined) {
        resultsCount.textContent = `Showing ${animeGrid.querySelectorAll('.anime-card').length} anime`;
    } else {
        resultsCount.textContent = '';
    }
}

function updateActiveButton(mode) {
    btnTopRated.classList.remove('btn-active');
    btnTrending.classList.remove('btn-active');

    if (mode === 'trending') {
        btnTrending.classList.remove('btn-secondary');
        btnTrending.classList.add('btn-active');
        btnTopRated.classList.remove('btn-active');
        btnTopRated.classList.add('btn-secondary');
    } else if (mode === 'toprated') {
        btnTopRated.classList.remove('btn-secondary');
        btnTopRated.classList.add('btn-active');
        btnTrending.classList.remove('btn-active');
        btnTrending.classList.add('btn-secondary');
    } else {
        btnTopRated.classList.remove('btn-active');
        btnTopRated.classList.add('btn-secondary');
        btnTrending.classList.remove('btn-active');
        btnTrending.classList.add('btn-secondary');
    }
}

// ===========================
// Core Data Loading
// ===========================
async function loadAnime(append = false) {
    if (isLoading) return;

    try {
        if (!append) {
            showSkeletons();
        }
        showLoading();

        let data;
        switch (currentMode) {
            case 'trending':
                data = await fetchTopAnime(currentPage);
                updateResultsInfo('🔥 Trending Anime', data.pagination?.items?.total);
                break;
            case 'toprated':
                data = await fetchTopAnime(currentPage);
                updateResultsInfo('⭐ Top Rated Anime', data.pagination?.items?.total);
                break;
            case 'genre':
                data = await fetchAnimeByGenre(currentGenreId, currentPage);
                const selectedGenreName = genreSelect.options[genreSelect.selectedIndex]?.text || 'Genre';
                updateResultsInfo(`🎭 ${selectedGenreName}`, data.pagination?.items?.total);
                break;
            case 'search':
                data = await searchAnime(currentSearchQuery, currentPage);
                updateResultsInfo(`🔍 Results for "${currentSearchQuery}"`, data.pagination?.items?.total);
                break;
        }

        hideLoading();
        hideError();

        if (data.data && data.data.length > 0) {
            renderAnimeCards(data.data, append);
            hasNextPage = data.pagination?.has_next_page || false;
            loadMoreContainer.style.display = hasNextPage ? 'flex' : 'none';
        } else if (!append) {
            animeGrid.innerHTML = '<p style="text-align:center; color: var(--text-muted); grid-column: 1/-1; padding: 2rem;">No anime found. Try a different search or filter.</p>';
            loadMoreContainer.style.display = 'none';
        }

        // Update count after render
        const cardCount = animeGrid.querySelectorAll('.anime-card').length;
        if (cardCount > 0) {
            resultsCount.textContent = `Showing ${cardCount} anime`;
        }

    } catch (error) {
        console.error('Error loading anime:', error);
        hideLoading();
        if (!append) {
            animeGrid.innerHTML = '';
        }
        showError('⚠️ Failed to load anime. The API might be rate-limited — please wait a moment and try again.');
    }
}

// ===========================
// Genre Loading
// ===========================
async function loadGenres() {
    try {
        const data = await fetchGenres();
        if (data.data) {
            data.data.forEach(genre => {
                const option = document.createElement('option');
                option.value = genre.mal_id;
                option.textContent = genre.name;
                genreSelect.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error loading genres:', error);
        // Genres will just stay as "All Genres" only
    }
}

// ===========================
// Event Handlers
// ===========================

// Trending button
btnTrending.addEventListener('click', () => {
    if (currentMode === 'trending') return;
    currentMode = 'trending';
    currentPage = 1;
    currentGenreId = '';
    currentSearchQuery = '';
    genreSelect.value = '';
    searchInput.value = '';
    updateActiveButton('trending');
    loadAnime();
});

// Top Rated button
btnTopRated.addEventListener('click', () => {
    if (currentMode === 'toprated') return;
    currentMode = 'toprated';
    currentPage = 1;
    currentGenreId = '';
    currentSearchQuery = '';
    genreSelect.value = '';
    searchInput.value = '';
    updateActiveButton('toprated');
    loadAnime();
});

// Genre selector
genreSelect.addEventListener('change', () => {
    const genreId = genreSelect.value;
    if (genreId === '') {
        // All genres → go back to trending
        currentMode = 'trending';
        currentGenreId = '';
        updateActiveButton('trending');
    } else {
        currentMode = 'genre';
        currentGenreId = genreId;
        updateActiveButton('genre');
    }
    currentPage = 1;
    searchInput.value = '';
    currentSearchQuery = '';
    loadAnime();
});

// Search input with debounce
let searchTimeout;
searchInput.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    const query = searchInput.value.trim();

    searchTimeout = setTimeout(() => {
        if (query.length >= 3) {
            currentMode = 'search';
            currentSearchQuery = query;
            currentPage = 1;
            genreSelect.value = '';
            currentGenreId = '';
            updateActiveButton('search');
            loadAnime();
        } else if (query.length === 0) {
            // Reset to trending
            currentMode = 'trending';
            currentSearchQuery = '';
            currentPage = 1;
            updateActiveButton('trending');
            loadAnime();
        }
    }, 500);
});

// Load More button
btnLoadMore.addEventListener('click', () => {
    if (!hasNextPage || isLoading) return;
    currentPage++;
    loadAnime(true);
});

// Retry button
btnRetry.addEventListener('click', () => {
    loadAnime();
});

// ===========================
// Initialize App
// ===========================
async function init() {
    updateActiveButton('trending');
    loadAnime();

    // Load genres after a small delay to avoid hitting rate limit
    setTimeout(() => {
        loadGenres();
    }, RATE_LIMIT_MS);
}

// Start the app when DOM is ready
document.addEventListener('DOMContentLoaded', init);
