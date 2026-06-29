// ==========================================================================
// Configurations & Consts
// ==========================================================================
const DEFAULT_AVATAR_SVG = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><circle cx="50" cy="50" r="46" fill="%23e2e8f0" stroke="%23cbd5e1" stroke-width="4"/><circle cx="50" cy="40" r="18" fill="%23a8e6cf"/><path d="M25 78 C25 60, 75 60, 75 78" fill="none" stroke="%23aed9e0" stroke-width="8" stroke-linecap="round"/><circle cx="43" cy="38" r="3" fill="%232d3748"/><circle cx="57" cy="38" r="3" fill="%232d3748"/><path d="M47 48 Q50 51, 53 48" fill="none" stroke="%232d3748" stroke-width="2.5" stroke-linecap="round"/></svg>`;

const CATEGORY_NAMES = {
  home: "お家 (Home)",
  social: "対人 (Social)",
  street: "街中 (Street)"
};

// ==========================================================================
// State Management
// ==========================================================================
let weirdHumans = [];
let currentCategory = "all";
let searchQuery = "";

// ==========================================================================
// DOM Elements
// ==========================================================================
const cardsContainer = document.getElementById("cards-container");
const searchInput = document.getElementById("search-input");
const categoryFilters = document.getElementById("category-filters");

// Modals
const detailModal = document.getElementById("detail-modal");
const detailModalBody = document.getElementById("detail-modal-body");
const closeDetailBtn = document.getElementById("close-detail-btn");
const detailModalBackdrop = document.getElementById("detail-modal-backdrop");

const addModal = document.getElementById("add-modal");
const openAddModalBtn = document.getElementById("open-add-modal-btn");
const closeAddBtn = document.getElementById("close-add-btn");
const cancelAddBtn = document.getElementById("cancel-add-btn");
const addModalBackdrop = document.getElementById("add-modal-backdrop");
const addForm = document.getElementById("add-zukan-form");

// ==========================================================================
// Load and Parse Cards
// ==========================================================================

// Helper to render stars in modal
function renderStars(rating) {
  let starsHTML = "";
  for (let i = 1; i <= 5; i++) {
    starsHTML += `<span class="star ${i <= rating ? 'active' : ''}">★</span>`;
  }
  return starsHTML;
}

// Render user-added cards from localStorage to the DOM
function loadUserAddedCards() {
  const stored = localStorage.getItem("user_added_weird_humans");
  if (stored) {
    try {
      const userAdded = JSON.parse(stored);
      userAdded.forEach(human => {
        const cardHTML = createUserCardHTML(human);
        cardsContainer.insertAdjacentHTML("beforeend", cardHTML);
      });
    } catch (e) {
      console.error("Error parsing user added cards", e);
    }
  }
}

// Template for rendering user-added cards
function createUserCardHTML(human) {
  return `
    <article class="card" data-id="${human.id}" data-category="${human.category}">
      <div class="card-image-wrapper">
        <img class="card-image" src="${human.image}" alt="${escapeHTML(human.name)}" loading="lazy">
      </div>
      <div class="card-category">${CATEGORY_NAMES[human.category] || human.category}</div>
      <h3 class="card-title">${escapeHTML(human.name)}</h3>
      <div class="card-scientific">${escapeHTML(human.scientificName)}</div>
      <p class="card-description">${escapeHTML(human.description)}</p>
      
      <div class="card-footer" onclick="event.stopPropagation();">
        <div class="rarity-container">
          <span class="rarity-label">遭遇難易度:</span>
          <div class="stars">${renderStars(human.rarity)}</div>
        </div>
        <button class="react-btn" data-id="${human.id}">
          <span class="react-emoji">🙌</span>
          <span>あるある</span>
          <span class="react-count">0</span>
        </button>
      </div>
    </article>
  `;
}

// Scan the DOM and populate our state array
function parseCardsFromDOM() {
  const cardElements = document.querySelectorAll(".card");
  weirdHumans = Array.from(cardElements).map(cardEl => {
    const id = cardEl.getAttribute("data-id") || "card_" + Math.random().toString(36).substr(2, 9);
    cardEl.setAttribute("data-id", id); // Ensure it has an ID
    
    const name = cardEl.querySelector(".card-title")?.textContent.trim() || "";
    const scientificName = cardEl.querySelector(".card-scientific")?.textContent.trim() || "";
    const category = cardEl.getAttribute("data-category") || "home";
    const description = cardEl.querySelector(".card-description")?.textContent.trim() || "";
    const image = cardEl.querySelector(".card-image")?.getAttribute("src") || "";
    
    // Count active stars
    const activeStars = cardEl.querySelectorAll(".stars .star.active").length;
    
    // Get likes count (restore from localStorage if exists, otherwise read from HTML)
    const likeCountEl = cardEl.querySelector(".react-count");
    let likes = parseInt(likeCountEl?.textContent.trim() || "0");
    
    const savedLikes = localStorage.getItem(`likes_${id}`);
    if (savedLikes !== null) {
      likes = parseInt(savedLikes);
      if (likeCountEl) likeCountEl.textContent = likes;
    }
    
    // Bind click events directly
    cardEl.addEventListener("click", () => openDetail(id));
    
    // Bind like button click
    const reactBtn = cardEl.querySelector(".react-btn");
    if (reactBtn) {
      reactBtn.setAttribute("data-id", id);
      reactBtn.addEventListener("click", (e) => handleLike(id, e));
    }
    
    return {
      id,
      name,
      scientificName,
      category,
      rarity: activeStars,
      description,
      image,
      likes,
      element: cardEl
    };
  });
}

// ==========================================================================
// Filtering & Searching
// ==========================================================================
function filterCards() {
  weirdHumans.forEach(human => {
    const matchesCategory = currentCategory === "all" || human.category === currentCategory;
    const matchesSearch = human.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          human.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          human.scientificName.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (matchesCategory && matchesSearch) {
      human.element.style.display = ""; // Show
    } else {
      human.element.style.display = "none"; // Hide
    }
  });

  // Handle empty state
  const visibleCount = weirdHumans.filter(h => h.element.style.display !== "none").length;
  const noResultsEl = document.getElementById("no-results-msg");
  
  if (visibleCount === 0) {
    if (!noResultsEl) {
      const msg = document.createElement("div");
      msg.id = "no-results-msg";
      msg.style.textAlign = "center";
      msg.style.padding = "60px 20px";
      msg.style.color = "var(--text-muted)";
      msg.innerHTML = `
        <p style="font-size: 1.2rem; margin-bottom: 8px;">🔍 見つかりませんでした</p>
        <p style="font-size: 0.9rem;">新しい「変な生き物」として登録するか、HTMLを直接編集して追加できます。</p>
      `;
      cardsContainer.appendChild(msg);
    }
  } else {
    if (noResultsEl) noResultsEl.remove();
  }
}

// ==========================================================================
// Interactions
// ==========================================================================
function handleLike(id, event) {
  const human = weirdHumans.find(h => h.id === id);
  if (!human) return;

  human.likes += 1;
  localStorage.setItem(`likes_${id}`, human.likes);

  // Update UI instantly
  const countSpan = human.element.querySelector(".react-count");
  if (countSpan) {
    countSpan.textContent = human.likes;
  }

  // Floating Emoji Effect
  createFloatingEmoji(event.clientX, event.clientY);
}

const emojis = ["😲", "🤣", "😂", "😭", "💡", "🙌", "👍", "💯", "🤝", "🔥"];
function createFloatingEmoji(x, y) {
  const emoji = document.createElement("div");
  emoji.className = "floating-emoji";
  emoji.textContent = emojis[Math.floor(Math.random() * emojis.length)];
  emoji.style.left = `${x}px`;
  emoji.style.top = `${y}px`;
  
  const randomXOffset = (Math.random() - 0.5) * 120;
  emoji.style.setProperty("--x-offset", `${randomXOffset}px`);
  
  document.body.appendChild(emoji);
  
  emoji.addEventListener("animationend", () => {
    emoji.remove();
  });
}

// Search & Filter Listeners
searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value.trim();
  filterCards();
});

categoryFilters.addEventListener("click", (e) => {
  if (e.target.classList.contains("filter-btn")) {
    document.querySelectorAll(".filter-btn").forEach(btn => btn.classList.remove("active"));
    e.target.classList.add("active");
    currentCategory = e.target.getAttribute("data-category");
    filterCards();
  }
});

// ==========================================================================
// Modal Logic
// ==========================================================================
function openDetail(id) {
  const human = weirdHumans.find(h => h.id === id);
  if (!human) return;

  detailModalBody.innerHTML = `
    <div class="modal-detail-header">
      <div class="modal-detail-img-wrapper">
        <img class="modal-detail-img" src="${human.image}" alt="${escapeHTML(human.name)}">
      </div>
      <div class="modal-detail-category">${CATEGORY_NAMES[human.category] || human.category}</div>
      <h2 class="modal-detail-title">${escapeHTML(human.name)}</h2>
      <div class="modal-detail-scientific">${escapeHTML(human.scientificName)}</div>
      
      <div class="modal-detail-meta">
        <div class="rarity-container">
          <span class="rarity-label">遭遇難易度:</span>
          <div class="stars">${renderStars(human.rarity)}</div>
        </div>
      </div>
    </div>
    
    <div class="modal-detail-body">
      <p>${escapeHTML(human.description).replace(/\n/g, '<br>')}</p>
    </div>
  `;

  detailModal.classList.add("active");
  detailModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeDetail() {
  detailModal.classList.remove("active");
  detailModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function openAddModal() {
  addModal.classList.add("active");
  addModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeAddModal() {
  addModal.classList.remove("active");
  addModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  addForm.reset();
}

// Modal Listeners
closeDetailBtn.addEventListener("click", closeDetail);
detailModalBackdrop.addEventListener("click", closeDetail);

openAddModalBtn.addEventListener("click", openAddModal);
closeAddBtn.addEventListener("click", closeAddModal);
cancelAddBtn.addEventListener("click", closeAddModal);
addModalBackdrop.addEventListener("click", closeAddModal);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeDetail();
    closeAddModal();
  }
});

// Form Submission (Add New Entry)
addForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const name = document.getElementById("new-name").value.trim();
  const scientificName = document.getElementById("new-scientific").value.trim() || "Homo sapiens abnormalis";
  const category = document.getElementById("new-category").value;
  const description = document.getElementById("new-description").value.trim();
  
  const ratingChecked = document.querySelector('input[name="danger"]:checked');
  const rarity = ratingChecked ? parseInt(ratingChecked.value) : 3;

  const newHuman = {
    id: "user_" + Date.now(),
    name,
    scientificName,
    category,
    rarity,
    description,
    image: DEFAULT_AVATAR_SVG
  };

  // Save to localStorage
  const stored = localStorage.getItem("user_added_weird_humans");
  let userAdded = [];
  if (stored) {
    try { userAdded = JSON.parse(stored); } catch(e) {}
  }
  userAdded.push(newHuman);
  localStorage.setItem("user_added_weird_humans", JSON.stringify(userAdded));

  // Add directly to DOM
  const cardHTML = createUserCardHTML(newHuman);
  cardsContainer.insertAdjacentHTML("beforeend", cardHTML);

  // Close and re-initialize parsing
  closeAddModal();
  parseCardsFromDOM();
  filterCards();
});

// ==========================================================================
// Helper Functions
// ==========================================================================
function escapeHTML(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ==========================================================================
// Initialization
// ==========================================================================
loadUserAddedCards();
parseCardsFromDOM();
filterCards();
