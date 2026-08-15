// TMDB API Configuration
const API_KEY = '8265bd1679663a7ea12ac168da84d2e8'; // Public TMDB Key
const BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';
const BACKDROP_BASE_URL = 'https://image.tmdb.org/t/p/original';

// Application State
let currentType = 'movie'; // 'movie', 'tv', or 'anime'
let currentLanguage = 'en-US';
let currentQuery = '';
let currentGenreId = null;
let activeMediaItem = null;
let isSavedPageActive = false;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
    fetchMediaData();
    setupSearchListener();
    setupMobileDrawer();
    updateBadgeCounts();
});

// Fetch 40-50 items by pulling 2 to 3 API pages
async function fetchMediaData() {
    isSavedPageActive = false;
    const grid = document.getElementById('cards-grid');
    const resultCount = document.getElementById('result-count');
    grid.innerHTML = generateSkeletons();

    let endpoint = '';
    if (currentQuery) {
        endpoint = `${BASE_URL}/search/${currentType === 'anime' ? 'tv' : currentType}?api_key=${API_KEY}&language=${currentLanguage}&query=${encodeURIComponent(currentQuery)}`;
    } else if (currentGenreId) {
        endpoint = `${BASE_URL}/discover/${currentType === 'anime' ? 'tv' : currentType}?api_key=${API_KEY}&language=${currentLanguage}&with_genres=${currentGenreId}`;
    } else if (currentType === 'anime') {
        endpoint = `${BASE_URL}/discover/tv?api_key=${API_KEY}&language=${currentLanguage}&with_genres=16`;
    } else {
        endpoint = `${BASE_URL}/${currentType}/popular?api_key=${API_KEY}&language=${currentLanguage}`;
    }

    try {
        // Fetch pages 1, 2, and 3 simultaneously to yield 40-50 items
        const page1Promise = fetch(`${endpoint}&page=1`).then(res => res.json());
        const page2Promise = fetch(`${endpoint}&page=2`).then(res => res.json());
        const page3Promise = fetch(`${endpoint}&page=3`).then(res => res.json());

        const [data1, data2, data3] = await Promise.all([page1Promise, page2Promise, page3Promise]);
        
        const combinedResults = [
            ...(data1.results || []),
            ...(data2.results || []),
            ...(data3.results || [])
        ].slice(0, 45); // Fetch top 45 items

        renderCards(combinedResults);
        resultCount.textContent = `${combinedResults.length} items available`;
    } catch (error) {
        console.error('Error fetching data:', error);
        grid.innerHTML = `<p class="col-span-full text-center text-rose-500 py-12">Failed to load content. Please check your network connection.</p>`;
    }
}

// Render Media Cards
function renderCards(items) {
    const grid = document.getElementById('cards-grid');
    grid.innerHTML = '';

    if (!items || items.length === 0) {
        grid.innerHTML = `<div class="col-span-full text-center py-12 text-slate-400">No media items found.</div>`;
        return;
    }

    const watchlist = JSON.parse(localStorage.getItem('watchlist') || '[]');
    const favorites = JSON.parse(localStorage.getItem('favorites') || '[]');

    items.forEach(item => {
        const isTV = currentType === 'tv' || currentType === 'anime' || item.first_air_date;
        const mediaType = isTV ? 'tv' : 'movie';
        const title = item.title || item.name;
        const releaseYear = (item.release_date || item.first_air_date || '').split('-')[0] || 'N/A';
        const poster = item.poster_path ? `${IMAGE_BASE_URL}${item.poster_path}` : 'https://via.placeholder.com/500x750?text=No+Poster';
        
        const isBookmarked = watchlist.some(i => i.id === item.id);
        const isFavorite = favorites.some(i => i.id === item.id);

        const episodeBadge = isTV ? `
            <span class="bg-brand-red text-white text-[10px] font-bold px-2 py-0.5 rounded shadow">
                S01 E${Math.floor(Math.random() * 12) + 1}
            </span>` : '';

        const card = document.createElement('div');
        card.className = "group relative bg-brand-card rounded-xl overflow-hidden shadow-lg border border-slate-800/80 hover:border-slate-700 hover:shadow-2xl transition-all duration-300 flex flex-col cursor-pointer card-hover-effect";
        
        card.onclick = () => openDetailsModal(item.id, mediaType);

        card.innerHTML = `
            <div class="relative aspect-[2/3] overflow-hidden bg-slate-800">
                <img src="${poster}" alt="${title}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
                <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-60"></div>
                
                <div class="absolute top-2 left-2 bg-slate-900/80 backdrop-blur text-amber-400 text-xs font-semibold px-2 py-1 rounded-md flex items-center gap-1 border border-slate-700">
                    <i data-lucide="star" class="w-3 h-3 fill-amber-400"></i>
                    ${item.vote_average ? item.vote_average.toFixed(1) : 'N/A'}
                </div>

                <div class="absolute top-2 right-2 flex flex-col gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onclick="toggleBookmark(event, ${JSON.stringify(item).replace(/"/g, '&quot;')}, 'watchlist')" 
                            class="p-1.5 rounded-full ${isBookmarked ? 'bg-brand-red' : 'bg-slate-900/80 hover:bg-brand-red'} text-white transition-colors" title="Watchlist">
                        <i data-lucide="bookmark" class="w-4 h-4"></i>
                    </button>
                    <button onclick="toggleBookmark(event, ${JSON.stringify(item).replace(/"/g, '&quot;')}, 'favorites')" 
                            class="p-1.5 rounded-full ${isFavorite ? 'bg-brand-red' : 'bg-slate-900/80 hover:bg-brand-red'} text-white transition-colors" title="Favorites">
                        <i data-lucide="heart" class="w-4 h-4"></i>
                    </button>
                </div>
            </div>

            <div class="p-3.5 flex flex-col flex-1 justify-between">
                <div>
                    <div class="flex items-center justify-between gap-2 mb-1">
                        ${episodeBadge}
                        <span class="text-xs text-slate-400 font-medium">${releaseYear}</span>
                    </div>
                    <h2 class="font-semibold text-slate-100 text-sm line-clamp-1 group-hover:text-brand-red transition-colors">${title}</h2>
                </div>
            </div>
        `;
        grid.appendChild(card);
    });

    lucide.createIcons();
}

// ----------------------------------------------------
// 🌟 TOAST NOTIFICATION SYSTEM
// ----------------------------------------------------
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl border text-sm font-medium animate-toast ${
        type === 'success' 
            ? 'bg-slate-900 text-slate-100 border-brand-red/50' 
            : 'bg-slate-900 text-slate-300 border-slate-700'
    }`;

    toast.innerHTML = `
        <div class="p-1.5 rounded-lg bg-brand-red text-white flex items-center justify-center">
            <i data-lucide="${type === 'success' ? 'check' : 'info'}" class="w-4 h-4"></i>
        </div>
        <span>${message}</span>
    `;

    container.appendChild(toast);
    lucide.createIcons();

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ----------------------------------------------------
// 💾 FAVORITES & WATCHLIST SAVED PAGES
// ----------------------------------------------------
function toggleBookmark(event, item, listType) {
    event.stopPropagation();
    let savedItems = JSON.parse(localStorage.getItem(listType) || '[]');
    const existsIndex = savedItems.findIndex(i => i.id === item.id);

    const title = item.title || item.name;

    if (existsIndex > -1) {
        savedItems.splice(existsIndex, 1);
        showToast(`Removed "${title}" from ${listType === 'watchlist' ? 'Watchlist' : 'Favourites'}`);
    } else {
        savedItems.push(item);
        showToast(`Added "${title}" to ${listType === 'watchlist' ? 'Watchlist' : 'Favourites'}`);
    }

    localStorage.setItem(listType, JSON.stringify(savedItems));
    updateBadgeCounts();

    if (isSavedPageActive) {
        openSavedPage(listType);
    } else {
        fetchMediaData();
    }
}

function openSavedPage(listType) {
    isSavedPageActive = true;
    const savedItems = JSON.parse(localStorage.getItem(listType) || '[]');
    const title = listType === 'watchlist' ? 'My Watchlist' : 'My Favourites';
    
    document.getElementById('section-title').textContent = `${title} (${savedItems.length})`;
    document.getElementById('result-count').textContent = `${savedItems.length} saved items`;

    renderCards(savedItems);
}

function updateBadgeCounts() {
    const watchlist = JSON.parse(localStorage.getItem('watchlist') || '[]');
    const favorites = JSON.parse(localStorage.getItem('favorites') || '[]');

    document.getElementById('watchlist-count').textContent = watchlist.length;
    document.getElementById('favorites-count').textContent = favorites.length;
}

// ----------------------------------------------------
// 🎯 GENRE & CATEGORY SELECTION WITH CHECKBOXES
// ----------------------------------------------------
function filterGenre(genreId, genreName, element) {
    // Unselect all other genres
    document.querySelectorAll('.genre-btn').forEach(btn => btn.classList.remove('active'));

    if (currentGenreId === genreId) {
        // Toggle off if already selected
        currentGenreId = null;
        document.getElementById('section-title').textContent = 'Popular Movies';
    } else {
        currentGenreId = genreId;
        element.classList.add('active');
        document.getElementById('section-title').textContent = `${genreName} ${currentType === 'movie' ? 'Movies' : 'Shows'}`;
    }

    currentQuery = '';
    document.getElementById('search-input').value = '';
    fetchMediaData();
}

function filterCategory(type) {
    currentType = type;
    currentGenreId = null;
    currentQuery = '';
    
    // Clear active genre styling
    document.querySelectorAll('.genre-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById('search-input').value = '';
    
    const titles = { movie: 'Popular Movies', tv: 'TV Series', anime: 'Anime & Cartoons' };
    document.getElementById('section-title').textContent = titles[type];

    fetchMediaData();
}

// ----------------------------------------------------
// 🎬 MOVIE DETAILS & STREAMING PLAYER
// ----------------------------------------------------
async function openDetailsModal(id, type) {
    const modal = document.getElementById('details-modal');
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    closePlayer();
    document.getElementById('download-options').classList.add('hidden');

    try {
        const response = await fetch(`${BASE_URL}/${type}/${id}?api_key=${API_KEY}&language=${currentLanguage}&append_to_response=videos`);
        const data = await response.json();
        
        activeMediaItem = { ...data, media_type: type };

        document.getElementById('details-title').textContent = data.title || data.name;
        document.getElementById('details-overview').textContent = data.overview || 'No description available for this item.';
        document.getElementById('rating-val').textContent = data.vote_average ? data.vote_average.toFixed(1) : 'N/A';
        document.getElementById('details-year').textContent = (data.release_date || data.first_air_date || '').split('-')[0] || 'N/A';
        document.getElementById('details-runtime').textContent = data.runtime ? `${data.runtime} min` : (data.number_of_seasons ? `${data.number_of_seasons} Seasons` : '');

        const poster = data.poster_path ? `${IMAGE_BASE_URL}${data.poster_path}` : 'https://via.placeholder.com/500x750?text=No+Poster';
        const backdrop = data.backdrop_path ? `${BACKDROP_BASE_URL}${data.backdrop_path}` : poster;
        
        document.getElementById('details-poster').src = poster;
        document.getElementById('details-backdrop').style.backgroundImage = `url('${backdrop}')`;

        const genresContainer = document.getElementById('details-genres');
        genresContainer.innerHTML = (data.genres || []).map(g => `
            <span class="bg-slate-800 text-slate-300 text-xs px-2.5 py-1 rounded-full border border-slate-700">${g.name}</span>
        `).join('');

        document.getElementById('dl-1080p').href = `https://vidsrc.cc/v2/embed/${type}/${id}`;
        document.getElementById('dl-720p').href = `https://vidsrc.cc/v2/embed/${type}/${id}`;

        lucide.createIcons();
    } catch (err) {
        console.error('Error fetching details:', err);
    }
}

function closeDetailsModal() {
    const modal = document.getElementById('details-modal');
    modal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    closePlayer();
}

function playMedia() {
    if (!activeMediaItem) return;

    const playerContainer = document.getElementById('player-container');
    const iframe = document.getElementById('video-iframe');

    const embedUrl = `https://vidsrc.cc/v2/embed/${activeMediaItem.media_type}/${activeMediaItem.id}`;
    
    iframe.src = embedUrl;
    playerContainer.classList.remove('hidden');
}

function closePlayer() {
    const playerContainer = document.getElementById('player-container');
    const iframe = document.getElementById('video-iframe');
    iframe.src = '';
    playerContainer.classList.add('hidden');
}

function toggleDownloadMenu() {
    const opts = document.getElementById('download-options');
    opts.classList.toggle('hidden');
}

// ----------------------------------------------------
// ⚙️ HELPERS
// ----------------------------------------------------
function setLanguage(lang) {
    currentLanguage = lang;
    fetchMediaData();
}

function setupSearchListener() {
    const input = document.getElementById('search-input');
    let debounceTimer;

    input.addEventListener('input', (e) => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            currentQuery = e.target.value.trim();
            if (currentQuery) {
                document.getElementById('section-title').textContent = `Search Results: "${currentQuery}"`;
            } else {
                document.getElementById('section-title').textContent = 'Popular Content';
            }
            fetchMediaData();
        }, 400);
    });
}

function resetToHome() {
    currentType = 'movie';
    currentGenreId = null;
    currentQuery = '';
    document.querySelectorAll('.genre-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById('search-input').value = '';
    document.getElementById('section-title').textContent = 'Popular Movies';
    fetchMediaData();
}

function setupMobileDrawer() {
    const btn = document.getElementById('mobile-menu-btn');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');

    const toggle = () => {
        sidebar.classList.toggle('-translate-x-full');
        overlay.classList.toggle('hidden');
    };

    btn?.addEventListener('click', toggle);
    overlay?.addEventListener('click', toggle);
}

function generateSkeletons() {
    return Array(15).fill(0).map(() => `
        <div class="bg-slate-800/50 rounded-xl overflow-hidden animate-pulse border border-slate-800">
            <div class="aspect-[2/3] bg-slate-700/50"></div>
            <div class="p-3 space-y-2">
                <div class="h-3 bg-slate-700/50 rounded w-1/3"></div>
                <div class="h-4 bg-slate-700/50 rounded w-3/4"></div>
            </div>
        </div>
    `).join('');
}