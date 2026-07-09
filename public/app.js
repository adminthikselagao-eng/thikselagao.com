// ProcureTrack Frontend Application
const API = '';
let currentUser = null;
let token = localStorage.getItem('pt_token');
let categoriesCache = [];

// ========== API HELPERS ==========
async function api(endpoint, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API}${endpoint}`, { ...options, headers: { ...headers, ...options.headers } });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function uploadFiles(files) {
  const formData = new FormData();
  for (const file of files) formData.append('files', file);
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch('/api/upload', { method: 'POST', headers, body: formData });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Upload failed');
  return data.urls;
}

function toast(message, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function formatCurrency(amount) {
  if (!amount) return '-';
  return '₹' + Number(amount).toLocaleString('en-IN');
}

function formatDate(dateStr) {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getStatusColor(status) {
  const colors = { open:'bg-green-100 text-green-800', active:'bg-green-100 text-green-800', submitted:'bg-blue-100 text-blue-800', published:'bg-blue-100 text-blue-800', in_progress:'bg-yellow-100 text-yellow-800', placed:'bg-yellow-100 text-yellow-800', awarded:'bg-purple-100 text-purple-800', accepted:'bg-green-100 text-green-800', completed:'bg-green-100 text-green-800', delivered:'bg-green-100 text-green-800', closed:'bg-gray-100 text-gray-800', cancelled:'bg-red-100 text-red-800', rejected:'bg-red-100 text-red-800', shortlisted:'bg-indigo-100 text-indigo-800', urgent:'bg-red-100 text-red-800', pending:'bg-yellow-100 text-yellow-800', paid:'bg-green-100 text-green-800', verified:'bg-green-100 text-green-800', normal:'bg-gray-100 text-gray-700', critical:'bg-red-100 text-red-800' };
  return colors[status] || 'bg-gray-100 text-gray-800';
}

// ========== ROUTER (Hash-based for browser back/forward) ==========
let currentPage = 'home';
function navigate(page, params = {}) {
  currentPage = page;
  window.currentParams = params;
  // Update URL hash for browser history
  const paramStr = Object.keys(params).length ? '?' + new URLSearchParams(params).toString() : '';
  const newHash = `#${page}${paramStr}`;
  if (window.location.hash !== newHash) {
    history.pushState({ page, params }, '', newHash);
  }
  render();
  window.scrollTo(0, 0);
}

// Handle browser back/forward
window.addEventListener('popstate', (e) => {
  if (e.state) {
    currentPage = e.state.page || 'home';
    window.currentParams = e.state.params || {};
  } else {
    parseHash();
  }
  render();
});

function parseHash() {
  const hash = window.location.hash.slice(1); // remove #
  if (!hash) { currentPage = 'home'; window.currentParams = {}; return; }
  const [page, queryStr] = hash.split('?');
  currentPage = page || 'home';
  window.currentParams = {};
  if (queryStr) {
    const params = new URLSearchParams(queryStr);
    for (const [key, val] of params) window.currentParams[key] = val;
  }
}

// ========== AUTH ==========
async function checkAuth() {
  if (!token) return;
  try {
    const data = await api('/api/auth/me');
    currentUser = data.user;
    currentUser.wallet = data.wallet;
    currentUser.sellerProfile = data.sellerProfile;
  } catch (e) { token = null; localStorage.removeItem('pt_token'); }
}

async function login(email, password) {
  const data = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  token = data.token; localStorage.setItem('pt_token', token);
  currentUser = data.user; await checkAuth();
  toast('Login successful!'); navigate('dashboard');
}

async function register(formData) {
  const data = await api('/api/auth/register', { method: 'POST', body: JSON.stringify(formData) });
  token = data.token; localStorage.setItem('pt_token', token);
  currentUser = data.user; toast('Registration successful!'); navigate('dashboard');
}

function logout() { token = null; currentUser = null; localStorage.removeItem('pt_token'); navigate('home'); toast('Logged out'); }

// ========== RENDER ==========
function render() {
  const app = document.getElementById('app');
  if (!currentUser && !['home','login','register','browse','requirement-detail','tenders','tender-detail','search','vendors'].includes(currentPage)) currentPage = 'home';
  app.innerHTML = renderNavbar() + renderPage();
  lucide.createIcons();
  bindEvents();
}

function renderNavbar() {
  return `
  <nav class="bg-white shadow-sm border-b sticky top-0 z-40">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex justify-between h-16 items-center">
        <div class="flex items-center gap-3 cursor-pointer" onclick="navigate('home')">
          <div class="w-9 h-9 bg-primary-600 rounded-lg flex items-center justify-center"><i data-lucide="layers" class="w-5 h-5 text-white"></i></div>
          <span class="text-xl font-bold text-gray-900">ProcureTrack</span>
        </div>
        <div class="hidden md:flex items-center gap-6">
          <a class="text-gray-600 hover:text-primary-600 cursor-pointer text-sm font-medium" onclick="navigate('browse')">Requirements</a>
          <a class="text-gray-600 hover:text-primary-600 cursor-pointer text-sm font-medium" onclick="navigate('tenders')">Tenders</a>
          <a class="text-gray-600 hover:text-primary-600 cursor-pointer text-sm font-medium" onclick="navigate('vendors')">Vendors</a>
          ${currentUser ? `
            <a class="text-gray-600 hover:text-primary-600 cursor-pointer text-sm font-medium" onclick="navigate('dashboard')">Dashboard</a>
            <button onclick="navigate('notifications')" class="relative p-2 text-gray-500 hover:text-primary-600"><i data-lucide="bell" class="w-5 h-5"></i></button>
            <div class="flex items-center gap-2">
              <div class="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center"><span class="text-primary-700 text-sm font-semibold">${currentUser.full_name.charAt(0)}</span></div>
              <div class="text-sm"><div class="font-medium text-gray-900">${currentUser.full_name}</div><div class="text-xs text-gray-500 capitalize">${currentUser.role}</div></div>
              <button onclick="logout()" class="ml-2 text-gray-400 hover:text-red-500"><i data-lucide="log-out" class="w-4 h-4"></i></button>
            </div>
          ` : `
            <button onclick="navigate('login')" class="px-4 py-2 text-sm font-medium text-primary-600 border border-primary-600 rounded-lg hover:bg-primary-50">Login</button>
            <button onclick="navigate('register')" class="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700">Register Free</button>
          `}
        </div>
        <button class="md:hidden p-2" onclick="document.getElementById('mobile-menu').classList.toggle('hidden')"><i data-lucide="menu" class="w-6 h-6"></i></button>
      </div>
    </div>
    <div id="mobile-menu" class="hidden md:hidden border-t px-4 py-3 space-y-2">
      <a class="block py-2 text-gray-600 cursor-pointer" onclick="navigate('browse')">Requirements</a>
      <a class="block py-2 text-gray-600 cursor-pointer" onclick="navigate('tenders')">Tenders</a>
      <a class="block py-2 text-gray-600 cursor-pointer" onclick="navigate('vendors')">Vendors</a>
      ${currentUser ? `<a class="block py-2 text-gray-600 cursor-pointer" onclick="navigate('dashboard')">Dashboard</a><a class="block py-2 text-red-600 cursor-pointer" onclick="logout()">Logout</a>` : `<a class="block py-2 text-primary-600 cursor-pointer" onclick="navigate('login')">Login</a>`}
    </div>
  </nav>`;
}

function renderPage() {
  const pages = { home: renderHome, login: renderLogin, register: renderRegister, dashboard: renderDashboard, browse: renderBrowse, 'requirement-detail': renderRequirementDetail, 'post-requirement': renderPostRequirement, 'my-requirements': renderMyRequirements, 'my-quotations': renderMyQuotations, 'quotation-detail': renderQuotationDetail, 'submit-quotation': renderSubmitQuotation, 'edit-quotation': renderEditQuotation, orders: renderOrders, 'order-detail': renderOrderDetail, tenders: renderTenders, 'tender-detail': renderTenderDetail, vendors: renderVendors, chat: renderChat, notifications: renderNotifications, admin: renderAdmin, profile: renderProfile, auctions: renderAuctions };
  return `<div class="fade-in">${(pages[currentPage] || renderHome)()}</div>`;
}

// ========== HOME ==========
function renderHome() {
  return `
  <div class="bg-gradient-to-br from-primary-600 via-primary-700 to-primary-900 text-white">
    <div class="max-w-7xl mx-auto px-4 py-20 sm:py-28 text-center">
      <h1 class="text-4xl sm:text-5xl font-bold mb-6">India's Unified Procurement Marketplace</h1>
      <p class="text-xl text-primary-100 mb-8 max-w-3xl mx-auto">Post what you need, upload photos & documents, receive competitive bids from verified vendors. For MSMEs, Enterprises, Builders & Individuals.</p>
      <div class="flex flex-col sm:flex-row gap-4 justify-center">
        <button onclick="navigate(currentUser && currentUser.role==='buyer' ? 'post-requirement' : currentUser ? 'browse' : 'register')" class="px-8 py-3 bg-white text-primary-700 font-semibold rounded-lg hover:bg-gray-100 text-lg">
          ${currentUser && currentUser.role==='buyer' ? 'Post Requirement' : 'Get Started Free'}
        </button>
        <button onclick="navigate('browse')" class="px-8 py-3 border-2 border-white text-white font-semibold rounded-lg hover:bg-white/10 text-lg">Browse Opportunities</button>
      </div>
      <div class="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-6">
        <div><div class="text-3xl font-bold">500+</div><div class="text-primary-200 text-sm">Active Requirements</div></div>
        <div><div class="text-3xl font-bold">200+</div><div class="text-primary-200 text-sm">Verified Vendors</div></div>
        <div><div class="text-3xl font-bold">₹50Cr+</div><div class="text-primary-200 text-sm">GMV Processed</div></div>
        <div><div class="text-3xl font-bold">95%</div><div class="text-primary-200 text-sm">Satisfaction Rate</div></div>
      </div>
    </div>
  </div>
  <div class="max-w-7xl mx-auto px-4 py-16">
    <h2 class="text-3xl font-bold text-center mb-4">How It Works</h2>
    <p class="text-center text-gray-600 mb-12">Simple 4-step process to get the best deals</p>
    <div class="grid md:grid-cols-4 gap-8">
      ${[['clipboard-list','Post Your Need','Upload photos, documents, specify exactly what you need'],['users','Vendors Get Notified','Matching sellers see your requirement and prepare bids'],['bar-chart-3','Compare & Negotiate','Review quotations with photos, documents, and pricing'],['check-circle','Award & Track','Select best vendor, make escrow payment, track delivery']].map(([icon,title,desc],i) => `
        <div class="text-center"><div class="w-16 h-16 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4"><i data-lucide="${icon}" class="w-8 h-8 text-primary-600"></i></div><div class="text-sm text-primary-600 font-semibold mb-1">Step ${i+1}</div><h3 class="font-semibold text-lg mb-2">${title}</h3><p class="text-gray-600 text-sm">${desc}</p></div>`).join('')}
    </div>
  </div>
  <div class="bg-white py-16">
    <div class="max-w-7xl mx-auto px-4">
      <h2 class="text-3xl font-bold text-center mb-12">Browse Categories</h2>
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4" id="home-categories"></div>
    </div>
  </div>
  <div class="max-w-7xl mx-auto px-4 py-16">
    <h2 class="text-3xl font-bold text-center mb-12">Latest Requirements</h2>
    <div id="home-requirements" class="grid md:grid-cols-3 gap-6"></div>
    <div class="text-center mt-8"><button onclick="navigate('browse')" class="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium">View All Requirements</button></div>
  </div>
  <div class="bg-primary-900 text-white py-12">
    <div class="max-w-7xl mx-auto px-4 text-center">
      <h2 class="text-2xl font-bold mb-4">Ready to Transform Your Procurement?</h2>
      <p class="text-primary-200 mb-6">Join thousands of businesses already saving time and money</p>
      <button onclick="navigate('register')" class="px-8 py-3 bg-white text-primary-700 font-semibold rounded-lg hover:bg-gray-100">Get Started Free</button>
    </div>
  </div>`;
}

// ========== AUTH PAGES ==========
function renderLogin() {
  return `
  <div class="min-h-[80vh] flex items-center justify-center px-4 py-12">
    <div class="bg-white p-8 rounded-xl shadow-lg w-full max-w-md">
      <h2 class="text-2xl font-bold text-center mb-6">Welcome Back</h2>
      <form id="login-form" class="space-y-4">
        <div><label class="block text-sm font-medium text-gray-700 mb-1">Email</label><input type="email" id="login-email" required class="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent" placeholder="your@email.com"></div>
        <div><label class="block text-sm font-medium text-gray-700 mb-1">Password</label><input type="password" id="login-password" required class="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"></div>
        <button type="submit" class="w-full py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium">Login</button>
      </form>
      <p class="text-center text-sm text-gray-600 mt-4">Don't have an account? <a class="text-primary-600 cursor-pointer font-medium" onclick="navigate('register')">Register</a></p>
      <div class="mt-6 p-4 bg-gray-50 rounded-lg text-xs text-gray-600">
        <p class="font-semibold mb-2">Demo Accounts:</p>
        <p class="mb-1"><span class="font-medium">Buyer:</span> rajesh@buildersindia.com / buyer123</p>
        <p class="mb-1"><span class="font-medium">Seller:</span> furniture@officepro.in / seller123</p>
        <p><span class="font-medium">Admin:</span> admin@procuretrack.com / admin123</p>
      </div>
    </div>
  </div>`;
}

function renderRegister() {
  return `
  <div class="min-h-[80vh] flex items-center justify-center px-4 py-12">
    <div class="bg-white p-8 rounded-xl shadow-lg w-full max-w-lg">
      <h2 class="text-2xl font-bold text-center mb-6">Create Your Account</h2>
      <form id="register-form" class="space-y-4">
        <div class="grid grid-cols-2 gap-4">
          <div><label class="block text-sm font-medium text-gray-700 mb-1">Full Name *</label><input type="text" id="reg-name" required class="w-full px-4 py-2.5 border rounded-lg"></div>
          <div><label class="block text-sm font-medium text-gray-700 mb-1">I am a *</label><select id="reg-role" required class="w-full px-4 py-2.5 border rounded-lg"><option value="buyer">Buyer (I need products/services)</option><option value="seller">Seller / Vendor (I provide products/services)</option></select></div>
        </div>
        <div><label class="block text-sm font-medium text-gray-700 mb-1">Email *</label><input type="email" id="reg-email" required class="w-full px-4 py-2.5 border rounded-lg"></div>
        <div><label class="block text-sm font-medium text-gray-700 mb-1">Password * (min 6 characters)</label><input type="password" id="reg-password" required minlength="6" class="w-full px-4 py-2.5 border rounded-lg"></div>
        <div class="grid grid-cols-2 gap-4">
          <div><label class="block text-sm font-medium text-gray-700 mb-1">Phone</label><input type="tel" id="reg-phone" class="w-full px-4 py-2.5 border rounded-lg"></div>
          <div><label class="block text-sm font-medium text-gray-700 mb-1">Company Name</label><input type="text" id="reg-company" class="w-full px-4 py-2.5 border rounded-lg"></div>
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div><label class="block text-sm font-medium text-gray-700 mb-1">City</label><input type="text" id="reg-city" class="w-full px-4 py-2.5 border rounded-lg"></div>
          <div><label class="block text-sm font-medium text-gray-700 mb-1">State</label><input type="text" id="reg-state" class="w-full px-4 py-2.5 border rounded-lg"></div>
        </div>
        <div><label class="block text-sm font-medium text-gray-700 mb-1">GST Number (optional)</label><input type="text" id="reg-gst" class="w-full px-4 py-2.5 border rounded-lg" placeholder="22AAAAA0000A1Z5"></div>
        <button type="submit" class="w-full py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium">Create Account</button>
      </form>
      <p class="text-center text-sm text-gray-600 mt-4">Already registered? <a class="text-primary-600 cursor-pointer font-medium" onclick="navigate('login')">Login</a></p>
    </div>
  </div>`;
}

// ========== POST REQUIREMENT (Enhanced with uploads) ==========
function renderPostRequirement() {
  return `
  <div class="max-w-3xl mx-auto px-4 py-8">
    <div class="mb-6">
      <h1 class="text-2xl font-bold">Post Your Requirement</h1>
      <p class="text-gray-600">Tell vendors exactly what you need. Upload photos and documents for better quotations.</p>
    </div>
    <form id="post-req-form" class="space-y-0">

      <div class="form-section">
        <h3><i data-lucide="info" class="w-4 h-4 text-primary-600"></i> Basic Details</h3>
        <div class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">What do you need? *</label>
            <select id="req-type" required class="w-full px-4 py-2.5 border rounded-lg bg-white" onchange="toggleMultiProductItems()">
              <option value="single_product">Single Product (e.g., Office Chairs)</option>
              <option value="multi_product">Multiple Products (e.g., Full office setup)</option>
              <option value="service">Service (e.g., Painting, Interior Work)</option>
              <option value="tender">Tender / RFQ (Formal procurement)</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Requirement Title *</label>
            <input type="text" id="req-title" required class="w-full px-4 py-2.5 border rounded-lg" placeholder="e.g., 40 Ergonomic Office Chairs for New Office Setup">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Detailed Description</label>
            <textarea id="req-desc" rows="4" class="w-full px-4 py-2.5 border rounded-lg" placeholder="Describe your requirement in detail - what exactly you need, any brand preferences, quality expectations..."></textarea>
          </div>
        </div>
      </div>

      <div class="form-section">
        <h3><i data-lucide="tag" class="w-4 h-4 text-primary-600"></i> Category & Specifications</h3>
        <div class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Category *</label>
              <select id="req-category" required class="w-full px-4 py-2.5 border rounded-lg bg-white" onchange="onCategoryChange()">
                <option value="">-- Select Category --</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Sub-Category</label>
              <select id="req-subcategory" class="w-full px-4 py-2.5 border rounded-lg bg-white">
                <option value="">-- Select Sub-Category --</option>
              </select>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Quantity</label>
              <input type="number" id="req-qty" class="w-full px-4 py-2.5 border rounded-lg" placeholder="e.g., 40">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Unit</label>
              <select id="req-unit" class="w-full px-4 py-2.5 border rounded-lg bg-white">
                <option value="">Select unit</option>
                <option value="pieces">Pieces</option>
                <option value="units">Units</option>
                <option value="sets">Sets</option>
                <option value="lots">Lots</option>
                <option value="sq ft">Sq. Ft</option>
                <option value="sq m">Sq. Meter</option>
                <option value="kg">KG</option>
                <option value="tonnes">Tonnes</option>
                <option value="meters">Meters</option>
                <option value="liters">Liters</option>
              </select>
            </div>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Technical Specifications</label>
            <textarea id="req-specs" rows="3" class="w-full px-4 py-2.5 border rounded-lg" placeholder="Size, material, brand, quality grade, certifications needed, any technical requirements..."></textarea>
          </div>
        </div>
      </div>

      <div id="multi-product-section" class="form-section" style="display:none">
        <h3><i data-lucide="list" class="w-4 h-4 text-primary-600"></i> Product Items</h3>
        <p class="text-xs text-gray-500 mb-3">Add each product/item separately with its quantity and specifications</p>
        <div id="product-items-list" class="space-y-3"></div>
        <button type="button" onclick="addProductItem()" class="mt-3 px-4 py-2 text-sm text-primary-600 border border-primary-300 rounded-lg hover:bg-primary-50 flex items-center gap-1"><i data-lucide="plus" class="w-4 h-4"></i> Add Product Item</button>
      </div>

      <div class="form-section">
        <h3><i data-lucide="image" class="w-4 h-4 text-primary-600"></i> Product Photos</h3>
        <p class="text-xs text-gray-500 mb-3">Upload photos of what you're looking for (reference images, samples, sketches)</p>
        <div id="photo-upload-zone" class="upload-zone" onclick="document.getElementById('photo-input').click()">
          <i data-lucide="camera" class="w-10 h-10 text-gray-400 mx-auto mb-2"></i>
          <p class="text-sm text-gray-600 font-medium">Click to upload photos</p>
          <p class="text-xs text-gray-400">JPG, PNG up to 10MB each. Max 5 photos.</p>
        </div>
        <input type="file" id="photo-input" multiple accept="image/*" class="hidden" onchange="handlePhotoSelect(this.files)">
        <div id="photo-previews" class="flex flex-wrap gap-3 mt-3"></div>
      </div>

      <div class="form-section">
        <h3><i data-lucide="file-text" class="w-4 h-4 text-primary-600"></i> Documents (PDF / Images)</h3>
        <p class="text-xs text-gray-500 mb-3">Upload detailed requirement documents, BOQ, drawings, specifications PDF</p>
        <div id="doc-upload-zone" class="upload-zone" onclick="document.getElementById('doc-input').click()">
          <i data-lucide="upload" class="w-10 h-10 text-gray-400 mx-auto mb-2"></i>
          <p class="text-sm text-gray-600 font-medium">Click to upload documents</p>
          <p class="text-xs text-gray-400">PDF, DOC, Images up to 25MB each. Max 5 files.</p>
        </div>
        <input type="file" id="doc-input" multiple accept=".pdf,.doc,.docx,image/*" class="hidden" onchange="handleDocSelect(this.files)">
        <div id="doc-previews" class="flex flex-wrap gap-2 mt-3"></div>
      </div>

      <div class="form-section">
        <h3><i data-lucide="indian-rupee" class="w-4 h-4 text-primary-600"></i> Budget & Timeline</h3>
        <div class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Budget Min (₹)</label>
              <input type="number" id="req-budget-min" class="w-full px-4 py-2.5 border rounded-lg" placeholder="e.g., 100000">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Budget Max (₹)</label>
              <input type="number" id="req-budget-max" class="w-full px-4 py-2.5 border rounded-lg" placeholder="e.g., 500000">
            </div>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Deadline for Quotations</label>
              <input type="date" id="req-deadline" class="w-full px-4 py-2.5 border rounded-lg">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Expected Delivery Timeline</label>
              <input type="text" id="req-timeline" class="w-full px-4 py-2.5 border rounded-lg" placeholder="e.g., Within 15 days">
            </div>
          </div>
        </div>
      </div>

      <div class="form-section">
        <h3><i data-lucide="map-pin" class="w-4 h-4 text-primary-600"></i> Delivery Location</h3>
        <div class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Delivery Address</label>
            <input type="text" id="req-address" class="w-full px-4 py-2.5 border rounded-lg" placeholder="Complete delivery address">
          </div>
          <div class="grid grid-cols-3 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">City *</label>
              <input type="text" id="req-city" required class="w-full px-4 py-2.5 border rounded-lg" placeholder="Mumbai">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">State</label>
              <input type="text" id="req-state" class="w-full px-4 py-2.5 border rounded-lg" placeholder="Maharashtra">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Pincode</label>
              <input type="text" id="req-pincode" class="w-full px-4 py-2.5 border rounded-lg" placeholder="400001">
            </div>
          </div>
        </div>
      </div>

      <div class="form-section">
        <h3><i data-lucide="settings" class="w-4 h-4 text-primary-600"></i> Preferences</h3>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Priority</label>
            <select id="req-urgency" class="w-full px-4 py-2.5 border rounded-lg bg-white">
              <option value="normal">Normal</option>
              <option value="urgent">Urgent (Need quickly)</option>
              <option value="critical">Critical (ASAP)</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Who can see this?</label>
            <select id="req-visibility" class="w-full px-4 py-2.5 border rounded-lg bg-white">
              <option value="public">Public (All vendors can bid)</option>
              <option value="private">Private (Invite-only)</option>
            </select>
          </div>
        </div>
      </div>

      <button type="submit" class="w-full py-3.5 bg-primary-600 text-white rounded-xl hover:bg-primary-700 font-semibold text-lg shadow-lg shadow-primary-200">
        Post Requirement
      </button>
    </form>
  </div>`;
}

// ========== SUBMIT QUOTATION (Enhanced with uploads + Q&A for tenders) ==========
function renderSubmitQuotation() {
  return `
  <div class="max-w-3xl mx-auto px-4 py-8">
    <h1 class="text-2xl font-bold mb-2">Submit Your Quotation</h1>
    <p class="text-gray-600 mb-6">Provide your best offer with photos and supporting documents</p>
    <div id="quotation-form-container"><div class="text-center py-12 text-gray-400">Loading requirement details...</div></div>
  </div>`;
}

// ========== BROWSE ==========
function renderBrowse() {
  return `
  <div class="max-w-7xl mx-auto px-4 py-8">
    <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
      <h1 class="text-2xl font-bold">Open Requirements</h1>
      <div class="flex gap-2 flex-wrap">
        <input type="text" id="search-input" placeholder="Search requirements..." class="px-4 py-2 border rounded-lg text-sm w-52" onkeyup="if(event.key==='Enter')loadRequirements()">
        <select id="filter-type" class="px-3 py-2 border rounded-lg text-sm bg-white" onchange="loadRequirements()">
          <option value="">All Types</option><option value="single_product">Product</option><option value="multi_product">Multi-Product</option><option value="service">Service</option><option value="tender">Tender</option>
        </select>
        <select id="filter-category" class="px-3 py-2 border rounded-lg text-sm bg-white" onchange="loadRequirements()">
          <option value="">All Categories</option>
        </select>
        <button onclick="loadRequirements()" class="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm hover:bg-primary-700"><i data-lucide="search" class="w-4 h-4 inline"></i></button>
      </div>
    </div>
    <div id="requirements-list" class="space-y-4"><div class="text-center py-12 text-gray-400">Loading...</div></div>
  </div>`;
}

// ========== REQUIREMENT DETAIL ==========
function renderRequirementDetail() {
  return `<div class="max-w-5xl mx-auto px-4 py-8"><div id="requirement-detail-content"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`;
}

// ========== DASHBOARD ==========
function renderDashboard() {
  if (!currentUser) return '';
  if (currentUser.role === 'admin') return renderAdminDashboard();
  if (currentUser.role === 'seller') return renderSellerDashboard();
  return renderBuyerDashboard();
}

function renderBuyerDashboard() {
  return `
  <div class="max-w-7xl mx-auto px-4 py-8">
    <div class="flex justify-between items-center mb-8">
      <div><h1 class="text-2xl font-bold">Welcome, ${currentUser.full_name}</h1><p class="text-gray-600">${currentUser.company_name || 'Buyer Dashboard'}</p></div>
      <button onclick="navigate('post-requirement')" class="px-5 py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium flex items-center gap-2"><i data-lucide="plus" class="w-4 h-4"></i> Post Requirement</button>
    </div>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
      <div class="bg-white p-5 rounded-xl shadow-sm stat-card"><div class="text-2xl font-bold text-primary-600" id="stat-reqs">-</div><div class="text-sm text-gray-600">Requirements</div></div>
      <div class="bg-white p-5 rounded-xl shadow-sm stat-card"><div class="text-2xl font-bold text-green-600" id="stat-quotes">-</div><div class="text-sm text-gray-600">Quotes Received</div></div>
      <div class="bg-white p-5 rounded-xl shadow-sm stat-card"><div class="text-2xl font-bold text-purple-600" id="stat-orders">-</div><div class="text-sm text-gray-600">Orders</div></div>
      <div class="bg-white p-5 rounded-xl shadow-sm stat-card"><div class="text-2xl font-bold text-amber-600">${formatCurrency(currentUser.wallet?.balance)}</div><div class="text-sm text-gray-600">Wallet</div></div>
    </div>
    <div class="grid md:grid-cols-3 gap-4 mb-8">
      <button onclick="navigate('my-requirements')" class="bg-white p-5 rounded-xl shadow-sm hover:shadow-md text-left"><i data-lucide="clipboard-list" class="w-8 h-8 text-primary-600 mb-2"></i><div class="font-semibold">My Requirements</div><div class="text-sm text-gray-600">View posted requirements</div></button>
      <button onclick="navigate('orders')" class="bg-white p-5 rounded-xl shadow-sm hover:shadow-md text-left"><i data-lucide="package" class="w-8 h-8 text-green-600 mb-2"></i><div class="font-semibold">Orders</div><div class="text-sm text-gray-600">Track orders & deliveries</div></button>
      <button onclick="navigate('chat')" class="bg-white p-5 rounded-xl shadow-sm hover:shadow-md text-left"><i data-lucide="message-square" class="w-8 h-8 text-indigo-600 mb-2"></i><div class="font-semibold">Messages</div><div class="text-sm text-gray-600">Chat with vendors</div></button>
    </div>
    <div class="bg-white rounded-xl shadow-sm p-6"><h3 class="font-semibold text-lg mb-4">Recent Requirements</h3><div id="buyer-recent-reqs"><div class="text-gray-400 text-center py-4">Loading...</div></div></div>
  </div>`;
}

function renderSellerDashboard() {
  return `
  <div class="max-w-7xl mx-auto px-4 py-8">
    <div class="flex justify-between items-center mb-8">
      <div><h1 class="text-2xl font-bold">Welcome, ${currentUser.full_name}</h1><p class="text-gray-600">${currentUser.company_name || 'Seller Dashboard'}</p></div>
      <button onclick="navigate('browse')" class="px-5 py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium flex items-center gap-2"><i data-lucide="search" class="w-4 h-4"></i> Find Opportunities</button>
    </div>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
      <div class="bg-white p-5 rounded-xl shadow-sm stat-card"><div class="text-2xl font-bold text-primary-600" id="stat-my-quotes">-</div><div class="text-sm text-gray-600">Quotations</div></div>
      <div class="bg-white p-5 rounded-xl shadow-sm stat-card"><div class="text-2xl font-bold text-green-600" id="stat-accepted">-</div><div class="text-sm text-gray-600">Won</div></div>
      <div class="bg-white p-5 rounded-xl shadow-sm stat-card"><div class="text-2xl font-bold text-purple-600" id="stat-seller-orders">-</div><div class="text-sm text-gray-600">Active Orders</div></div>
      <div class="bg-white p-5 rounded-xl shadow-sm stat-card"><div class="text-2xl font-bold text-amber-600">${formatCurrency(currentUser.wallet?.balance)}</div><div class="text-sm text-gray-600">Wallet</div></div>
    </div>
    <div class="grid md:grid-cols-4 gap-4 mb-8">
      <button onclick="navigate('browse')" class="bg-white p-5 rounded-xl shadow-sm hover:shadow-md text-left"><i data-lucide="search" class="w-8 h-8 text-primary-600 mb-2"></i><div class="font-semibold">Browse Leads</div></button>
      <button onclick="navigate('my-quotations')" class="bg-white p-5 rounded-xl shadow-sm hover:shadow-md text-left"><i data-lucide="file-text" class="w-8 h-8 text-blue-600 mb-2"></i><div class="font-semibold">My Quotations</div></button>
      <button onclick="navigate('orders')" class="bg-white p-5 rounded-xl shadow-sm hover:shadow-md text-left"><i data-lucide="package" class="w-8 h-8 text-green-600 mb-2"></i><div class="font-semibold">Orders</div></button>
      <button onclick="navigate('profile')" class="bg-white p-5 rounded-xl shadow-sm hover:shadow-md text-left"><i data-lucide="user" class="w-8 h-8 text-indigo-600 mb-2"></i><div class="font-semibold">Profile</div></button>
    </div>
    <div class="bg-white rounded-xl shadow-sm p-6"><h3 class="font-semibold text-lg mb-4">Open Requirements</h3><div id="seller-matching-reqs"><div class="text-gray-400 text-center py-4">Loading...</div></div></div>
  </div>`;
}

function renderAdminDashboard() {
  return `
  <div class="max-w-7xl mx-auto px-4 py-8">
    <h1 class="text-2xl font-bold mb-8">Admin Dashboard</h1>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
      <div class="bg-white p-5 rounded-xl shadow-sm stat-card"><div class="text-2xl font-bold text-primary-600" id="admin-users">-</div><div class="text-sm text-gray-600">Users</div></div>
      <div class="bg-white p-5 rounded-xl shadow-sm stat-card"><div class="text-2xl font-bold text-green-600" id="admin-reqs">-</div><div class="text-sm text-gray-600">Requirements</div></div>
      <div class="bg-white p-5 rounded-xl shadow-sm stat-card"><div class="text-2xl font-bold text-purple-600" id="admin-orders">-</div><div class="text-sm text-gray-600">Orders</div></div>
      <div class="bg-white p-5 rounded-xl shadow-sm stat-card"><div class="text-2xl font-bold text-amber-600" id="admin-gmv">-</div><div class="text-sm text-gray-600">GMV</div></div>
    </div>
    <div class="grid md:grid-cols-3 gap-4">
      <button onclick="navigate('admin')" class="bg-white p-5 rounded-xl shadow-sm hover:shadow-md text-left"><i data-lucide="users" class="w-8 h-8 text-primary-600 mb-2"></i><div class="font-semibold">Manage Users</div></button>
      <button onclick="navigate('orders')" class="bg-white p-5 rounded-xl shadow-sm hover:shadow-md text-left"><i data-lucide="package" class="w-8 h-8 text-green-600 mb-2"></i><div class="font-semibold">All Orders</div></button>
      <button onclick="navigate('browse')" class="bg-white p-5 rounded-xl shadow-sm hover:shadow-md text-left"><i data-lucide="clipboard-list" class="w-8 h-8 text-blue-600 mb-2"></i><div class="font-semibold">Requirements</div></button>
    </div>
  </div>`;
}

// ========== OTHER PAGES ==========
function renderMyRequirements() { return `<div class="max-w-7xl mx-auto px-4 py-8"><div class="flex justify-between items-center mb-6"><h1 class="text-2xl font-bold">My Requirements</h1><button onclick="navigate('post-requirement')" class="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm">+ Post New</button></div><div id="my-requirements-list" class="space-y-4"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`; }
function renderMyQuotations() { return `<div class="max-w-7xl mx-auto px-4 py-8"><h1 class="text-2xl font-bold mb-6">My Quotations</h1><div id="my-quotations-list" class="space-y-4"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`; }
function renderQuotationDetail() { return `<div class="max-w-4xl mx-auto px-4 py-8"><div id="quotation-detail-content"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`; }
function renderEditQuotation() { return `<div class="max-w-4xl mx-auto px-4 py-8"><h1 class="text-2xl font-bold mb-6">Edit Quotation</h1><div id="edit-quotation-container"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`; }
function renderOrders() { return `<div class="max-w-7xl mx-auto px-4 py-8"><h1 class="text-2xl font-bold mb-6">My Orders</h1><div id="orders-list" class="space-y-4"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`; }
function renderOrderDetail() { return `<div class="max-w-5xl mx-auto px-4 py-8"><div id="order-detail-content"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`; }
function renderTenders() { return `<div class="max-w-7xl mx-auto px-4 py-8"><h1 class="text-2xl font-bold mb-6">Active Tenders & RFQs</h1><div id="tenders-list" class="space-y-4"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`; }
function renderTenderDetail() { return `<div class="max-w-5xl mx-auto px-4 py-8"><div id="tender-detail-content"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`; }
function renderVendors() { return `<div class="max-w-7xl mx-auto px-4 py-8"><h1 class="text-2xl font-bold mb-6">Find Verified Vendors</h1><div class="flex gap-2 mb-6 flex-wrap"><input type="text" id="vendor-search" placeholder="Search by name, keywords..." class="px-4 py-2 border rounded-lg text-sm flex-1 min-w-[200px]"><input type="text" id="vendor-city" placeholder="City" class="px-4 py-2 border rounded-lg text-sm w-32"><button onclick="loadVendors()" class="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm">Search</button></div><div id="vendors-list" class="grid md:grid-cols-2 lg:grid-cols-3 gap-4"><div class="text-center py-12 text-gray-400 col-span-3">Loading...</div></div></div>`; }
function renderChat() { return `<div class="max-w-5xl mx-auto px-4 py-8"><h1 class="text-2xl font-bold mb-6">Messages</h1><div class="bg-white rounded-xl shadow-sm overflow-hidden" style="min-height:500px"><div class="grid md:grid-cols-3" style="min-height:500px"><div class="border-r" id="conversations-list"><div class="p-4 text-gray-400 text-center text-sm">Loading...</div></div><div class="md:col-span-2 flex flex-col" id="chat-area"><div class="flex-1 flex items-center justify-center text-gray-400 p-8">Select a conversation</div></div></div></div></div>`; }
function renderNotifications() { return `<div class="max-w-3xl mx-auto px-4 py-8"><div class="flex justify-between items-center mb-6"><h1 class="text-2xl font-bold">Notifications</h1><button onclick="markAllRead()" class="text-sm text-primary-600 hover:underline">Mark all read</button></div><div id="notifications-list" class="space-y-3"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`; }
function renderAdmin() { return `<div class="max-w-7xl mx-auto px-4 py-8"><h1 class="text-2xl font-bold mb-6">User Management</h1><div class="flex gap-2 mb-4"><select id="admin-role-filter" class="px-3 py-2 border rounded-lg text-sm bg-white" onchange="loadAdminUsers()"><option value="">All Roles</option><option value="buyer">Buyers</option><option value="seller">Sellers</option></select><select id="admin-kyc-filter" class="px-3 py-2 border rounded-lg text-sm bg-white" onchange="loadAdminUsers()"><option value="">All KYC</option><option value="pending">Pending</option><option value="submitted">Submitted</option><option value="verified">Verified</option></select><input type="text" id="admin-search" placeholder="Search..." class="px-3 py-2 border rounded-lg text-sm flex-1"></div><div id="admin-users-list" class="bg-white rounded-xl shadow-sm overflow-hidden"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`; }
function renderProfile() { return `<div class="max-w-3xl mx-auto px-4 py-8"><h1 class="text-2xl font-bold mb-6">My Profile</h1><div id="profile-content"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`; }
function renderAuctions() { return `<div class="max-w-7xl mx-auto px-4 py-8"><h1 class="text-2xl font-bold mb-6">Reverse Auctions</h1><div id="auctions-list" class="space-y-4"><div class="text-center py-12 text-gray-400">Loading...</div></div></div>`; }

// ========== FILE UPLOAD STATE ==========
let selectedPhotos = [];
let selectedDocs = [];
let quotPhotos = [];
let quotDocs = [];

function handlePhotoSelect(files) {
  for (const file of files) {
    if (selectedPhotos.length >= 5) break;
    if (file.size > 10 * 1024 * 1024) { toast('File too large (max 10MB)', 'error'); continue; }
    selectedPhotos.push(file);
  }
  renderPhotoPreview();
}

function renderPhotoPreview() {
  const el = document.getElementById('photo-previews');
  if (!el) return;
  el.innerHTML = selectedPhotos.map((f, i) => `
    <div class="relative">
      <img src="${URL.createObjectURL(f)}" class="preview-thumb">
      <button onclick="selectedPhotos.splice(${i},1);renderPhotoPreview()" class="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center">&times;</button>
      <div class="text-xs text-gray-500 mt-1 w-20 truncate">${f.name}</div>
    </div>`).join('');
}

function handleDocSelect(files) {
  for (const file of files) {
    if (selectedDocs.length >= 5) break;
    if (file.size > 25 * 1024 * 1024) { toast('File too large (max 25MB)', 'error'); continue; }
    selectedDocs.push(file);
  }
  renderDocPreview();
}

function renderDocPreview() {
  const el = document.getElementById('doc-previews');
  if (!el) return;
  el.innerHTML = selectedDocs.map((f, i) => `
    <div class="file-chip">
      <i data-lucide="${f.type.includes('pdf') ? 'file-text' : 'image'}" class="w-4 h-4 text-gray-500"></i>
      <span class="max-w-[120px] truncate">${f.name}</span>
      <button onclick="selectedDocs.splice(${i},1);renderDocPreview()" class="text-red-500 font-bold">&times;</button>
    </div>`).join('');
  lucide.createIcons();
}

// Quotation uploads
function handleQuotPhotoSelect(files) {
  for (const file of files) { if (quotPhotos.length >= 5) break; quotPhotos.push(file); }
  renderQuotPhotoPreview();
}
function renderQuotPhotoPreview() {
  const el = document.getElementById('quot-photo-previews');
  if (!el) return;
  el.innerHTML = quotPhotos.map((f, i) => `<div class="relative"><img src="${URL.createObjectURL(f)}" class="preview-thumb"><button onclick="quotPhotos.splice(${i},1);renderQuotPhotoPreview()" class="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full text-xs">&times;</button></div>`).join('');
}
function handleQuotDocSelect(files) {
  for (const file of files) { if (quotDocs.length >= 5) break; quotDocs.push(file); }
  renderQuotDocPreview();
}
function renderQuotDocPreview() {
  const el = document.getElementById('quot-doc-previews');
  if (!el) return;
  el.innerHTML = quotDocs.map((f, i) => `<div class="file-chip"><i data-lucide="${f.type.includes('pdf')?'file-text':'image'}" class="w-4 h-4 text-gray-500"></i><span class="max-w-[120px] truncate">${f.name}</span><button onclick="quotDocs.splice(${i},1);renderQuotDocPreview()" class="text-red-500 font-bold">&times;</button></div>`).join('');
  lucide.createIcons();
}

// ========== CATEGORY CASCADING ==========
function onCategoryChange() {
  const catId = document.getElementById('req-category').value;
  const subSel = document.getElementById('req-subcategory');
  subSel.innerHTML = '<option value="">-- Select Sub-Category --</option>';
  if (!catId) return;
  const parent = categoriesCache.find(c => c.id === catId);
  if (parent && parent.children) {
    parent.children.forEach(sc => {
      subSel.innerHTML += `<option value="${sc.id}">${sc.name}</option>`;
    });
  }
}

// ========== MULTI-PRODUCT ITEMS ==========
let productItemCounter = 0;
let productItemFiles = {}; // { idx: { photos: [], docs: [] } }

function toggleMultiProductItems() {
  const type = document.getElementById('req-type').value;
  const section = document.getElementById('multi-product-section');
  if (!section) return;
  if (type === 'multi_product') {
    section.style.display = '';
    if (!document.querySelectorAll('.product-item-row').length) { addProductItem(); addProductItem(); }
  } else {
    section.style.display = 'none';
  }
  lucide.createIcons();
}

function addProductItem() {
  const list = document.getElementById('product-items-list');
  if (!list) return;
  productItemCounter++;
  const idx = productItemCounter;
  productItemFiles[idx] = { photos: [], docs: [] };
  const row = document.createElement('div');
  row.className = 'product-item-row bg-gray-50 rounded-lg p-4 border';
  row.id = `product-item-${idx}`;
  row.dataset.idx = idx;
  row.innerHTML = `
    <div class="flex justify-between items-center mb-3">
      <span class="text-sm font-semibold text-gray-700">Item #${document.querySelectorAll('.product-item-row').length + 1}</span>
      <button type="button" onclick="removeProductItem(${idx})" class="text-red-500 hover:text-red-700 text-xs flex items-center gap-1"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i> Remove</button>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div class="md:col-span-2">
        <label class="block text-xs font-medium text-gray-600 mb-1">Product Name *</label>
        <input type="text" class="pi-name w-full px-3 py-2 border rounded-lg text-sm" placeholder="e.g., Business Laptops" required>
      </div>
      <div>
        <label class="block text-xs font-medium text-gray-600 mb-1">Quantity *</label>
        <input type="number" class="pi-qty w-full px-3 py-2 border rounded-lg text-sm" placeholder="e.g., 50" min="1" required>
      </div>
      <div>
        <label class="block text-xs font-medium text-gray-600 mb-1">Unit</label>
        <select class="pi-unit w-full px-3 py-2 border rounded-lg text-sm bg-white">
          <option value="units">Units</option><option value="pieces">Pieces</option><option value="sets">Sets</option><option value="lots">Lots</option><option value="sq ft">Sq. Ft</option><option value="sq m">Sq. Meter</option><option value="kg">KG</option><option value="tonnes">Tonnes</option><option value="meters">Meters</option><option value="liters">Liters</option>
        </select>
      </div>
      <div>
        <label class="block text-xs font-medium text-gray-600 mb-1">Budget Min (₹)</label>
        <input type="number" class="pi-budget-min w-full px-3 py-2 border rounded-lg text-sm" placeholder="e.g., 30000">
      </div>
      <div>
        <label class="block text-xs font-medium text-gray-600 mb-1">Budget Max (₹)</label>
        <input type="number" class="pi-budget-max w-full px-3 py-2 border rounded-lg text-sm" placeholder="e.g., 50000">
      </div>
      <div class="md:col-span-2">
        <label class="block text-xs font-medium text-gray-600 mb-1">Description</label>
        <input type="text" class="pi-desc w-full px-3 py-2 border rounded-lg text-sm" placeholder="e.g., i5 12th Gen, 16GB, 512GB SSD, 14 inch FHD">
      </div>
      <div class="md:col-span-2">
        <label class="block text-xs font-medium text-gray-600 mb-1">Specifications / Requirements</label>
        <input type="text" class="pi-specs w-full px-3 py-2 border rounded-lg text-sm" placeholder="e.g., HP/Dell/Lenovo, Win11 Pro, 3yr warranty">
      </div>
      <div>
        <label class="block text-xs font-medium text-gray-600 mb-1">Product Photos</label>
        <div class="flex items-center gap-2">
          <button type="button" onclick="document.getElementById('pi-photo-${idx}').click()" class="px-3 py-1.5 text-xs border border-gray-300 rounded-lg hover:bg-gray-100 flex items-center gap-1"><i data-lucide="camera" class="w-3.5 h-3.5"></i> Add Photos</button>
          <span class="text-xs text-gray-400 pi-photo-count">No photos</span>
        </div>
        <input type="file" id="pi-photo-${idx}" multiple accept="image/*" class="hidden" onchange="handleItemPhotoSelect(${idx}, this.files)">
        <div id="pi-photo-preview-${idx}" class="flex flex-wrap gap-2 mt-2"></div>
      </div>
      <div>
        <label class="block text-xs font-medium text-gray-600 mb-1">Documents</label>
        <div class="flex items-center gap-2">
          <button type="button" onclick="document.getElementById('pi-doc-${idx}').click()" class="px-3 py-1.5 text-xs border border-gray-300 rounded-lg hover:bg-gray-100 flex items-center gap-1"><i data-lucide="file-text" class="w-3.5 h-3.5"></i> Add Docs</button>
          <span class="text-xs text-gray-400 pi-doc-count">No documents</span>
        </div>
        <input type="file" id="pi-doc-${idx}" multiple accept=".pdf,.doc,.docx,image/*" class="hidden" onchange="handleItemDocSelect(${idx}, this.files)">
        <div id="pi-doc-preview-${idx}" class="flex flex-wrap gap-2 mt-2"></div>
      </div>
    </div>`;
  list.appendChild(row);
  lucide.createIcons();
}

function handleItemPhotoSelect(idx, files) {
  if (!productItemFiles[idx]) return;
  for (const file of files) {
    if (productItemFiles[idx].photos.length >= 3) break;
    if (file.size > 10 * 1024 * 1024) { toast('File too large (max 10MB)', 'error'); continue; }
    productItemFiles[idx].photos.push(file);
  }
  const preview = document.getElementById(`pi-photo-preview-${idx}`);
  const count = document.querySelector(`#product-item-${idx} .pi-photo-count`);
  if (count) count.textContent = `${productItemFiles[idx].photos.length} photo(s)`;
  if (preview) {
    preview.innerHTML = productItemFiles[idx].photos.map((f, i) => {
      const url = URL.createObjectURL(f);
      return `<div class="relative"><img src="${url}" class="w-12 h-12 object-cover rounded border"><button type="button" onclick="removeItemPhoto(${idx},${i})" class="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 text-xs flex items-center justify-center">x</button></div>`;
    }).join('');
  }
}

function removeItemPhoto(idx, photoIdx) {
  if (!productItemFiles[idx]) return;
  productItemFiles[idx].photos.splice(photoIdx, 1);
  handleItemPhotoSelect(idx, []); // re-render
}

function handleItemDocSelect(idx, files) {
  if (!productItemFiles[idx]) return;
  for (const file of files) {
    if (productItemFiles[idx].docs.length >= 3) break;
    if (file.size > 25 * 1024 * 1024) { toast('File too large (max 25MB)', 'error'); continue; }
    productItemFiles[idx].docs.push(file);
  }
  const count = document.querySelector(`#product-item-${idx} .pi-doc-count`);
  if (count) count.textContent = `${productItemFiles[idx].docs.length} doc(s)`;
  const preview = document.getElementById(`pi-doc-preview-${idx}`);
  if (preview) {
    preview.innerHTML = productItemFiles[idx].docs.map((f, i) =>
      `<div class="flex items-center gap-1 bg-white border rounded px-2 py-1 text-xs"><span class="truncate max-w-[100px]">${f.name}</span><button type="button" onclick="removeItemDoc(${idx},${i})" class="text-red-500 ml-1">x</button></div>`
    ).join('');
  }
}

function removeItemDoc(idx, docIdx) {
  if (!productItemFiles[idx]) return;
  productItemFiles[idx].docs.splice(docIdx, 1);
  handleItemDocSelect(idx, []); // re-render
}

function removeProductItem(idx) {
  const row = document.getElementById(`product-item-${idx}`);
  if (row) row.remove();
  delete productItemFiles[idx];
  renumberProductItems();
}

function renumberProductItems() {
  document.querySelectorAll('.product-item-row').forEach((row, i) => {
    const label = row.querySelector('.text-sm.font-semibold');
    if (label) label.textContent = `Item #${i + 1}`;
  });
}

async function collectProductItems() {
  const items = [];
  const rows = document.querySelectorAll('.product-item-row');
  for (const row of rows) {
    const name = row.querySelector('.pi-name').value.trim();
    const qty = row.querySelector('.pi-qty').value;
    if (!name) continue;
    const idx = parseInt(row.dataset.idx);
    let imageUrls = [], docUrls = [];
    if (productItemFiles[idx]) {
      if (productItemFiles[idx].photos.length) imageUrls = await uploadFiles(productItemFiles[idx].photos);
      if (productItemFiles[idx].docs.length) docUrls = await uploadFiles(productItemFiles[idx].docs);
    }
    items.push({
      item_name: name,
      quantity: parseInt(qty) || 1,
      unit: row.querySelector('.pi-unit').value,
      description: row.querySelector('.pi-desc').value.trim() || null,
      specifications: row.querySelector('.pi-specs').value.trim() || null,
      budget_min: row.querySelector('.pi-budget-min').value ? parseFloat(row.querySelector('.pi-budget-min').value) : null,
      budget_max: row.querySelector('.pi-budget-max').value ? parseFloat(row.querySelector('.pi-budget-max').value) : null,
      images: imageUrls.length ? JSON.stringify(imageUrls) : null,
      documents: docUrls.length ? JSON.stringify(docUrls) : null,
    });
  }
  return items;
}

// ========== EVENT BINDINGS ==========
function bindEvents() {
  // Login
  const loginForm = document.getElementById('login-form');
  if (loginForm) loginForm.onsubmit = async (e) => { e.preventDefault(); try { await login(document.getElementById('login-email').value, document.getElementById('login-password').value); } catch (err) { toast(err.message, 'error'); } };

  // Register
  const regForm = document.getElementById('register-form');
  if (regForm) regForm.onsubmit = async (e) => { e.preventDefault(); try { await register({ full_name: document.getElementById('reg-name').value, email: document.getElementById('reg-email').value, password: document.getElementById('reg-password').value, role: document.getElementById('reg-role').value, phone: document.getElementById('reg-phone').value, company_name: document.getElementById('reg-company').value, city: document.getElementById('reg-city').value, state: document.getElementById('reg-state').value, gst_number: document.getElementById('reg-gst').value }); } catch (err) { toast(err.message, 'error'); } };

  // Post Requirement
  const postForm = document.getElementById('post-req-form');
  if (postForm) {
    selectedPhotos = []; selectedDocs = []; productItemCounter = 0;
    loadCategoriesForForm();
    toggleMultiProductItems();
    postForm.onsubmit = async (e) => {
      e.preventDefault();
      const btn = postForm.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = 'Uploading & Posting...';
      try {
        let imageUrls = [], docUrls = [];
        if (selectedPhotos.length) imageUrls = await uploadFiles(selectedPhotos);
        if (selectedDocs.length) docUrls = await uploadFiles(selectedDocs);

        const reqType = document.getElementById('req-type').value;
        const data = {
          title: document.getElementById('req-title').value,
          description: document.getElementById('req-desc').value,
          requirement_type: reqType,
          category_id: document.getElementById('req-category').value || null,
          subcategory_id: document.getElementById('req-subcategory').value || null,
          quantity: document.getElementById('req-qty').value ? parseInt(document.getElementById('req-qty').value) : null,
          unit: document.getElementById('req-unit').value || null,
          budget_min: document.getElementById('req-budget-min').value ? parseFloat(document.getElementById('req-budget-min').value) : null,
          budget_max: document.getElementById('req-budget-max').value ? parseFloat(document.getElementById('req-budget-max').value) : null,
          delivery_location: document.getElementById('req-address').value || null,
          delivery_city: document.getElementById('req-city').value,
          delivery_state: document.getElementById('req-state').value,
          delivery_pincode: document.getElementById('req-pincode').value || null,
          deadline: document.getElementById('req-deadline').value || null,
          delivery_timeline: document.getElementById('req-timeline').value || null,
          specifications: document.getElementById('req-specs').value || null,
          urgency: document.getElementById('req-urgency').value,
          visibility: document.getElementById('req-visibility').value,
          images: imageUrls.length ? JSON.stringify(imageUrls) : null,
          documents: docUrls.length ? JSON.stringify(docUrls) : null,
        };
        if (reqType === 'multi_product') {
          const items = await collectProductItems();
          if (!items.length) { toast('Please add at least one product item', 'error'); btn.disabled = false; btn.textContent = 'Post Requirement'; return; }
          data.items = items;
        }
        await api('/api/requirements', { method: 'POST', body: JSON.stringify(data) });
        toast('Requirement posted successfully! Vendors will be notified.');
        navigate('my-requirements');
      } catch (err) { toast(err.message, 'error'); btn.disabled = false; btn.textContent = 'Post Requirement'; }
    };
  }

  // Load page data
  if (currentPage === 'home') loadHomePage();
  if (currentPage === 'browse') loadRequirements();
  if (currentPage === 'requirement-detail') loadRequirementDetail();
  if (currentPage === 'my-requirements') loadMyRequirements();
  if (currentPage === 'my-quotations') loadMyQuotations();
  if (currentPage === 'quotation-detail') loadQuotationDetail();
  if (currentPage === 'submit-quotation') loadQuotationForm();
  if (currentPage === 'edit-quotation') loadEditQuotationForm();
  if (currentPage === 'orders') loadOrders();
  if (currentPage === 'order-detail') loadOrderDetail();
  if (currentPage === 'tenders') loadTenders();
  if (currentPage === 'tender-detail') loadTenderDetail();
  if (currentPage === 'vendors') loadVendors();
  if (currentPage === 'chat') loadConversations();
  if (currentPage === 'notifications') loadNotifications();
  if (currentPage === 'admin') loadAdminUsers();
  if (currentPage === 'profile') loadProfile();
  if (currentPage === 'auctions') loadAuctions();
  if (currentPage === 'dashboard') loadDashboardData();
}

// ========== DATA LOADERS ==========
async function loadHomePage() {
  try {
    const [cats, reqs] = await Promise.all([api('/api/categories'), api('/api/requirements?limit=6')]);
    categoriesCache = cats;
    const catEl = document.getElementById('home-categories');
    if (catEl) { catEl.innerHTML = cats.map(c => `<div class="p-4 bg-gray-50 rounded-xl hover:bg-primary-50 hover:shadow-sm cursor-pointer text-center transition-all" onclick="navigate('browse')"><i data-lucide="${c.icon||'folder'}" class="w-8 h-8 mx-auto text-primary-600 mb-2"></i><div class="text-sm font-medium">${c.name}</div><div class="text-xs text-gray-500">${c.children?.length||0} sub-categories</div></div>`).join(''); lucide.createIcons(); }
    const reqEl = document.getElementById('home-requirements');
    if (reqEl && reqs.data) { reqEl.innerHTML = reqs.data.map(r => renderReqCard(r)).join(''); lucide.createIcons(); }
  } catch (err) { console.error(err); }
}

async function loadCategoriesForForm() {
  try {
    if (!categoriesCache.length) categoriesCache = await api('/api/categories');
    const sel = document.getElementById('req-category');
    if (sel) { sel.innerHTML = '<option value="">-- Select Category --</option>' + categoriesCache.map(c => `<option value="${c.id}">${c.name}</option>`).join(''); }
    // Also populate browse filter
    const filterCat = document.getElementById('filter-category');
    if (filterCat) { filterCat.innerHTML = '<option value="">All Categories</option>' + categoriesCache.map(c => `<option value="${c.id}">${c.name}</option>`).join(''); }
  } catch (e) {}
}

async function loadDashboardData() {
  if (!currentUser) return;
  try {
    if (currentUser.role === 'buyer') {
      const reqs = await api('/api/requirements/my');
      const el = document.getElementById('stat-reqs'); if (el) el.textContent = reqs.length;
      const sqEl = document.getElementById('stat-quotes'); if (sqEl) sqEl.textContent = reqs.reduce((s, r) => s + (r.total_quotations || 0), 0);
      const orders = await api('/api/orders/my');
      const oEl = document.getElementById('stat-orders'); if (oEl) oEl.textContent = orders.filter(o => !['completed','cancelled'].includes(o.status)).length;
      const recentEl = document.getElementById('buyer-recent-reqs');
      if (recentEl) { recentEl.innerHTML = reqs.slice(0, 5).map(r => `<div class="flex justify-between items-center py-3 border-b last:border-0 cursor-pointer hover:bg-gray-50 px-2 rounded" onclick="navigate('requirement-detail',{id:'${r.id}'})"><div><div class="font-medium">${r.title}</div><div class="text-sm text-gray-500">${formatDate(r.created_at)}</div></div><div class="flex items-center gap-3"><span class="text-sm text-primary-600 font-medium">${r.total_quotations} quotes</span><span class="badge ${getStatusColor(r.status)}">${r.status}</span></div></div>`).join('') || '<div class="text-gray-400 text-center py-4">No requirements yet</div>'; }
    } else if (currentUser.role === 'seller') {
      const quotes = await api('/api/quotations/my');
      const mqEl = document.getElementById('stat-my-quotes'); if (mqEl) mqEl.textContent = quotes.length;
      const accEl = document.getElementById('stat-accepted'); if (accEl) accEl.textContent = quotes.filter(q => q.status === 'accepted').length;
      const orders = await api('/api/orders/my');
      const soEl = document.getElementById('stat-seller-orders'); if (soEl) soEl.textContent = orders.filter(o => !['completed','cancelled'].includes(o.status)).length;
      const reqs = await api('/api/requirements?limit=8');
      const matchEl = document.getElementById('seller-matching-reqs');
      if (matchEl && reqs.data) { matchEl.innerHTML = reqs.data.map(r => `<div class="flex justify-between items-center py-3 border-b last:border-0 cursor-pointer hover:bg-gray-50 px-2 rounded" onclick="navigate('requirement-detail',{id:'${r.id}'})"><div><div class="font-medium">${r.title}</div><div class="text-sm text-gray-500">${r.buyer_company||r.buyer_name} | ${r.delivery_city||''}</div></div><div class="flex items-center gap-3"><span class="text-sm font-medium">${r.budget_max?formatCurrency(r.budget_max):'Open'}</span><span class="badge ${getStatusColor(r.urgency)}">${r.urgency}</span></div></div>`).join('') || '<div class="text-gray-400 text-center py-4">No requirements</div>'; }
    } else if (currentUser.role === 'admin') {
      const stats = await api('/api/admin/stats');
      const m = {'admin-users':stats.total_users,'admin-reqs':stats.total_requirements,'admin-orders':stats.total_orders,'admin-gmv':formatCurrency(stats.total_gmv)};
      Object.entries(m).forEach(([id,val]) => { const el = document.getElementById(id); if (el) el.textContent = val; });
    }
  } catch (err) { console.error(err); }
}

async function loadRequirements() {
  try {
    if (!categoriesCache.length) categoriesCache = await api('/api/categories');
    loadCategoriesForForm();
    const search = document.getElementById('search-input')?.value || '';
    const type = document.getElementById('filter-type')?.value || '';
    const catId = document.getElementById('filter-category')?.value || '';
    const params = new URLSearchParams({ limit: 20 });
    if (search) params.set('search', search);
    if (type) params.set('requirement_type', type);
    if (catId) params.set('category_id', catId);
    const data = await api(`/api/requirements?${params}`);
    const el = document.getElementById('requirements-list');
    if (el && data.data) { el.innerHTML = data.data.length ? data.data.map(r => renderReqCard(r)).join('') : '<div class="text-center py-12 text-gray-400">No requirements found. Try different filters.</div>'; lucide.createIcons(); }
  } catch (err) { toast(err.message, 'error'); }
}

function renderReqCard(r) {
  const images = r.images ? JSON.parse(r.images) : [];
  const typeLabels = { single_product:'Product', multi_product:'Multi-Product', service:'Service', tender:'Tender' };
  return `
  <div class="bg-white rounded-xl shadow-sm p-5 hover:shadow-md cursor-pointer border border-gray-100 transition-all" onclick="navigate('requirement-detail',{id:'${r.id}'})">
    <div class="flex gap-4">
      ${images.length ? `<img src="${images[0]}" class="w-20 h-20 object-cover rounded-lg flex-shrink-0 bg-gray-100">` : ''}
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 mb-1 flex-wrap">
          <span class="badge ${getStatusColor(r.urgency)}">${r.urgency}</span>
          <span class="badge bg-blue-50 text-blue-700">${typeLabels[r.requirement_type]||r.requirement_type}</span>
          ${r.category_name ? `<span class="text-xs text-gray-500">${r.category_name}</span>` : ''}
        </div>
        <h3 class="font-semibold text-base mb-1 truncate">${r.title}</h3>
        <div class="flex flex-wrap gap-3 text-sm text-gray-500">
          ${r.budget_max ? `<span>${formatCurrency(r.budget_min)} - ${formatCurrency(r.budget_max)}</span>` : ''}
          ${r.delivery_city ? `<span><i data-lucide="map-pin" class="w-3 h-3 inline"></i> ${r.delivery_city}</span>` : ''}
          ${r.quantity ? `<span>${r.quantity} ${r.unit||'units'}</span>` : ''}
        </div>
        <div class="flex justify-between items-center mt-2">
          <span class="text-xs text-gray-400">${r.buyer_company||r.buyer_name||''} | ${formatDate(r.created_at)}</span>
          <span class="text-xs text-primary-600 font-semibold">${r.total_quotations||0} bids</span>
        </div>
      </div>
    </div>
  </div>`;
}

async function loadRequirementDetail() {
  const { id } = window.currentParams || {};
  if (!id) return;
  try {
    const r = await api(`/api/requirements/${id}`);
    const el = document.getElementById('requirement-detail-content');
    const isOwner = currentUser && currentUser.id === r.buyer_id;
    const isSeller = currentUser && currentUser.role === 'seller';
    const images = r.images ? JSON.parse(r.images) : [];
    const docs = r.documents ? JSON.parse(r.documents) : [];

    el.innerHTML = `
      <div class="bg-white rounded-xl shadow-sm p-6 mb-6">
        <div class="flex justify-between items-start mb-4">
          <div>
            <div class="flex items-center gap-2 mb-2"><span class="badge ${getStatusColor(r.status)}">${r.status}</span><span class="badge ${getStatusColor(r.urgency)}">${r.urgency}</span><span class="badge bg-gray-100 text-gray-700">${r.requirement_type.replace('_',' ')}</span></div>
            <h1 class="text-2xl font-bold">${r.title}</h1>
          </div>
          ${isSeller && r.status === 'open' && (!r.my_quotation || ['withdrawn','rejected'].includes(r.my_quotation.status)) ? `<button onclick="navigate('submit-quotation',{requirement_id:'${r.id}'})" class="px-5 py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium whitespace-nowrap">Submit Quotation</button>` : ''}
        </div>
        ${r.description ? `<p class="text-gray-700 mb-4">${r.description}</p>` : ''}

        ${images.length ? `
        <div class="mb-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-2">Reference Photos</h4>
          <div class="flex flex-wrap gap-3">${images.map(img => `<a href="${img}" target="_blank"><img src="${img}" class="w-24 h-24 object-cover rounded-lg border hover:opacity-80 transition-opacity"></a>`).join('')}</div>
        </div>` : ''}

        ${docs.length ? `
        <div class="mb-4">
          <h4 class="text-sm font-semibold text-gray-700 mb-2">Attached Documents</h4>
          <div class="flex flex-wrap gap-2">${docs.map(doc => `<a href="${doc}" target="_blank" class="file-chip hover:bg-gray-200"><i data-lucide="${doc.endsWith('.pdf')?'file-text':'image'}" class="w-4 h-4 text-primary-600"></i><span>${doc.split('/').pop()}</span><i data-lucide="external-link" class="w-3 h-3"></i></a>`).join('')}</div>
        </div>` : ''}

        ${r.specifications ? `<div class="bg-gray-50 rounded-lg p-4 mb-4"><h4 class="font-medium text-sm text-gray-700 mb-1">Specifications</h4><p class="text-sm text-gray-600 whitespace-pre-line">${r.specifications}</p></div>` : ''}

        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          ${r.category_name ? `<div><span class="text-gray-500 block">Category</span><span class="font-medium">${r.category_name}</span></div>` : ''}
          ${r.quantity ? `<div><span class="text-gray-500 block">Quantity</span><span class="font-medium">${r.quantity} ${r.unit||''}</span></div>` : ''}
          ${r.budget_max ? `<div><span class="text-gray-500 block">Budget</span><span class="font-medium">${formatCurrency(r.budget_min)} - ${formatCurrency(r.budget_max)}</span></div>` : ''}
          ${r.delivery_city ? `<div><span class="text-gray-500 block">Location</span><span class="font-medium">${r.delivery_city}, ${r.delivery_state||''}</span></div>` : ''}
          ${r.deadline ? `<div><span class="text-gray-500 block">Deadline</span><span class="font-medium">${formatDate(r.deadline)}</span></div>` : ''}
          ${r.delivery_timeline ? `<div><span class="text-gray-500 block">Timeline</span><span class="font-medium">${r.delivery_timeline}</span></div>` : ''}
          <div><span class="text-gray-500 block">Posted by</span><span class="font-medium">${r.buyer_company||r.buyer_name}</span></div>
          <div><span class="text-gray-500 block">Quotations</span><span class="font-medium text-primary-600">${r.quotation_count}</span></div>
        </div>
      </div>

      ${r.items && r.items.length > 0 ? `
      <div class="bg-white rounded-xl shadow-sm p-6 mb-6">
        <h3 class="font-semibold text-lg mb-4">Items Required (${r.items.length})</h3>
        <div class="space-y-4">${r.items.map((item,i) => {
          const itemImgs = item.images ? JSON.parse(item.images) : [];
          const itemDocs = item.documents ? JSON.parse(item.documents) : [];
          return `
          <div class="bg-gray-50 rounded-lg p-4 border">
            <div class="flex justify-between items-start mb-2">
              <div>
                <span class="font-semibold">${i+1}. ${item.item_name}</span>
                <span class="text-sm text-gray-500 ml-2">${item.quantity} ${item.unit||'units'}</span>
              </div>
              ${item.budget_min || item.budget_max ? `<span class="text-sm font-medium text-primary-600">${item.budget_min ? formatCurrency(item.budget_min) : ''}${item.budget_min && item.budget_max ? ' - ' : ''}${item.budget_max ? formatCurrency(item.budget_max) : ''}</span>` : ''}
            </div>
            ${item.description ? `<div class="text-sm text-gray-600 mb-1">${item.description}</div>` : ''}
            ${item.specifications ? `<div class="text-sm text-gray-500 mb-2"><span class="font-medium text-gray-600">Specs:</span> ${item.specifications}</div>` : ''}
            ${itemImgs.length ? `<div class="flex flex-wrap gap-2 mb-2">${itemImgs.map(img => `<a href="${img}" target="_blank"><img src="${img}" class="w-16 h-16 object-cover rounded border hover:opacity-80"></a>`).join('')}</div>` : ''}
            ${itemDocs.length ? `<div class="flex flex-wrap gap-2">${itemDocs.map((d,j) => `<a href="${d}" target="_blank" class="px-2 py-1 bg-white border rounded text-xs text-primary-600 hover:bg-gray-100 flex items-center gap-1"><i data-lucide="file-text" class="w-3 h-3"></i> Doc ${j+1}</a>`).join('')}</div>` : ''}
          </div>`;
        }).join('')}</div>
      </div>` : ''}

      ${isSeller && r.my_quotation ? (() => {
        const mq = r.my_quotation;
        const mqImages = mq.images ? JSON.parse(mq.images) : [];
        const mqDocs = mq.technical_document ? JSON.parse(mq.technical_document) : [];
        const mqCanEdit = !['withdrawn','accepted','rejected'].includes(mq.status);
        return `
      <div class="bg-white rounded-xl shadow-sm p-6 mb-6 border-2 border-primary-200">
        <div class="flex justify-between items-center mb-4">
          <h3 class="font-semibold text-lg text-primary-700">Your Submitted Quotation</h3>
          <span class="badge ${getStatusColor(mq.status)}">${mq.status}</span>
        </div>
        <div class="grid md:grid-cols-2 gap-4 mb-4">
          <div class="bg-gray-50 rounded-lg p-4">
            <div class="flex justify-between mb-2"><span class="text-gray-600">Total Amount</span><span class="font-bold text-lg">${formatCurrency(mq.total_amount)}</span></div>
            ${mq.tax_amount ? `<div class="flex justify-between mb-2"><span class="text-gray-600">Tax / GST</span><span>${formatCurrency(mq.tax_amount)}</span></div>` : ''}
            <div class="flex justify-between border-t pt-2"><span class="text-gray-600 font-medium">Grand Total</span><span class="font-bold text-primary-600">${formatCurrency(mq.total_amount + (mq.tax_amount||0))}</span></div>
          </div>
          <div class="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
            <div><span class="text-gray-600">Delivery:</span> <span class="font-medium">${mq.delivery_timeline||'-'}</span></div>
            <div><span class="text-gray-600">Warranty:</span> <span class="font-medium">${mq.warranty_period||'-'}</span></div>
            <div><span class="text-gray-600">Payment:</span> <span class="font-medium">${mq.payment_terms||'-'}</span></div>
            <div><span class="text-gray-600">Submitted:</span> <span class="font-medium">${formatDate(mq.created_at)}</span></div>
          </div>
        </div>
        ${mq.notes ? `<div class="mb-4"><h4 class="text-sm font-semibold text-gray-700 mb-1">Notes</h4><p class="text-sm text-gray-600 bg-gray-50 p-3 rounded whitespace-pre-line">${mq.notes}</p></div>` : ''}
        ${mqImages.length ? `<div class="mb-4"><h4 class="text-sm font-semibold text-gray-700 mb-1">Product Photos</h4><div class="flex flex-wrap gap-2">${mqImages.map(img => `<a href="${img}" target="_blank"><img src="${img}" class="w-16 h-16 object-cover rounded border hover:opacity-80"></a>`).join('')}</div></div>` : ''}
        ${mqDocs.length ? `<div class="mb-4"><h4 class="text-sm font-semibold text-gray-700 mb-1">Documents</h4><div class="flex flex-wrap gap-2">${mqDocs.map((d,i) => `<a href="${d}" target="_blank" class="px-3 py-1.5 bg-gray-100 rounded text-sm text-primary-600 hover:bg-gray-200">Document ${i+1}</a>`).join('')}</div></div>` : ''}
        <div class="flex gap-2 pt-3 border-t">
          <button onclick="navigate('quotation-detail',{id:'${mq.id}'})" class="px-4 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-sm hover:bg-gray-200 flex items-center gap-1"><i data-lucide="eye" class="w-3.5 h-3.5"></i> View Full Details</button>
          ${mqCanEdit ? `<button onclick="navigate('edit-quotation',{id:'${mq.id}'})" class="px-4 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-sm hover:bg-blue-100 flex items-center gap-1"><i data-lucide="pencil" class="w-3.5 h-3.5"></i> Edit</button><button onclick="withdrawQuotation('${mq.id}')" class="px-4 py-1.5 bg-red-50 text-red-700 rounded-lg text-sm hover:bg-red-100 flex items-center gap-1"><i data-lucide="x-circle" class="w-3.5 h-3.5"></i> Cancel</button>` : ''}
        </div>
      </div>`;
      })() : ''}

      ${isOwner && r.quotations && r.quotations.length > 0 ? `
      <div class="bg-white rounded-xl shadow-sm p-6">
        <h3 class="font-semibold text-lg mb-4">Received Quotations (${r.quotations.length})</h3>
        <div class="space-y-4">${r.quotations.map(q => {
          const qImages = q.images ? JSON.parse(q.images) : [];
          return `
          <div class="border rounded-lg p-4 hover:border-primary-200 transition-colors">
            <div class="flex justify-between items-start">
              <div><div class="font-semibold">${q.seller_company||q.seller_name}</div><div class="text-sm text-gray-500">Rating: ${q.seller_rating||'New'}/5 | ${formatDate(q.created_at)}</div></div>
              <div class="text-right"><div class="text-xl font-bold text-primary-600">${formatCurrency(q.total_amount)}</div><div class="text-sm text-gray-500">+${formatCurrency(q.tax_amount)} tax</div></div>
            </div>
            ${qImages.length ? `<div class="flex gap-2 mt-2">${qImages.map(img => `<a href="${img}" target="_blank"><img src="${img}" class="w-16 h-16 object-cover rounded border"></a>`).join('')}</div>` : ''}
            <div class="grid grid-cols-3 gap-4 mt-3 text-sm"><div><span class="text-gray-500">Delivery:</span> ${q.delivery_timeline||'-'}</div><div><span class="text-gray-500">Warranty:</span> ${q.warranty_period||'-'}</div><div><span class="text-gray-500">Payment:</span> ${q.payment_terms||'-'}</div></div>
            ${q.notes ? `<p class="text-sm text-gray-600 mt-2 bg-gray-50 p-2 rounded">${q.notes}</p>` : ''}
            <div class="flex gap-2 mt-3">
              ${r.status === 'open' ? `<button onclick="event.stopPropagation();awardQuotation('${r.id}','${q.id}')" class="px-4 py-1.5 bg-green-600 text-white rounded text-sm hover:bg-green-700">Award Order</button><button onclick="event.stopPropagation();shortlistQuotation('${q.id}')" class="px-4 py-1.5 border border-primary-600 text-primary-600 rounded text-sm hover:bg-primary-50">Shortlist</button>` : ''}
              <button onclick="event.stopPropagation();startChat('${q.seller_id}','${r.id}')" class="px-4 py-1.5 border rounded text-sm hover:bg-gray-50">Chat</button>
            </div>
          </div>`;
        }).join('')}</div>
      </div>` : ''}`;
    lucide.createIcons();
  } catch (err) { toast(err.message, 'error'); }
}

// ========== QUOTATION FORM (Enhanced) ==========
async function loadQuotationForm() {
  const { requirement_id } = window.currentParams || {};
  if (!requirement_id) return;
  quotPhotos = []; quotDocs = [];
  try {
    const r = await api(`/api/requirements/${requirement_id}`);
    const images = r.images ? JSON.parse(r.images) : [];
    const isTender = r.requirement_type === 'tender';
    const hasItems = r.items && r.items.length > 0;
    const el = document.getElementById('quotation-form-container');

    el.innerHTML = `
      <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
        <h3 class="font-semibold text-blue-900">${r.title}</h3>
        <p class="text-sm text-blue-700 mt-1">${r.description || ''}</p>
        <div class="text-sm mt-2 text-blue-800">Budget: ${formatCurrency(r.budget_min)} - ${formatCurrency(r.budget_max)} | Qty: ${r.quantity||'-'} ${r.unit||''} | Location: ${r.delivery_city||''}</div>
        ${images.length ? `<div class="flex gap-2 mt-2">${images.map(img => `<img src="${img}" class="w-14 h-14 object-cover rounded border">`).join('')}</div>` : ''}
      </div>

      ${isTender ? `
      <div class="mb-6">
        <div class="flex border-b">
          <button class="tab-btn active" onclick="switchQuotTab('pricing')">Pricing & Details</button>
          <button class="tab-btn" onclick="switchQuotTab('qa')">Q&A / Technical Response</button>
        </div>
      </div>` : ''}

      <form id="quotation-form" class="space-y-0">
        <input type="hidden" id="quot-req-id" value="${requirement_id}">
        <input type="hidden" id="quot-has-items" value="${hasItems ? '1' : '0'}">

        <div id="tab-pricing">
          ${hasItems ? `
          <div class="form-section">
            <h3><i data-lucide="list" class="w-4 h-4 text-primary-600"></i> Item-wise Pricing</h3>
            <p class="text-xs text-gray-500 mb-3">Quote your price for each item. Total will be calculated automatically.</p>
            <div class="space-y-3">
              ${r.items.map((item, i) => `
              <div class="quot-item-row bg-gray-50 rounded-lg p-4 border" data-req-item-id="${item.id}">
                <div class="flex justify-between items-start mb-3">
                  <div>
                    <span class="font-semibold text-sm text-gray-900">${i+1}. ${item.item_name}</span>
                    <span class="text-xs text-gray-500 ml-2">${item.quantity} ${item.unit||'units'}</span>
                    ${item.specifications || item.description ? `<div class="text-xs text-gray-500 mt-0.5">${item.specifications || item.description}</div>` : ''}
                  </div>
                  ${item.budget_min || item.budget_max ? `<span class="text-xs text-primary-600 font-medium">Budget: ${item.budget_min ? formatCurrency(item.budget_min) : ''}${item.budget_min && item.budget_max ? ' - ' : ''}${item.budget_max ? formatCurrency(item.budget_max) : ''}</span>` : ''}
                </div>
                <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label class="block text-xs font-medium text-gray-600 mb-1">Unit Price (₹) *</label>
                    <input type="number" class="qi-unit-price w-full px-3 py-2 border rounded-lg text-sm" placeholder="Per unit" min="0" step="0.01" required oninput="recalcQuotItemTotals()">
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-gray-600 mb-1">Qty</label>
                    <input type="number" class="qi-qty w-full px-3 py-2 border rounded-lg text-sm bg-gray-100" value="${item.quantity}" readonly>
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-gray-600 mb-1">GST %</label>
                    <input type="number" class="qi-tax-rate w-full px-3 py-2 border rounded-lg text-sm" placeholder="e.g., 18" value="18" min="0" max="100" oninput="recalcQuotItemTotals()">
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-gray-600 mb-1">Line Total</label>
                    <div class="qi-line-total px-3 py-2 bg-white border rounded-lg text-sm font-semibold text-primary-700">₹0</div>
                  </div>
                </div>
                <div class="mt-2">
                  <label class="block text-xs font-medium text-gray-600 mb-1">Specifications / Notes for this item</label>
                  <input type="text" class="qi-specs w-full px-3 py-2 border rounded-lg text-sm" placeholder="Brand, model, warranty for this item...">
                </div>
              </div>`).join('')}
            </div>
            <div class="mt-4 bg-primary-50 border border-primary-200 rounded-lg p-4">
              <div class="flex justify-between text-sm mb-1"><span class="text-gray-600">Subtotal (before tax)</span><span id="quot-items-subtotal" class="font-medium">₹0</span></div>
              <div class="flex justify-between text-sm mb-1"><span class="text-gray-600">Total GST</span><span id="quot-items-tax" class="font-medium">₹0</span></div>
              <div class="flex justify-between text-base font-bold border-t border-primary-200 pt-2 mt-2"><span class="text-primary-700">Grand Total</span><span id="quot-items-grand" class="text-primary-700">₹0</span></div>
            </div>
          </div>` : `
          <div class="form-section">
            <h3><i data-lucide="indian-rupee" class="w-4 h-4 text-primary-600"></i> Your Pricing</h3>
            <div class="grid grid-cols-2 gap-4">
              <div><label class="block text-sm font-medium text-gray-700 mb-1">Total Amount (₹) *</label><input type="number" id="quot-amount" required class="w-full px-4 py-2.5 border rounded-lg" placeholder="Your total price"></div>
              <div><label class="block text-sm font-medium text-gray-700 mb-1">Tax / GST (₹)</label><input type="number" id="quot-tax" class="w-full px-4 py-2.5 border rounded-lg" value="0" placeholder="GST amount"></div>
            </div>
          </div>`}

          <div class="form-section">
            <h3><i data-lucide="clock" class="w-4 h-4 text-primary-600"></i> Terms</h3>
            <div class="grid grid-cols-2 gap-4 mb-4">
              <div><label class="block text-sm font-medium text-gray-700 mb-1">Delivery Timeline</label><input type="text" id="quot-timeline" class="w-full px-4 py-2.5 border rounded-lg" placeholder="e.g., 15 days"></div>
              <div><label class="block text-sm font-medium text-gray-700 mb-1">Warranty Period</label><input type="text" id="quot-warranty" class="w-full px-4 py-2.5 border rounded-lg" placeholder="e.g., 3 years"></div>
            </div>
            <div><label class="block text-sm font-medium text-gray-700 mb-1">Payment Terms</label><input type="text" id="quot-payment" class="w-full px-4 py-2.5 border rounded-lg" placeholder="e.g., 50% advance, 50% on delivery"></div>
          </div>

          <div class="form-section">
            <h3><i data-lucide="image" class="w-4 h-4 text-primary-600"></i> Your Product Photos</h3>
            <p class="text-xs text-gray-500 mb-3">Upload photos of the products/services you're offering</p>
            <div class="upload-zone" onclick="document.getElementById('quot-photo-input').click()">
              <i data-lucide="camera" class="w-8 h-8 text-gray-400 mx-auto mb-2"></i>
              <p class="text-sm text-gray-600">Click to upload product photos</p>
            </div>
            <input type="file" id="quot-photo-input" multiple accept="image/*" class="hidden" onchange="handleQuotPhotoSelect(this.files)">
            <div id="quot-photo-previews" class="flex flex-wrap gap-3 mt-3"></div>
          </div>

          <div class="form-section">
            <h3><i data-lucide="file-text" class="w-4 h-4 text-primary-600"></i> Supporting Documents</h3>
            <p class="text-xs text-gray-500 mb-3">Upload catalogs, specifications, certifications, or detailed proposal PDF</p>
            <div class="upload-zone" onclick="document.getElementById('quot-doc-input').click()">
              <i data-lucide="upload" class="w-8 h-8 text-gray-400 mx-auto mb-2"></i>
              <p class="text-sm text-gray-600">Upload PDF, documents, or images</p>
            </div>
            <input type="file" id="quot-doc-input" multiple accept=".pdf,.doc,.docx,image/*" class="hidden" onchange="handleQuotDocSelect(this.files)">
            <div id="quot-doc-previews" class="flex flex-wrap gap-2 mt-3"></div>
          </div>

          <div class="form-section">
            <h3><i data-lucide="message-square" class="w-4 h-4 text-primary-600"></i> Additional Notes</h3>
            <textarea id="quot-notes" rows="4" class="w-full px-4 py-2.5 border rounded-lg" placeholder="Describe your offering - brand details, why you're the best fit, any special terms or value additions..."></textarea>
          </div>
        </div>

        ${isTender ? `
        <div id="tab-qa" class="hidden">
          <div class="form-section">
            <h3><i data-lucide="help-circle" class="w-4 h-4 text-primary-600"></i> Technical Q&A Response</h3>
            <p class="text-xs text-gray-500 mb-4">Provide detailed answers to typical tender evaluation questions</p>
            <div id="qa-fields" class="space-y-3">
              <div class="qa-row"><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-question" value="Company Experience" readonly><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-answer" placeholder="Your answer..."></div>
              <div class="qa-row"><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-question" value="Team Size & Capabilities" readonly><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-answer" placeholder="Your answer..."></div>
              <div class="qa-row"><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-question" value="Previous Similar Projects" readonly><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-answer" placeholder="Your answer..."></div>
              <div class="qa-row"><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-question" value="Quality Certifications" readonly><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-answer" placeholder="Your answer..."></div>
              <div class="qa-row"><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-question" value="Compliance & Safety Standards" readonly><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-answer" placeholder="Your answer..."></div>
              <div class="qa-row"><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-question" value="After-Sales Support & AMC" readonly><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-answer" placeholder="Your answer..."></div>
            </div>
            <button type="button" onclick="addQARow()" class="mt-3 text-sm text-primary-600 hover:underline">+ Add Custom Question & Answer</button>
          </div>
        </div>` : ''}

        <button type="submit" class="w-full py-3.5 bg-primary-600 text-white rounded-xl hover:bg-primary-700 font-semibold text-lg shadow-lg shadow-primary-200">Submit Quotation</button>
      </form>`;

    lucide.createIcons();

    document.getElementById('quotation-form').onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = 'Uploading & Submitting...';
      try {
        let imageUrls = [], docUrls = [];
        if (quotPhotos.length) imageUrls = await uploadFiles(quotPhotos);
        if (quotDocs.length) docUrls = await uploadFiles(quotDocs);

        // Collect Q&A
        let qaData = null;
        const qaRows = document.querySelectorAll('.qa-row');
        if (qaRows.length) {
          qaData = [];
          qaRows.forEach(row => {
            const q = row.querySelector('.qa-question').value;
            const a = row.querySelector('.qa-answer').value;
            if (q && a) qaData.push({ question: q, answer: a });
          });
        }

        let notes = document.getElementById('quot-notes').value || '';
        if (qaData && qaData.length) {
          notes += '\n\n--- Technical Q&A ---\n' + qaData.map(qa => `Q: ${qa.question}\nA: ${qa.answer}`).join('\n\n');
        }

        const hasItemPricing = document.getElementById('quot-has-items').value === '1';
        let totalAmount, taxAmount, quotItems = null;
        if (hasItemPricing) {
          quotItems = collectQuotItems();
          if (quotItems.some(it => !it.unit_price)) { toast('Please enter unit price for all items', 'error'); btn.disabled = false; btn.textContent = 'Submit Quotation'; return; }
          totalAmount = quotItems.reduce((s, it) => s + (it.unit_price * it.quantity), 0);
          taxAmount = quotItems.reduce((s, it) => s + (it.unit_price * it.quantity * it.tax_rate / 100), 0);
        } else {
          totalAmount = parseFloat(document.getElementById('quot-amount').value);
          taxAmount = parseFloat(document.getElementById('quot-tax').value) || 0;
        }

        const quotPayload = {
          requirement_id: document.getElementById('quot-req-id').value,
          total_amount: totalAmount,
          tax_amount: taxAmount,
          delivery_timeline: document.getElementById('quot-timeline').value,
          warranty_period: document.getElementById('quot-warranty').value,
          payment_terms: document.getElementById('quot-payment').value,
          notes: notes,
          images: imageUrls.length ? JSON.stringify(imageUrls) : null,
          technical_document: docUrls.length ? JSON.stringify(docUrls) : null,
        };
        if (quotItems) quotPayload.items = quotItems;

        await api('/api/quotations', {
          method: 'POST',
          body: JSON.stringify(quotPayload)
        });
        toast('Quotation submitted successfully!');
        navigate('my-quotations');
      } catch (err) { toast(err.message, 'error'); btn.disabled = false; btn.textContent = 'Submit Quotation'; }
    };
  } catch (err) { toast(err.message, 'error'); }
}

function recalcQuotItemTotals() {
  let subtotal = 0, totalTax = 0;
  document.querySelectorAll('.quot-item-row').forEach(row => {
    const unitPrice = parseFloat(row.querySelector('.qi-unit-price').value) || 0;
    const qty = parseInt(row.querySelector('.qi-qty').value) || 0;
    const taxRate = parseFloat(row.querySelector('.qi-tax-rate').value) || 0;
    const lineBase = unitPrice * qty;
    const lineTax = lineBase * taxRate / 100;
    const lineTotal = lineBase + lineTax;
    subtotal += lineBase;
    totalTax += lineTax;
    row.querySelector('.qi-line-total').textContent = formatCurrency(lineTotal);
  });
  const stEl = document.getElementById('quot-items-subtotal');
  const txEl = document.getElementById('quot-items-tax');
  const grEl = document.getElementById('quot-items-grand');
  if (stEl) stEl.textContent = formatCurrency(subtotal);
  if (txEl) txEl.textContent = formatCurrency(totalTax);
  if (grEl) grEl.textContent = formatCurrency(subtotal + totalTax);
}

function collectQuotItems() {
  const items = [];
  document.querySelectorAll('.quot-item-row').forEach(row => {
    const unitPrice = parseFloat(row.querySelector('.qi-unit-price').value) || 0;
    const qty = parseInt(row.querySelector('.qi-qty').value) || 0;
    const taxRate = parseFloat(row.querySelector('.qi-tax-rate').value) || 0;
    const lineBase = unitPrice * qty;
    const lineTax = lineBase * taxRate / 100;
    items.push({
      requirement_item_id: row.dataset.reqItemId || null,
      item_name: row.querySelector('.font-semibold').textContent.replace(/^\d+\.\s*/, ''),
      quantity: qty,
      unit_price: unitPrice,
      tax_rate: taxRate,
      total_price: lineBase + lineTax,
      specifications: row.querySelector('.qi-specs').value.trim() || null,
    });
  });
  return items;
}

function switchQuotTab(tab) {
  document.getElementById('tab-pricing').classList.toggle('hidden', tab !== 'pricing');
  const qaTab = document.getElementById('tab-qa');
  if (qaTab) qaTab.classList.toggle('hidden', tab !== 'qa');
  document.querySelectorAll('.tab-btn').forEach((btn, i) => {
    btn.classList.toggle('active', (tab === 'pricing' && i === 0) || (tab === 'qa' && i === 1));
  });
}

function addQARow() {
  const container = document.getElementById('qa-fields');
  const row = document.createElement('div');
  row.className = 'qa-row';
  row.innerHTML = `<input type="text" class="px-3 py-2 border rounded-lg text-sm qa-question" placeholder="Your question..."><input type="text" class="px-3 py-2 border rounded-lg text-sm qa-answer" placeholder="Your answer...">`;
  container.appendChild(row);
}

// ========== QUOTATION DETAIL & EDIT ==========
async function loadQuotationDetail() {
  const { id } = window.currentParams || {};
  if (!id) return;
  try {
    const q = await api(`/api/quotations/${id}`);
    const images = q.images ? JSON.parse(q.images) : [];
    const docs = q.technical_document ? JSON.parse(q.technical_document) : [];
    const canEdit = currentUser && currentUser.id === q.seller_id && !['withdrawn','accepted','rejected'].includes(q.status);
    document.getElementById('quotation-detail-content').innerHTML = `
      <div class="bg-white rounded-xl shadow-sm p-6">
        <div class="flex justify-between items-start mb-4">
          <div>
            <div class="text-sm text-gray-500 cursor-pointer hover:text-primary-600" onclick="navigate('requirement-detail',{id:'${q.requirement_id}'})">Requirement: ${q.requirement_title}</div>
            <h1 class="text-2xl font-bold mt-1">Quotation Details</h1>
            <div class="text-sm text-gray-500 mt-1">Submitted ${formatDate(q.created_at)}${q.updated_at !== q.created_at ? ` | Updated ${formatDate(q.updated_at)}` : ''}</div>
          </div>
          <span class="badge ${getStatusColor(q.status)} text-base px-3 py-1">${q.status}</span>
        </div>

        <div class="grid md:grid-cols-2 gap-6 mb-6">
          <div class="bg-gray-50 rounded-lg p-4 space-y-3">
            <h3 class="font-semibold text-gray-900">Pricing</h3>
            <div class="flex justify-between"><span class="text-gray-600">Total Amount</span><span class="font-bold text-lg">${formatCurrency(q.total_amount)}</span></div>
            ${q.tax_amount ? `<div class="flex justify-between"><span class="text-gray-600">Tax / GST</span><span>${formatCurrency(q.tax_amount)}</span></div>` : ''}
            <div class="flex justify-between border-t pt-2"><span class="text-gray-600 font-medium">Grand Total</span><span class="font-bold text-primary-600 text-lg">${formatCurrency(q.total_amount + (q.tax_amount || 0))}</span></div>
          </div>
          <div class="bg-gray-50 rounded-lg p-4 space-y-3">
            <h3 class="font-semibold text-gray-900">Terms</h3>
            <div><span class="text-gray-600">Delivery Timeline:</span> <span class="font-medium">${q.delivery_timeline || '-'}</span></div>
            <div><span class="text-gray-600">Warranty:</span> <span class="font-medium">${q.warranty_period || '-'}</span></div>
            <div><span class="text-gray-600">Payment Terms:</span> <span class="font-medium">${q.payment_terms || '-'}</span></div>
            ${q.validity_period ? `<div><span class="text-gray-600">Valid For:</span> <span class="font-medium">${q.validity_period}</span></div>` : ''}
          </div>
        </div>

        ${q.notes ? `<div class="mb-6"><h3 class="font-semibold mb-2">Notes</h3><p class="text-gray-700 whitespace-pre-line bg-gray-50 rounded-lg p-4 text-sm">${q.notes}</p></div>` : ''}

        ${images.length ? `<div class="mb-6"><h3 class="font-semibold mb-2">Product Photos</h3><div class="flex flex-wrap gap-3">${images.map(img => `<a href="${img}" target="_blank"><img src="${img}" class="w-24 h-24 object-cover rounded-lg border hover:opacity-80"></a>`).join('')}</div></div>` : ''}

        ${docs.length ? `<div class="mb-6"><h3 class="font-semibold mb-2">Supporting Documents</h3><div class="flex flex-wrap gap-2">${docs.map((doc, i) => `<a href="${doc}" target="_blank" class="px-3 py-2 bg-gray-100 rounded-lg text-sm text-primary-600 hover:bg-gray-200 flex items-center gap-1"><i data-lucide="file-text" class="w-4 h-4"></i> Document ${i+1}</a>`).join('')}</div></div>` : ''}

        ${q.items && q.items.length ? `<div class="mb-6"><h3 class="font-semibold mb-2">Line Items</h3><div class="overflow-x-auto"><table class="w-full text-sm"><thead class="bg-gray-50"><tr><th class="text-left p-2">Item</th><th class="text-right p-2">Qty</th><th class="text-right p-2">Unit Price</th><th class="text-right p-2">Tax %</th><th class="text-right p-2">Total</th></tr></thead><tbody>${q.items.map(it => `<tr class="border-t"><td class="p-2">${it.item_name}${it.specifications?`<div class="text-xs text-gray-500">${it.specifications}</div>`:''}</td><td class="p-2 text-right">${it.quantity}</td><td class="p-2 text-right">${formatCurrency(it.unit_price)}</td><td class="p-2 text-right">${it.tax_rate}%</td><td class="p-2 text-right font-medium">${formatCurrency(it.total_price)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}

        <div class="flex gap-3 mt-4 pt-4 border-t">
          <button onclick="navigate('my-quotations')" class="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm">Back to My Quotations</button>
          ${canEdit ? `<button onclick="navigate('edit-quotation',{id:'${q.id}'})" class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">Edit Quotation</button><button onclick="withdrawQuotation('${q.id}')" class="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm">Cancel Quotation</button>` : ''}
        </div>
      </div>`;
    lucide.createIcons();
  } catch (err) { toast(err.message, 'error'); }
}

async function loadEditQuotationForm() {
  const { id } = window.currentParams || {};
  if (!id) return;
  quotPhotos = []; quotDocs = [];
  try {
    const q = await api(`/api/quotations/${id}`);
    if (currentUser.id !== q.seller_id) { toast('Not authorized', 'error'); navigate('my-quotations'); return; }
    if (['withdrawn','accepted','rejected'].includes(q.status)) { toast('Cannot edit this quotation', 'error'); navigate('my-quotations'); return; }
    const r = await api(`/api/requirements/${q.requirement_id}`);
    const reqImages = r.images ? JSON.parse(r.images) : [];
    const existingImages = q.images ? JSON.parse(q.images) : [];
    const existingDocs = q.technical_document ? JSON.parse(q.technical_document) : [];

    const el = document.getElementById('edit-quotation-container');
    el.innerHTML = `
      <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
        <h3 class="font-semibold text-blue-900">${r.title}</h3>
        <p class="text-sm text-blue-700 mt-1">${r.description || ''}</p>
        <div class="text-sm mt-2 text-blue-800">Budget: ${formatCurrency(r.budget_min)} - ${formatCurrency(r.budget_max)} | Qty: ${r.quantity||'-'} ${r.unit||''} | Location: ${r.delivery_city||''}</div>
        ${reqImages.length ? `<div class="flex gap-2 mt-2">${reqImages.map(img => `<img src="${img}" class="w-14 h-14 object-cover rounded border">`).join('')}</div>` : ''}
      </div>

      <form id="edit-quotation-form" class="space-y-0">
        <input type="hidden" id="edit-quot-id" value="${q.id}">

        <div class="form-section">
          <h3><i data-lucide="indian-rupee" class="w-4 h-4 text-primary-600"></i> Your Pricing</h3>
          <div class="grid grid-cols-2 gap-4">
            <div><label class="block text-sm font-medium text-gray-700 mb-1">Total Amount (Rs) *</label><input type="number" id="edit-quot-amount" required class="w-full px-4 py-2.5 border rounded-lg" value="${q.total_amount}"></div>
            <div><label class="block text-sm font-medium text-gray-700 mb-1">Tax / GST (Rs)</label><input type="number" id="edit-quot-tax" class="w-full px-4 py-2.5 border rounded-lg" value="${q.tax_amount||0}"></div>
          </div>
        </div>

        <div class="form-section">
          <h3><i data-lucide="clock" class="w-4 h-4 text-primary-600"></i> Terms</h3>
          <div class="grid grid-cols-2 gap-4 mb-4">
            <div><label class="block text-sm font-medium text-gray-700 mb-1">Delivery Timeline</label><input type="text" id="edit-quot-timeline" class="w-full px-4 py-2.5 border rounded-lg" value="${q.delivery_timeline||''}"></div>
            <div><label class="block text-sm font-medium text-gray-700 mb-1">Warranty Period</label><input type="text" id="edit-quot-warranty" class="w-full px-4 py-2.5 border rounded-lg" value="${q.warranty_period||''}"></div>
          </div>
          <div><label class="block text-sm font-medium text-gray-700 mb-1">Payment Terms</label><input type="text" id="edit-quot-payment" class="w-full px-4 py-2.5 border rounded-lg" value="${q.payment_terms||''}"></div>
        </div>

        <div class="form-section">
          <h3><i data-lucide="image" class="w-4 h-4 text-primary-600"></i> Product Photos</h3>
          ${existingImages.length ? `<div class="mb-3"><p class="text-xs text-gray-500 mb-2">Current photos (upload new to replace):</p><div class="flex flex-wrap gap-2">${existingImages.map(img => `<img src="${img}" class="w-16 h-16 object-cover rounded border">`).join('')}</div></div>` : ''}
          <div class="upload-zone" onclick="document.getElementById('edit-quot-photo-input').click()">
            <i data-lucide="camera" class="w-8 h-8 text-gray-400 mx-auto mb-2"></i>
            <p class="text-sm text-gray-600">Click to upload new product photos</p>
          </div>
          <input type="file" id="edit-quot-photo-input" multiple accept="image/*" class="hidden" onchange="handleQuotPhotoSelect(this.files)">
          <div id="quot-photo-previews" class="flex flex-wrap gap-3 mt-3"></div>
        </div>

        <div class="form-section">
          <h3><i data-lucide="file-text" class="w-4 h-4 text-primary-600"></i> Supporting Documents</h3>
          ${existingDocs.length ? `<div class="mb-3"><p class="text-xs text-gray-500 mb-2">Current documents (upload new to replace):</p><div class="flex flex-wrap gap-2">${existingDocs.map((d,i) => `<a href="${d}" target="_blank" class="px-2 py-1 bg-gray-100 rounded text-xs text-primary-600">Doc ${i+1}</a>`).join('')}</div></div>` : ''}
          <div class="upload-zone" onclick="document.getElementById('edit-quot-doc-input').click()">
            <i data-lucide="upload" class="w-8 h-8 text-gray-400 mx-auto mb-2"></i>
            <p class="text-sm text-gray-600">Upload PDF, documents, or images</p>
          </div>
          <input type="file" id="edit-quot-doc-input" multiple accept=".pdf,.doc,.docx,image/*" class="hidden" onchange="handleQuotDocSelect(this.files)">
          <div id="quot-doc-previews" class="flex flex-wrap gap-2 mt-3"></div>
        </div>

        <div class="form-section">
          <h3><i data-lucide="message-square" class="w-4 h-4 text-primary-600"></i> Additional Notes</h3>
          <textarea id="edit-quot-notes" rows="4" class="w-full px-4 py-2.5 border rounded-lg">${q.notes||''}</textarea>
        </div>

        <div class="flex gap-3">
          <button type="submit" class="flex-1 py-3.5 bg-primary-600 text-white rounded-xl hover:bg-primary-700 font-semibold text-lg shadow-lg shadow-primary-200">Update Quotation</button>
          <button type="button" onclick="navigate('my-quotations')" class="px-6 py-3.5 bg-gray-200 text-gray-700 rounded-xl hover:bg-gray-300 font-medium">Cancel</button>
        </div>
      </form>`;

    lucide.createIcons();

    document.getElementById('edit-quotation-form').onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = 'Updating...';
      try {
        let imageUrls = existingImages, docUrls = existingDocs;
        if (quotPhotos.length) imageUrls = await uploadFiles(quotPhotos);
        if (quotDocs.length) docUrls = await uploadFiles(quotDocs);

        await api(`/api/quotations/${id}`, {
          method: 'PUT',
          body: JSON.stringify({
            total_amount: parseFloat(document.getElementById('edit-quot-amount').value),
            tax_amount: parseFloat(document.getElementById('edit-quot-tax').value) || 0,
            delivery_timeline: document.getElementById('edit-quot-timeline').value,
            warranty_period: document.getElementById('edit-quot-warranty').value,
            payment_terms: document.getElementById('edit-quot-payment').value,
            notes: document.getElementById('edit-quot-notes').value,
            images: imageUrls.length ? JSON.stringify(imageUrls) : null,
            technical_document: docUrls.length ? JSON.stringify(docUrls) : null,
          })
        });
        toast('Quotation updated successfully!');
        navigate('my-quotations');
      } catch (err) { toast(err.message, 'error'); btn.disabled = false; btn.textContent = 'Update Quotation'; }
    };
  } catch (err) { toast(err.message, 'error'); }
}

async function withdrawQuotation(quotId) {
  if (!confirm('Are you sure you want to cancel/withdraw this quotation? This cannot be undone.')) return;
  try {
    await api(`/api/quotations/${quotId}/withdraw`, { method: 'POST' });
    toast('Quotation withdrawn successfully');
    if (currentPage === 'quotation-detail') navigate('my-quotations');
    else render();
  } catch (err) { toast(err.message, 'error'); }
}

// ========== OTHER LOADERS ==========
async function loadMyRequirements() { try { const reqs = await api('/api/requirements/my'); document.getElementById('my-requirements-list').innerHTML = reqs.length ? reqs.map(r => renderReqCard(r)).join('') : '<div class="text-center py-12 text-gray-400">No requirements posted yet</div>'; lucide.createIcons(); } catch (err) { toast(err.message,'error'); } }

async function loadMyQuotations() { try { const quotes = await api('/api/quotations/my'); document.getElementById('my-quotations-list').innerHTML = quotes.length ? quotes.map(q => { const canEdit = !['withdrawn','accepted','rejected'].includes(q.status); return `<div class="bg-white rounded-xl shadow-sm p-5 border"><div class="flex justify-between items-start"><div><h3 class="font-semibold cursor-pointer hover:text-primary-600" onclick="navigate('requirement-detail',{id:'${q.requirement_id}'})">${q.requirement_title}</h3><div class="text-sm text-gray-500">${q.buyer_company||q.buyer_name} | ${formatDate(q.created_at)}</div>${q.delivery_timeline?`<div class="text-xs text-gray-400 mt-1">Delivery: ${q.delivery_timeline}</div>`:''}</div><div class="text-right"><div class="text-xl font-bold">${formatCurrency(q.total_amount)}</div>${q.tax_amount?`<div class="text-xs text-gray-500">+ ${formatCurrency(q.tax_amount)} tax</div>`:''}<span class="badge ${getStatusColor(q.status)}">${q.status}</span></div></div><div class="flex gap-2 mt-3 pt-3 border-t"><button onclick="navigate('quotation-detail',{id:'${q.id}'})" class="px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 flex items-center gap-1"><i data-lucide="eye" class="w-3.5 h-3.5"></i> View</button>${canEdit?`<button onclick="navigate('edit-quotation',{id:'${q.id}'})" class="px-3 py-1.5 text-sm bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 flex items-center gap-1"><i data-lucide="pencil" class="w-3.5 h-3.5"></i> Edit</button><button onclick="withdrawQuotation('${q.id}')" class="px-3 py-1.5 text-sm bg-red-50 text-red-700 rounded-lg hover:bg-red-100 flex items-center gap-1"><i data-lucide="x-circle" class="w-3.5 h-3.5"></i> Cancel</button>`:''}</div></div>`; }).join('') : '<div class="text-center py-12 text-gray-400">No quotations submitted yet. Browse requirements to bid!</div>'; lucide.createIcons(); } catch (err) { toast(err.message,'error'); } }

async function loadOrders() { try { let orders = currentUser.role === 'admin' ? await api('/api/admin/orders') : await api('/api/orders/my'); document.getElementById('orders-list').innerHTML = orders.length ? orders.map(o => `<div class="bg-white rounded-xl shadow-sm p-5 border cursor-pointer hover:shadow-md" onclick="navigate('order-detail',{id:'${o.id}'})"><div class="flex justify-between items-start"><div><div class="text-sm text-gray-500 font-mono">${o.order_number}</div><h3 class="font-semibold">${o.requirement_title}</h3><div class="text-sm text-gray-500">${o.seller_name||o.buyer_name||''} | ${formatDate(o.created_at)}</div></div><div class="text-right"><div class="text-lg font-bold">${formatCurrency(o.total_amount)}</div><span class="badge ${getStatusColor(o.status)}">${o.status}</span></div></div></div>`).join('') : '<div class="text-center py-12 text-gray-400">No orders yet</div>'; } catch (err) { toast(err.message,'error'); } }

async function loadOrderDetail() { const {id}=window.currentParams||{}; if(!id)return; try { const o=await api(`/api/orders/${id}`); const isBuyer=currentUser.id===o.buyer_id; document.getElementById('order-detail-content').innerHTML=`<div class="bg-white rounded-xl shadow-sm p-6"><div class="flex justify-between items-start mb-4"><div><div class="text-sm text-gray-500 font-mono">${o.order_number}</div><h1 class="text-2xl font-bold">${o.requirement_title}</h1></div><span class="badge ${getStatusColor(o.status)} text-base px-3 py-1">${o.status}</span></div><div class="grid md:grid-cols-2 gap-6 text-sm"><div class="space-y-2"><h4 class="font-semibold">Order Details</h4><div>Amount: <strong>${formatCurrency(o.total_amount)}</strong></div><div>Payment: <span class="badge ${getStatusColor(o.payment_status)}">${o.payment_status}</span></div><div>Expected: ${o.expected_delivery||'-'}</div></div><div class="space-y-2"><h4 class="font-semibold">${isBuyer?'Seller':'Buyer'}</h4><div>${isBuyer?o.seller_name:o.buyer_name}</div><div>${isBuyer?o.seller_company:o.buyer_company}</div><div>Phone: ${isBuyer?o.seller_phone:o.buyer_phone}</div></div></div><div class="flex gap-2 mt-6">${isBuyer&&o.payment_status==='pending'?`<button onclick="makePayment('${o.id}',${o.total_amount})" class="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm">Make Payment</button>`:''} ${!isBuyer&&o.status==='confirmed'?`<button onclick="updateOrderStatus('${o.id}','in_progress')" class="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">Start Work</button>`:''} ${!isBuyer&&o.status==='in_progress'?`<button onclick="updateOrderStatus('${o.id}','delivered')" class="px-4 py-2 bg-green-600 text-white rounded-lg text-sm">Mark Delivered</button>`:''} ${isBuyer&&o.status==='delivered'?`<button onclick="updateOrderStatus('${o.id}','completed')" class="px-4 py-2 bg-green-600 text-white rounded-lg text-sm">Mark Completed</button>`:''} ${isBuyer&&o.status==='placed'?`<button onclick="updateOrderStatus('${o.id}','confirmed')" class="px-4 py-2 bg-green-600 text-white rounded-lg text-sm">Confirm Order</button>`:''}</div></div>`; } catch(err){toast(err.message,'error');} }

async function loadTenders() { try { const tenders=await api('/api/tenders'); document.getElementById('tenders-list').innerHTML=tenders.length?tenders.map(t=>`<div class="bg-white rounded-xl shadow-sm p-5 border cursor-pointer hover:shadow-md" onclick="navigate('tender-detail',{id:'${t.id}'})"><div class="flex justify-between items-start"><div><div class="text-sm text-gray-500 font-mono">${t.tender_number}</div><h3 class="font-semibold text-lg">${t.title}</h3><div class="text-sm text-gray-500 mt-1">${t.buyer_company||t.buyer_name} | ${t.delivery_city||''}</div></div><div class="text-right"><span class="badge ${getStatusColor(t.status)}">${t.status}</span><div class="text-sm mt-1">${t.bid_type} bid</div></div></div><div class="flex gap-4 mt-3 text-sm text-gray-600">${t.budget_max?`<span>Budget: ${formatCurrency(t.budget_max)}</span>`:''} ${t.emd_amount?`<span>EMD: ${formatCurrency(t.emd_amount)}</span>`:''} ${t.closing_date?`<span>Closes: ${formatDate(t.closing_date)}</span>`:''}</div></div>`).join(''):'<div class="text-center py-12 text-gray-400">No active tenders</div>'; } catch(err){toast(err.message,'error');} }

async function loadTenderDetail() { const {id}=window.currentParams||{}; if(!id)return; try { const t=await api(`/api/tenders/${id}`); document.getElementById('tender-detail-content').innerHTML=`<div class="bg-white rounded-xl shadow-sm p-6"><div class="mb-4"><div class="text-sm text-gray-500 font-mono">${t.tender_number}</div><h1 class="text-2xl font-bold">${t.title}</h1><div class="text-sm text-gray-500">${t.buyer_company||t.buyer_name}</div></div>${t.description?`<p class="text-gray-700 mb-4">${t.description}</p>`:''}<div class="grid md:grid-cols-3 gap-4 text-sm mb-4"><div class="bg-gray-50 p-3 rounded">Type: ${t.tender_type} | ${t.bid_type}</div><div class="bg-gray-50 p-3 rounded">EMD: ${formatCurrency(t.emd_amount)}</div><div class="bg-gray-50 p-3 rounded">Closes: ${formatDate(t.closing_date)}</div></div>${t.evaluation_criteria?`<div class="mb-4"><h4 class="font-medium">Evaluation Criteria</h4><p class="text-sm text-gray-600">${t.evaluation_criteria}</p></div>`:''} ${t.specifications?`<div class="mb-4"><h4 class="font-medium">Specifications</h4><p class="text-sm text-gray-600 whitespace-pre-line">${t.specifications}</p></div>`:''} ${currentUser&&currentUser.role==='seller'&&t.status==='published'?`<button onclick="navigate('submit-quotation',{requirement_id:'${t.requirement_id}'})" class="mt-4 px-6 py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium">Submit Tender Bid</button>`:''}</div>`; lucide.createIcons(); } catch(err){toast(err.message,'error');} }

async function loadVendors() { try { const search=document.getElementById('vendor-search')?.value||''; const city=document.getElementById('vendor-city')?.value||''; const params=new URLSearchParams(); if(search)params.set('search',search); if(city)params.set('city',city); const vendors=await api(`/api/search/vendors?${params}`); document.getElementById('vendors-list').innerHTML=vendors.length?vendors.map(v=>`<div class="bg-white rounded-xl shadow-sm p-5 border"><div class="flex items-start gap-3"><div class="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center flex-shrink-0"><span class="text-primary-700 font-bold">${(v.company_name||v.full_name).charAt(0)}</span></div><div class="flex-1"><div class="flex items-center gap-2"><h3 class="font-semibold">${v.company_name||v.full_name}</h3>${v.is_verified?'<span class="badge bg-green-100 text-green-800 text-xs">Verified</span>':''}</div><div class="text-sm text-gray-500">${v.city||''}${v.state?', '+v.state:''}</div>${v.keywords?`<div class="text-xs text-gray-400 mt-1">${v.keywords}</div>`:''}<div class="flex items-center gap-4 mt-2 text-sm"><span class="text-amber-600 font-medium">${v.rating?v.rating+'/5':'New'}</span><span class="text-gray-500">${v.total_orders||0} orders</span></div>${currentUser?`<button onclick="startChat('${v.id}')" class="mt-2 px-3 py-1 text-sm border border-primary-600 text-primary-600 rounded hover:bg-primary-50">Contact</button>`:''}</div></div></div>`).join(''):'<div class="text-center py-12 text-gray-400 col-span-3">No vendors found</div>'; } catch(err){toast(err.message,'error');} }

async function loadConversations() { try { const convs=await api('/api/chat/conversations'); document.getElementById('conversations-list').innerHTML=convs.length?convs.map(c=>`<div class="p-4 border-b hover:bg-gray-50 cursor-pointer" onclick="loadMessages('${c.id}','${(c.other_name||'').replace(/'/g,'')}')"><div class="font-medium text-sm">${c.other_name||'Unknown'}</div>${c.other_company?`<div class="text-xs text-gray-500">${c.other_company}</div>`:''} ${c.last_message?`<div class="text-xs text-gray-400 mt-1 truncate">${c.last_message}</div>`:''}</div>`).join(''):'<div class="p-4 text-center text-gray-400 text-sm">No conversations yet</div>'; } catch(err){console.error(err);} }

async function loadMessages(convId, name) { try { const messages=await api(`/api/chat/messages/${convId}`); document.getElementById('chat-area').innerHTML=`<div class="p-4 border-b font-medium">${name}</div><div class="flex-1 overflow-y-auto p-4 space-y-3" style="max-height:400px">${messages.map(m=>`<div class="${m.sender_id===currentUser.id?'text-right':'text-left'}"><div class="inline-block px-4 py-2 rounded-lg text-sm ${m.sender_id===currentUser.id?'bg-primary-600 text-white':'bg-gray-100'}">${m.content}</div></div>`).join('')||'<div class="text-center text-gray-400 text-sm">Start a conversation</div>'}</div><div class="p-4 border-t"><form onsubmit="sendMessage(event,'${convId}','${name}')" class="flex gap-2"><input type="text" id="msg-input" placeholder="Type a message..." class="flex-1 px-4 py-2 border rounded-lg text-sm" required><button type="submit" class="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm">Send</button></form></div>`; } catch(err){console.error(err);} }

async function sendMessage(e, convId, name) { e.preventDefault(); const input=document.getElementById('msg-input'); const content=input.value.trim(); if(!content)return; try { await api('/api/chat/messages',{method:'POST',body:JSON.stringify({conversation_id:convId,content})}); input.value=''; loadMessages(convId,name); } catch(err){toast(err.message,'error');} }

async function loadNotifications() { try { const data=await api('/api/notifications'); document.getElementById('notifications-list').innerHTML=data.notifications.length?data.notifications.map(n=>`<div class="bg-white rounded-lg p-4 border ${n.is_read?'opacity-60':'border-primary-200'}"><div class="flex justify-between"><div class="font-medium text-sm">${n.title}</div><div class="text-xs text-gray-400">${formatDate(n.created_at)}</div></div>${n.message?`<div class="text-sm text-gray-600 mt-1">${n.message}</div>`:''}</div>`).join(''):'<div class="text-center py-12 text-gray-400">No notifications</div>'; } catch(err){toast(err.message,'error');} }

async function loadAdminUsers() { try { const role=document.getElementById('admin-role-filter')?.value||''; const kyc=document.getElementById('admin-kyc-filter')?.value||''; const search=document.getElementById('admin-search')?.value||''; const params=new URLSearchParams(); if(role)params.set('role',role); if(kyc)params.set('kyc_status',kyc); if(search)params.set('search',search); const data=await api(`/api/admin/users?${params}`); document.getElementById('admin-users-list').innerHTML=`<table class="w-full text-sm"><thead class="bg-gray-50"><tr><th class="text-left p-3">User</th><th class="text-left p-3">Role</th><th class="text-left p-3">Company</th><th class="text-left p-3">KYC</th><th class="text-left p-3">Status</th><th class="p-3">Actions</th></tr></thead><tbody>${data.users.map(u=>`<tr class="border-t"><td class="p-3"><div class="font-medium">${u.full_name}</div><div class="text-xs text-gray-500">${u.email}</div></td><td class="p-3 capitalize">${u.role}</td><td class="p-3">${u.company_name||'-'}</td><td class="p-3"><span class="badge ${getStatusColor(u.kyc_status)}">${u.kyc_status}</span></td><td class="p-3">${u.is_active?'<span class="text-green-600">Active</span>':'<span class="text-red-600">Blocked</span>'}</td><td class="p-3 text-center">${u.kyc_status==='submitted'?`<button onclick="verifyKyc('${u.id}','verified')" class="text-green-600 text-xs hover:underline mr-2">Verify</button>`:''}<button onclick="toggleUserActive('${u.id}')" class="text-xs ${u.is_active?'text-red-600':'text-green-600'} hover:underline">${u.is_active?'Block':'Activate'}</button></td></tr>`).join('')}</tbody></table>`; } catch(err){toast(err.message,'error');} }

async function loadProfile() { try { const data=await api('/api/auth/me'); const u=data.user; const sp=data.sellerProfile; document.getElementById('profile-content').innerHTML=`<div class="bg-white rounded-xl shadow-sm p-6"><div class="flex items-center gap-4 mb-6"><div class="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center"><span class="text-2xl font-bold text-primary-700">${u.full_name.charAt(0)}</span></div><div><h2 class="text-xl font-bold">${u.full_name}</h2><p class="text-gray-500">${u.email}</p><span class="badge ${getStatusColor(u.kyc_status)}">KYC: ${u.kyc_status}</span></div></div><div class="grid md:grid-cols-2 gap-4 text-sm"><div>Phone: ${u.phone||'-'}</div><div>Company: ${u.company_name||'-'}</div><div>GST: ${u.gst_number||'-'}</div><div>City: ${u.city||'-'}, ${u.state||'-'}</div></div>${sp?`<div class="border-t pt-4 mt-4"><h3 class="font-semibold mb-3">Business Profile</h3><div class="grid md:grid-cols-2 gap-4 text-sm"><div>Rating: ${sp.rating}/5 (${sp.total_reviews} reviews)</div><div>Orders: ${sp.total_orders}</div><div>Keywords: ${sp.keywords||'-'}</div><div>Areas: ${sp.service_areas||'-'}</div></div></div>`:''}</div>`; } catch(err){toast(err.message,'error');} }

async function loadAuctions() { try { const auctions=await api('/api/auctions'); document.getElementById('auctions-list').innerHTML=auctions.length?auctions.map(a=>`<div class="bg-white rounded-xl shadow-sm p-5 border"><div class="flex justify-between items-start"><div><h3 class="font-semibold">${a.title}</h3><div class="text-sm text-gray-500">${a.buyer_company}</div></div><span class="badge ${getStatusColor(a.status)}">${a.status}</span></div><div class="grid grid-cols-3 gap-4 mt-3 text-sm"><div>Starting: ${formatCurrency(a.starting_price)}</div><div class="text-green-600 font-bold">Lowest: ${formatCurrency(a.current_lowest)}</div><div>Ends: ${formatDate(a.end_time)}</div></div></div>`).join(''):'<div class="text-center py-12 text-gray-400">No active auctions</div>'; } catch(err){toast(err.message,'error');} }

// ========== ACTIONS ==========
async function awardQuotation(reqId, quotId) { if(!confirm('Award this quotation? An order will be created.'))return; try { await api(`/api/requirements/${reqId}/award`,{method:'POST',body:JSON.stringify({quotation_id:quotId})}); toast('Order awarded!'); navigate('orders'); } catch(err){toast(err.message,'error');} }
async function shortlistQuotation(quotId) { try { await api(`/api/quotations/${quotId}/shortlist`,{method:'POST'}); toast('Shortlisted'); render(); } catch(err){toast(err.message,'error');} }
async function updateOrderStatus(orderId, status) { try { await api(`/api/orders/${orderId}/status`,{method:'PUT',body:JSON.stringify({status})}); toast(`Status: ${status}`); loadOrderDetail(); } catch(err){toast(err.message,'error');} }
async function makePayment(orderId, amount) { if(!confirm(`Pay ${formatCurrency(amount)}?`))return; try { await api(`/api/orders/${orderId}/pay`,{method:'POST',body:JSON.stringify({amount,payment_type:'full',payment_method:'wallet'})}); toast('Payment done! Held in escrow.'); loadOrderDetail(); } catch(err){toast(err.message,'error');} }
async function startChat(participantId, reqId) { try { await api('/api/chat/conversation',{method:'POST',body:JSON.stringify({participant_id:participantId,requirement_id:reqId||null})}); navigate('chat'); } catch(err){toast(err.message,'error');} }
async function markAllRead() { try { await api('/api/notifications/read-all',{method:'PUT'}); toast('All read'); loadNotifications(); } catch(e){} }
async function verifyKyc(userId, status) { try { await api(`/api/admin/users/${userId}/kyc`,{method:'PUT',body:JSON.stringify({kyc_status:status})}); toast('KYC verified'); loadAdminUsers(); } catch(e){toast(e.message,'error');} }
async function toggleUserActive(userId) { try { await api(`/api/admin/users/${userId}/toggle-active`,{method:'PUT'}); toast('Updated'); loadAdminUsers(); } catch(e){toast(e.message,'error');} }

// ========== INIT ==========
async function init() {
  await checkAuth();
  parseHash(); // Restore page from URL hash
  render();
}
init();
