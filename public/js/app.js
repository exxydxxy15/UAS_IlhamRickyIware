(() => {
    const root = document.getElementById('appContent');
    const modal = document.getElementById('modalBackdrop');
    const modalBody = document.getElementById('modalBody');
    const modalTitle = document.getElementById('modalTitle');
    const modalEyebrow = document.getElementById('modalEyebrow');
    const toastRegion = document.getElementById('toastRegion');
    const csrf = document.querySelector('meta[name="csrf-token"]')?.content;
    let activePage = 'dashboard';
    let productSearchTimer;
    let saleSearchTimer;
    let posProducts = [];
    let posCart = [];
    let posBudget = null;

    const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
    }[char]));
    const money = (value) => new Intl.NumberFormat('id-ID', {
        style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
    }).format(Number(value || 0));
    const dateTime = (value) => value
        ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
        : '—';
    const initial = (name) => esc((name || '?').trim().charAt(0).toUpperCase());
    const status = (value) => {
        const classes = {
            habis: 'inactive', menipis: 'pending', tersedia: '',
            selesai: '', dibatalkan: 'rejected',
        };
        const labels = {
            habis: 'Habis', menipis: 'Stok menipis', tersedia: 'Tersedia',
            selesai: 'Selesai', dibatalkan: 'Dibatalkan',
        };
        return `<span class="badge ${classes[value] || 'neutral'}">${esc(labels[value] || value)}</span>`;
    };
    const showToast = (message, isError = false) => {
        const toast = document.createElement('div');
        toast.className = `toast${isError ? ' error' : ''}`;
        toast.textContent = message;
        toastRegion.appendChild(toast);
        window.setTimeout(() => toast.remove(), 3800);
    };
    const api = async (path, options = {}) => {
        const response = await fetch(`/api${path}`, {
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrf,
                ...(options.headers || {}),
            },
            ...options,
        });
        const body = await response.json().catch(() => ({}));
        if (response.status === 401) {
            window.location.assign('/');
            throw new Error('Sesi berakhir. Silakan masuk kembali.');
        }
        if (!response.ok) {
            const validationErrors = Object.values(body.errors || {}).flat();
            throw new Error(validationErrors[0] || body.message || 'Permintaan gagal diproses.');
        }
        return body;
    };
    const send = (path, method, data) => api(path, { method, body: JSON.stringify(data) });
    const pageTitle = {
        dashboard: 'Ringkasan', products: 'Barang', sales: 'Kasir',
        history: 'Riwayat transaksi', stock: 'Stok menipis',
    };
    const changePage = async (page) => {
        activePage = page;
        document.querySelectorAll('.nav-link').forEach((item) => item.classList.toggle('active', item.dataset.page === page));
        document.getElementById('crumbLabel').textContent = pageTitle[page];
        document.getElementById('sidebar').classList.remove('open');
        try {
            if (page === 'dashboard') await renderDashboard();
            if (page === 'products') await renderProducts();
            if (page === 'sales') await renderPointOfSale();
            if (page === 'history') await renderSalesHistory();
            if (page === 'stock') await renderLowStock();
        } catch (error) {
            showToast(error.message, true);
        }
    };
    const heading = (eyebrow, title, description, actions = '') => `
        <div class="page-heading"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p>${description}</p></div>
        <div class="heading-actions">${actions}</div></div>`;
    const stat = (label, value, icon, foot, iconClass = '') => `
        <article class="stat-card"><div class="stat-top"><span class="stat-label">${label}</span><span class="stat-icon ${iconClass}">${icon}</span></div>
        <div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></article>`;
    const openModal = (title, eyebrow, html) => {
        modalTitle.textContent = title;
        modalEyebrow.textContent = eyebrow;
        modalBody.innerHTML = html;
        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
        modal.querySelector('input,select,textarea')?.focus();
    };
    const closeModal = () => {
        modal.classList.remove('open');
        modal.setAttribute('aria-hidden', 'true');
        modal.querySelector('.modal-card').classList.remove('ai-chat-modal');
        modalBody.innerHTML = '';
    };
    const formField = (label, name, type = 'text', options = {}) => {
        const value = options.value ?? '';
        const required = options.required === false ? '' : 'required';
        const classes = options.full ? 'field full' : 'field';
        const max = options.max ? `maxlength="${options.max}"` : '';
        if (type === 'select') {
            return `<div class="${classes}"><label for="${name}">${label}</label><select class="form-control" id="${name}" name="${name}" ${required}>${options.options}</select></div>`;
        }
        if (type === 'textarea') {
            return `<div class="${classes}"><label for="${name}">${label}</label><textarea class="form-control" id="${name}" name="${name}" ${required} ${max}>${esc(value)}</textarea></div>`;
        }
        return `<div class="${classes}"><label for="${name}">${label}</label><input class="form-control" id="${name}" name="${name}" type="${type}" value="${esc(value)}" ${required} ${max} ${options.min !== undefined ? `min="${options.min}"` : ''} ${options.maxValue !== undefined ? `max="${options.maxValue}"` : ''} ${options.step ? `step="${options.step}"` : ''}></div>`;
    };
    const modalForm = (fields, submitLabel = 'Simpan data') => `
        <form class="modal-form" id="entityForm">${fields}
            <div class="field full modal-actions"><button class="button button-quiet" type="button" data-close>Batalkan</button>
            <button class="button button-primary" type="submit">${submitLabel}</button></div>
        </form>`;

    const renderDashboard = async () => {
        const { data } = await api('/dashboard');
        document.getElementById('lowStockBadge').textContent = data.products.low_stock;
        const max = Math.max(...data.monthly_sales.map((item) => Number(item.amount)), 1);
        const chart = data.monthly_sales.map((item, index) => {
            const amount = Number(item.amount);
            const height = amount > 0 ? Math.max(12, Math.round((amount / max) * 92)) : 5;
            return `<div class="chart-col"><span class="chart-value">${money(amount).replace('Rp', '').trim()}</span><div class="chart-bar-wrap"><div class="chart-bar ${index === 5 ? 'current' : ''}" style="height:${height}px"></div></div><span class="chart-label">${esc(item.label)}</span></div>`;
        }).join('');
        const recent = data.recent_sales.length ? data.recent_sales.map((sale) => `
            <tr><td><button class="sale-code-button" data-sale-detail="${sale.id}">${esc(sale.sale_code)}</button></td>
                <td>${esc(sale.cashier)}</td><td>${dateTime(sale.sold_at)}</td><td>${sale.item_count} item</td>
                <td>${money(sale.total)}</td><td>${status(sale.status)}</td></tr>`).join('') :
            `<tr><td colspan="6"><div class="empty-state">Belum ada transaksi penjualan.</div></td></tr>`;
        const lowProducts = data.low_stock_products.slice(0, 4).map((product) => `
            <div class="low-stock-row"><div class="product-dot">${initial(product.name)}</div><div class="low-stock-copy"><strong>${esc(product.name)}</strong><span>${esc(product.category)} · minimum ${product.minimum_stock}</span></div>
            <span class="stock-number ${product.stock === 0 ? 'stock-zero' : ''}">${product.stock} tersisa</span></div>`).join('') ||
            `<div class="empty-state">Semua stok berada di atas batas minimum.</div>`;

        root.innerHTML = `
            ${heading('OVERVIEW', 'Ringkasan koperasi', 'Pantau stok, penjualan, dan transaksi terbaru hari ini.')}
            <section class="welcome-banner"><div class="welcome-copy"><span>RUANG KERJA KOPERASI · 25781062</span><h2>Stok tertata, layanan makin cepat.</h2><p>Barang habis tetap tercatat. Setiap transaksi tersimpan dengan jejak yang jelas.</p></div>
            <div class="welcome-actions"><button class="button button-banner" data-action="product">＋ Tambah barang</button><button class="button button-banner-outline" data-page="sales">Buka kasir →</button></div></section>
            <section class="stat-grid">
                ${stat('Jenis barang', `${data.products.total}<small>produk</small>`, '▦', `${data.products.out_of_stock} barang habis`, 'blue')}
                ${stat('Nilai persediaan', `<small>Rp</small> ${new Intl.NumberFormat('id-ID').format(data.inventory_value)}`, '◈', 'Harga × jumlah stok')}
                ${stat('Penjualan hari ini', `${data.today.sales_count}<small>transaksi</small>`, '↗', `${money(data.today.revenue)} omzet hari ini`, 'amber')}
                ${stat('Perlu restock', `${data.products.low_stock}<small>barang</small>`, '◷', 'Stok sama dengan / di bawah batas', 'amber')}
            </section>
            <section class="dash-grid">
                <article class="panel"><div class="panel-head"><div><h3>Omzet penjualan</h3><p>Transaksi selesai dalam 6 bulan terakhir</p></div><span class="badge">6 bulan</span></div>
                    <div class="chart-area">${chart}</div><div class="chart-summary"><i class="chart-legend"></i> Omzet bulan ini <strong>${money(data.monthly_sales[5]?.amount || 0)}</strong></div></article>
                <article class="panel"><div class="panel-head"><div><h3>Perlu diperhatikan</h3><p>Daftar barang di batas minimum</p></div><button class="button button-ghost" data-page="stock">Lihat semua →</button></div>
                    <div class="low-stock-list">${lowProducts}</div></article>
            </section>
            <section class="panel table-panel"><div class="panel-head table-head"><div><h3>Transaksi terbaru</h3><p>Riwayat penjualan dan pembatalan tetap tersimpan</p></div><button class="button button-ghost" data-page="history">Semua transaksi →</button></div>
                <div class="table-wrap"><table><thead><tr><th>KODE TRANSAKSI</th><th>KASIR</th><th>WAKTU</th><th>JUMLAH</th><th>TOTAL</th><th>STATUS</th></tr></thead><tbody>${recent}</tbody></table></div></section>`;
    };

    const productTableRows = (products) => products.length ? products.map((product) => `
        <tr><td><div class="table-person"><div class="mini-avatar">${initial(product.name)}</div><div><strong>${esc(product.name)}</strong><span>${esc(product.sku)}</span></div></div></td>
            <td>${esc(product.category)}</td><td>${money(product.price)}</td><td><strong class="${product.stock === 0 ? 'amount-negative' : ''}">${product.stock}</strong> unit</td>
            <td>${product.minimum_stock} unit</td><td>${status(product.stock_status)}</td>
            <td><div class="row-actions"><button class="text-button" data-product-detail="${product.id}">Riwayat</button><button class="text-button" data-restock="${product.id}">＋ Stok</button><button class="text-button warn" data-product-edit="${product.id}">Edit</button></div></td></tr>`).join('') :
        `<tr><td colspan="7"><div class="empty-state"><strong>Barang tidak ditemukan</strong>Coba kata kunci lain atau tambahkan barang.</div></td></tr>`;

    const renderProducts = async (search = '', stockFilter = '') => {
        const query = new URLSearchParams();
        if (search) query.set('search', search);
        if (stockFilter) query.set('stock', stockFilter);
        const { data } = await api(`/products${query.size ? `?${query}` : ''}`);
        const low = data.filter((product) => product.stock_status === 'menipis').length;
        const out = data.filter((product) => product.stock_status === 'habis').length;
        root.innerHTML = `
            ${heading('KATALOG KOPERASI', 'Daftar barang', 'Cari berdasarkan nama atau kategori, perbarui harga, dan tambah stok.',
                '<button class="button button-primary button-small" data-action="product">＋ Tambah barang</button>')}
            <section class="page-stats"><div class="small-stat"><span>Jenis barang ditampilkan</span><strong>${data.length} produk</strong></div><div class="small-stat"><span>Stok menipis</span><strong>${low} produk</strong></div><div class="small-stat"><span>Stok habis</span><strong>${out} produk</strong></div></section>
            <section class="panel"><div class="panel-head table-head"><div><h3>Katalog persediaan</h3><p>Barang habis tetap muncul dan tidak dapat dijual</p></div>
                <div class="filters-row"><label class="search-box"><span>⌕</span><input id="productSearch" type="search" placeholder="Cari nama / kategori..." value="${esc(search)}"></label>
                <select class="filter-select" id="stockFilter"><option value="">Semua stok</option><option value="menipis" ${stockFilter === 'menipis' ? 'selected' : ''}>Menipis</option><option value="habis" ${stockFilter === 'habis' ? 'selected' : ''}>Habis</option><option value="tersedia" ${stockFilter === 'tersedia' ? 'selected' : ''}>Tersedia</option></select></div></div>
                <div class="table-wrap"><table><thead><tr><th>NAMA BARANG</th><th>KATEGORI</th><th>HARGA</th><th>STOK</th><th>BATAS MINIMUM</th><th>STATUS</th><th>AKSI</th></tr></thead><tbody>${productTableRows(data)}</tbody></table></div></section>`;
        document.getElementById('productSearch').addEventListener('input', (event) => {
            window.clearTimeout(productSearchTimer);
            productSearchTimer = window.setTimeout(() => renderProducts(event.target.value.trim(), document.getElementById('stockFilter')?.value || ''), 240);
        });
        document.getElementById('stockFilter').addEventListener('change', (event) => renderProducts(document.getElementById('productSearch')?.value.trim() || '', event.target.value));
    };

    const renderPointOfSale = async (search = '', category = '') => {
        const query = new URLSearchParams({ available: '1' });
        if (search) query.set('search', search);
        if (category) query.set('category', category);
        const { data } = await api(`/products?${query}`);
        posProducts = data;
        const categories = [...new Set(data.map((product) => product.category))];
        const productCards = data.length ? data.map((product) => `
            <article class="product-card"><div class="product-card-top"><span class="product-category">${esc(product.category)}</span><span class="stock-pill">${product.stock} stok</span></div>
                <h3>${esc(product.name)}</h3><span class="product-sku">${esc(product.sku)}</span>
                <div class="product-card-bottom"><strong>${money(product.price)}</strong><button class="add-to-cart" data-add-product="${product.id}" aria-label="Tambah ${esc(product.name)}">＋</button></div></article>`).join('') :
            `<div class="empty-state full-span"><strong>Barang tersedia tidak ditemukan</strong>Barang habis tetap ada di daftar Barang dan tidak dapat dijual.</div>`;
        const categoriesMarkup = `<option value="">Semua kategori</option>${categories.map((item) => `<option value="${esc(item)}" ${category === item ? 'selected' : ''}>${esc(item)}</option>`).join('')}`;
        const cartTotal = posCart.reduce((sum, item) => sum + item.price * item.quantity, 0);
        const cartMarkup = posCart.length ? posCart.map((item) => `
            <div class="cart-item"><div class="cart-item-copy"><strong>${esc(item.name)}</strong><span>${money(item.price)} / item</span></div>
                <div class="quantity-control"><button data-cart-minus="${item.id}" aria-label="Kurangi">−</button><span>${item.quantity}</span><button data-cart-plus="${item.id}" aria-label="Tambah">＋</button></div>
                <strong class="cart-subtotal">${money(item.price * item.quantity)}</strong><button class="cart-remove" data-cart-remove="${item.id}" aria-label="Hapus dari keranjang">×</button></div>`).join('') :
            `<div class="cart-empty"><span>▱</span><strong>Keranjang masih kosong</strong><small>Pilih barang dari katalog untuk mulai transaksi.</small></div>`;

        root.innerHTML = `
            ${heading('TRANSAKSI TOKO', 'Kasir koperasi', 'Pilih barang, sesuaikan jumlah, dan simpan penjualan.',
                '<button class="button button-quiet button-small" data-action="ai">✳ Tanya rekomendasi AI</button>')}
            <section class="pos-layout">
                <div class="panel pos-catalog"><div class="panel-head table-head"><div><h3>Barang tersedia</h3><p>Barang dengan stok habis tidak bisa dimasukkan ke keranjang</p></div>
                    <div class="filters-row"><label class="search-box"><span>⌕</span><input id="posSearch" type="search" placeholder="Cari barang..." value="${esc(search)}"></label>
                    <select class="filter-select" id="posCategory">${categoriesMarkup}</select></div></div>
                    <div class="product-grid">${productCards}</div></div>
                <aside class="panel cart-panel"><div class="panel-head"><div><h3>Keranjang</h3><p>${posCart.reduce((sum, item) => sum + item.quantity, 0)} unit dipilih</p></div><span class="cart-count">${posCart.length}</span></div>
                    ${posBudget ? `<div class="budget-indicator"><span>Anggaran pilihan AI</span><strong>${money(posBudget)}</strong><button data-clear-budget title="Lepas batas anggaran">×</button></div>` : ''}
                    <div class="cart-items">${cartMarkup}</div>
                    <div class="cart-footer"><div class="cart-total-line"><span>Total belanja</span><strong>${money(cartTotal)}</strong></div>
                    <button class="button button-primary button-wide checkout-button" data-action="checkout" ${posCart.length ? '' : 'disabled'}>Simpan penjualan <span>→</span></button>
                    <p class="cart-note">Stok akan langsung berkurang setelah transaksi berhasil.</p></div></aside>
            </section>`;
        document.getElementById('posSearch').addEventListener('input', (event) => {
            window.clearTimeout(saleSearchTimer);
            saleSearchTimer = window.setTimeout(() => renderPointOfSale(event.target.value.trim(), document.getElementById('posCategory')?.value || ''), 220);
        });
        document.getElementById('posCategory').addEventListener('change', (event) => renderPointOfSale(document.getElementById('posSearch')?.value.trim() || '', event.target.value));
    };

    const renderSalesHistory = async (statusFilter = '', search = '') => {
        const query = new URLSearchParams();
        if (statusFilter) query.set('status', statusFilter);
        if (search) query.set('search', search);
        const { data } = await api(`/sales${query.size ? `?${query}` : ''}`);
        const rows = data.length ? data.map((sale) => `
            <tr><td><button class="sale-code-button" data-sale-detail="${sale.id}">${esc(sale.sale_code)}</button></td>
                <td>${esc(sale.cashier)}</td><td>${dateTime(sale.sold_at)}</td><td>${sale.items.reduce((sum, item) => sum + item.quantity, 0)} unit</td>
                <td>${money(sale.total)}</td><td>${status(sale.status)}</td>
                <td><div class="row-actions"><button class="text-button" data-sale-detail="${sale.id}">Detail</button>${sale.status === 'selesai' ? `<button class="text-button danger" data-cancel-sale="${sale.id}">Batalkan</button>` : ''}</div></td></tr>`).join('') :
            `<tr><td colspan="7"><div class="empty-state"><strong>Transaksi belum ditemukan</strong>Transaksi baru akan muncul setelah penjualan disimpan.</div></td></tr>`;
        root.innerHTML = `
            ${heading('JEJAK PENJUALAN', 'Riwayat transaksi', 'Transaksi tidak dihapus. Pembatalan mengembalikan stok dan tetap tercatat.',
                '<button class="button button-primary button-small" data-page="sales">＋ Penjualan baru</button>')}
            <section class="panel"><div class="panel-head table-head"><div><h3>Semua transaksi</h3><p>Riwayat sampai dengan 100 transaksi terbaru</p></div>
                <div class="filters-row"><label class="search-box"><span>⌕</span><input id="saleSearch" type="search" placeholder="Cari kode transaksi..." value="${esc(search)}"></label>
                <select class="filter-select" id="saleStatus"><option value="">Semua status</option><option value="selesai" ${statusFilter === 'selesai' ? 'selected' : ''}>Selesai</option><option value="dibatalkan" ${statusFilter === 'dibatalkan' ? 'selected' : ''}>Dibatalkan</option></select></div></div>
                <div class="table-wrap"><table><thead><tr><th>KODE</th><th>KASIR</th><th>WAKTU</th><th>JUMLAH</th><th>TOTAL</th><th>STATUS</th><th>AKSI</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
        document.getElementById('saleSearch').addEventListener('input', (event) => {
            window.clearTimeout(saleSearchTimer);
            saleSearchTimer = window.setTimeout(() => renderSalesHistory(document.getElementById('saleStatus')?.value || '', event.target.value.trim()), 240);
        });
        document.getElementById('saleStatus').addEventListener('change', (event) => renderSalesHistory(event.target.value, document.getElementById('saleSearch')?.value.trim() || ''));
    };

    const renderLowStock = async () => {
        const { data } = await api('/stock/low');
        document.getElementById('lowStockBadge').textContent = data.length;
        const rows = data.length ? productTableRows(data) : `<tr><td colspan="7"><div class="empty-state"><strong>Semua stok aman</strong>Tidak ada barang di bawah batas minimum.</div></td></tr>`;
        root.innerHTML = `
            ${heading('PENGINGAT RESTOCK', 'Stok menipis', 'Ambang minimum dapat diatur untuk setiap barang secara terpisah.',
                '<button class="button button-primary button-small" data-page="products">Kelola barang →</button>')}
            <section class="page-stats"><div class="small-stat"><span>Perlu ditambah</span><strong>${data.filter((item) => item.stock > 0).length} produk</strong></div><div class="small-stat"><span>Stok habis</span><strong>${data.filter((item) => item.stock === 0).length} produk</strong></div><div class="small-stat"><span>Aturan batas</span><strong>Minimum per barang</strong></div></section>
            <section class="panel"><div class="panel-head"><div><h3>Daftar restock</h3><p>Barang ditandai jika jumlah stok sama dengan atau kurang dari batas minimum.</p></div></div>
                <div class="table-wrap"><table><thead><tr><th>NAMA BARANG</th><th>KATEGORI</th><th>HARGA</th><th>STOK</th><th>BATAS MINIMUM</th><th>STATUS</th><th>AKSI</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
    };

    const showProductForm = (product = null) => {
        const fields = `
            ${formField('Nama barang', 'name', 'text', { value: product?.name || '', max: 140 })}
            ${formField('Kategori', 'category', 'text', { value: product?.category || '', max: 80 })}
            ${formField('Harga satuan (Rp)', 'price', 'number', { value: product?.price || '', min: 0, step: 100 })}
            ${product ? formField('Stok minimum', 'minimum_stock', 'number', { value: product.minimum_stock, min: 0, step: 1 }) : formField('Stok awal', 'stock', 'number', { value: 0, min: 0, step: 1 })}
            ${product ? '' : formField('Batas minimum stok', 'minimum_stock', 'number', { value: 5, min: 0, step: 1 })}`;
        openModal(product ? 'Edit barang' : 'Tambah barang baru', 'KATALOG KOPERASI', modalForm(fields));
        modalBody.querySelector('form').addEventListener('submit', async (event) => {
            event.preventDefault();
            const data = Object.fromEntries(new FormData(event.currentTarget).entries());
            try {
                await send(`/products${product ? `/${product.id}` : ''}`, product ? 'PUT' : 'POST', data);
                closeModal(); showToast(product ? 'Data barang berhasil diperbarui.' : 'Barang baru berhasil ditambahkan.');
                await changePage(activePage);
            } catch (error) { showToast(error.message, true); }
        });
    };

    const showRestockForm = (product) => {
        openModal('Tambah stok', 'RESTOCK BARANG', modalForm(`
            <div class="field full"><label>Barang</label><div class="detail-balance"><span>${esc(product.name)} · stok saat ini ${product.stock}</span><strong>${esc(product.sku)}</strong></div></div>
            ${formField('Jumlah barang masuk', 'quantity', 'number', { min: 1, step: 1 })}
            ${formField('Catatan penerimaan', 'note', 'text', { full: true, required: false, max: 255 })}`, 'Simpan stok masuk'));
        modalBody.querySelector('form').addEventListener('submit', async (event) => {
            event.preventDefault();
            const data = Object.fromEntries(new FormData(event.currentTarget).entries());
            try {
                await send(`/products/${product.id}/restock`, 'POST', data);
                closeModal(); showToast('Stok barang berhasil ditambah.');
                await changePage(activePage);
            } catch (error) { showToast(error.message, true); }
        });
    };

    const showProductDetail = async (productId) => {
        const { data, history, stock_movements: movements } = await api(`/products/${productId}`);
        const salesHistory = history.length ? history.map((sale) => `
            <tr><td>${dateTime(sale.sold_at)}</td><td>${esc(sale.sale_code)}</td><td>${sale.quantity}</td><td>${money(sale.subtotal)}</td><td>${status(sale.status)}</td></tr>`).join('') :
            `<tr><td colspan="5"><div class="empty-state">Belum ada riwayat penjualan.</div></td></tr>`;
        const movementHistory = movements.length ? movements.slice(0, 8).map((move) => `
            <tr><td>${dateTime(move.created_at)}</td><td>${esc(move.movement_type.replaceAll('_', ' '))}</td><td>${move.quantity_delta > 0 ? '+' : ''}${move.quantity_delta}</td><td>${move.stock_before} → ${move.stock_after}</td></tr>`).join('') :
            `<tr><td colspan="4" class="muted">Belum ada pergerakan stok.</td></tr>`;
        openModal(data.name, `RIWAYAT ${data.sku}`, `
            <div class="detail-balance"><span>Stok saat ini · batas minimum ${data.minimum_stock}</span><strong>${data.stock} unit · ${esc(data.stock_status)}</strong></div>
            <p class="muted" style="font-size:11px">${esc(data.category)} · ${money(data.price)} per unit</p>
            <h4 class="modal-section-title">Riwayat penjualan</h4><div class="table-wrap"><table><thead><tr><th>WAKTU</th><th>TRANSAKSI</th><th>JUMLAH</th><th>NILAI</th><th>STATUS</th></tr></thead><tbody>${salesHistory}</tbody></table></div>
            <h4 class="modal-section-title">Pergerakan stok</h4><div class="table-wrap"><table><thead><tr><th>WAKTU</th><th>JENIS</th><th>PERUBAHAN</th><th>SALDO STOK</th></tr></thead><tbody>${movementHistory}</tbody></table></div>
            <div class="modal-actions"><button class="button button-primary" data-close>Tutup</button></div>`);
    };

    const addToCart = (productId) => {
        const product = posProducts.find((item) => item.id === Number(productId));
        if (!product || product.stock < 1) return showToast('Barang ini tidak tersedia untuk dijual.', true);
        const existing = posCart.find((item) => item.id === product.id);
        if (existing && existing.quantity >= product.stock) return showToast('Jumlah melebihi stok tersedia.', true);
        if (existing) existing.quantity += 1;
        else posCart.push({ id: product.id, name: product.name, sku: product.sku, price: Number(product.price), stock: product.stock, quantity: 1 });
        if (posBudget && posCart.reduce((sum, item) => sum + item.price * item.quantity, 0) > posBudget) {
            if (existing) existing.quantity -= 1;
            else posCart.pop();
            return showToast('Pilihan melebihi anggaran rekomendasi AI.', true);
        }
        renderPointOfSale(document.getElementById('posSearch')?.value.trim() || '', document.getElementById('posCategory')?.value || '');
    };

    const showAiForm = () => {
        modal.querySelector('.modal-card').classList.add('ai-chat-modal');
        openModal('Chat rekomendasi belanja', 'ASISTEN KOPERASI', `
            <div class="ai-chat">
                <div class="ai-chat-log" id="aiChatLog" aria-live="polite"></div>
                <form class="ai-chat-form" id="aiChatForm">
                    <label class="ai-budget-field" for="aiBudget">Anggaran total pembeli
                        <input class="form-control" id="aiBudget" name="budget" type="number" min="1" max="100000000" step="1" value="30000" required>
                    </label>
                    <label class="ai-need-field" for="aiNeed">Kebutuhan pembeli
                        <textarea class="form-control" id="aiNeed" name="need" maxlength="1000" placeholder="Contoh: perlengkapan praktikum sederhana" required></textarea>
                    </label>
                    <div class="ai-chat-actions"><span>Saran hanya memakai barang yang tersedia.</span><button class="button button-primary" type="submit">Kirim pertanyaan <span>→</span></button></div>
                </form>
            </div>`);

        const chatLog = modalBody.querySelector('#aiChatLog');
        const appendMessage = (message) => {
            const index = messages.push(message) - 1;
            const suggestions = Array.isArray(message.suggestions) ? message.suggestions : [];
            const products = Array.isArray(message.products) ? message.products.slice(0, 6) : [];
            const suggestionsMarkup = suggestions.length ? `
                <div class="ai-chat-result">
                    <ul>${suggestions.map((item) => `<li><strong>${esc(item.name)}</strong><span>${esc(item.category)} · ${item.quantity} × ${money(item.unit_price)} = ${money(item.subtotal)}</span><small>${esc(item.reason || '')}</small></li>`).join('')}</ul>
                    <div class="ai-chat-total">Total saran <strong>${money(message.total)}</strong></div>
                    <button class="button button-primary button-small" type="button" data-ai-apply="${index}">Tambahkan saran ke keranjang</button>
                </div>` : '';
            const productsMarkup = products.length ? `
                <div class="ai-chat-products"><strong>Barang tersedia untuk pilihan manual</strong>
                    ${products.map((item) => `<span>${esc(item.name)} · ${item.stock} stok · ${money(item.price)}</span>`).join('')}
                </div>` : '';

            chatLog.insertAdjacentHTML('beforeend', `
                <div class="ai-chat-message ${message.role === 'user' ? 'user' : 'assistant'}">
                    <span>${message.role === 'user' ? 'Anda' : 'Asisten koperasi'}</span>
                    <p>${esc(message.text)}</p>${suggestionsMarkup}${productsMarkup}
                </div>`);
            chatLog.scrollTop = chatLog.scrollHeight;

            const applyButton = chatLog.querySelector(`[data-ai-apply="${index}"]`);
            applyButton?.addEventListener('click', async () => {
                applyButton.disabled = true;
                try {
                    const budget = Number(modalBody.querySelector('[name="budget"]').value);
                    const catalog = await api('/products?available=1');
                    const nextCart = posCart.map((item) => ({ ...item }));

                    for (const suggestion of suggestions) {
                        const product = catalog.data.find((item) => item.id === suggestion.product_id);
                        if (!product) throw new Error(`${suggestion.name} tidak lagi tersedia. Cari ulang barang sebelum transaksi.`);
                        const existing = nextCart.find((item) => item.id === product.id);
                        const quantity = (existing?.quantity || 0) + suggestion.quantity;
                        if (quantity > product.stock) throw new Error(`Stok ${product.name} berubah. Minta rekomendasi ulang.`);
                        if (existing) {
                            existing.quantity = quantity;
                            existing.stock = product.stock;
                            existing.price = Number(product.price);
                        } else {
                            nextCart.push({
                                id: product.id,
                                name: product.name,
                                sku: product.sku,
                                price: Number(product.price),
                                stock: product.stock,
                                quantity: suggestion.quantity,
                            });
                        }
                    }

                    const total = nextCart.reduce((sum, item) => sum + item.price * item.quantity, 0);
                    if (total > budget) throw new Error('Total keranjang dan saran melebihi anggaran. Ubah pilihan atau anggaran dahulu.');
                    posCart = nextCart;
                    posBudget = budget;
                    closeModal();
                    showToast('Saran ditambahkan. Periksa dan ubah keranjang sebelum menyimpan penjualan.');
                    await renderPointOfSale();
                } catch (error) {
                    applyButton.disabled = false;
                    appendMessage({ role: 'assistant', text: error.message });
                }
            });
        };

        const messages = [];
        appendMessage({
            role: 'assistant',
            text: 'Ceritakan kebutuhan pembeli dan anggaran totalnya. Saya akan menyarankan barang yang ada di stok; pilihan tidak akan dijual sebelum Anda memeriksanya.',
        });

        modalBody.querySelector('#aiChatForm').addEventListener('submit', async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const needInput = form.querySelector('[name="need"]');
            const budgetInput = form.querySelector('[name="budget"]');
            const need = needInput.value.trim();
            const budget = Number(budgetInput.value);
            const cartTotal = posCart.reduce((sum, item) => sum + item.price * item.quantity, 0);
            const remainingBudget = budget - cartTotal;
            const button = form.querySelector('[type="submit"]');

            if (remainingBudget <= 0) {
                appendMessage({ role: 'assistant', text: 'Anggaran sudah habis oleh barang di keranjang. Kurangi pilihan atau masukkan anggaran yang lebih besar.' });
                return;
            }

            appendMessage({ role: 'user', text: `${need}\nAnggaran: ${money(budget)}` });
            button.disabled = true;
            button.innerHTML = 'Menyusun saran...';
            chatLog.insertAdjacentHTML('beforeend', '<div class="ai-chat-thinking" role="status">Memeriksa katalog dan stok...</div>');
            try {
                const response = await fetch('/api/ai/suggest', {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf },
                    body: JSON.stringify({ need, budget: remainingBudget }),
                });
                const body = await response.json().catch(() => ({}));
                chatLog.querySelector('.ai-chat-thinking')?.remove();

                if (response.status === 401) {
                    window.location.assign('/');
                    return;
                }

                const validationError = Object.values(body.errors || {}).flat()[0];
                if (!response.ok && !body.fallback) {
                    appendMessage({ role: 'assistant', text: validationError || body.message || 'Permintaan gagal. Periksa kebutuhan dan anggaran lalu coba lagi.' });
                } else if (body.fallback) {
                    appendMessage({
                        role: 'assistant',
                        text: `${body.message || 'AI sedang tidak tersedia.'} Penjualan manual tetap bisa dilakukan.`,
                        products: body.products || [],
                    });
                } else if (!Array.isArray(body.suggestions)) {
                    appendMessage({ role: 'assistant', text: 'Format jawaban AI tidak dikenali. Silakan coba lagi atau pilih barang manual.' });
                } else if (body.suggestions.length === 0) {
                    appendMessage({ role: 'assistant', text: 'Belum ada saran yang cocok dengan kebutuhan, stok, dan sisa anggaran. Coba ubah kebutuhan atau cari barang manual.' });
                } else {
                    appendMessage({
                        role: 'assistant',
                        text: 'Berikut saran dari katalog koperasi. Periksa dulu, lalu tambahkan ke keranjang jika sesuai.',
                        suggestions: body.suggestions,
                        total: body.total,
                    });
                }
            } catch (error) {
                chatLog.querySelector('.ai-chat-thinking')?.remove();
                appendMessage({ role: 'assistant', text: `Permintaan gagal dikirim: ${error.message || 'periksa koneksi aplikasi lalu coba lagi.'}` });
            } finally {
                button.disabled = false;
                button.innerHTML = 'Kirim pertanyaan <span>→</span>';
                needInput.value = '';
                needInput.focus();
            }
        });
    };

    const checkout = async () => {
        if (!posCart.length) return;
        const total = posCart.reduce((sum, item) => sum + item.price * item.quantity, 0);
        if (posBudget && total > posBudget) return showToast('Total melebihi anggaran yang dipilih.', true);
        try {
            const result = await send('/sales', 'POST', {
                items: posCart.map((item) => ({ product_id: item.id, quantity: item.quantity })),
            });
            posCart = [];
            posBudget = null;
            showToast(`${result.data.sale_code} tersimpan · ${money(result.data.total)}`);
            await renderPointOfSale();
        } catch (error) { showToast(error.message, true); }
    };

    const showSaleDetail = async (saleId) => {
        const { data } = await api(`/sales/${saleId}`);
        const itemRows = data.items.map((item) => `
            <tr><td><strong>${esc(item.product_name)}</strong><div class="muted" style="font-size:8px;margin-top:3px">${esc(item.product_sku)}</div></td><td>${item.quantity}</td><td>${money(item.unit_price)}</td><td>${money(item.subtotal)}</td></tr>`).join('');
        openModal(data.sale_code, 'RINCIAN TRANSAKSI', `
            <div class="detail-balance"><span>${dateTime(data.sold_at)} · Kasir ${esc(data.cashier)}</span>${status(data.status)}</div>
            <div class="table-wrap"><table><thead><tr><th>BARANG</th><th>QTY</th><th>HARGA</th><th>SUBTOTAL</th></tr></thead><tbody>${itemRows}</tbody></table></div>
            <div class="cart-total-line modal-total"><span>Total transaksi</span><strong>${money(data.total)}</strong></div>
            ${data.status === 'dibatalkan' ? `<p class="cancellation-note">Dibatalkan ${dateTime(data.canceled_at)}${data.cancellation_reason ? ` · ${esc(data.cancellation_reason)}` : ''}. Stok sudah dikembalikan.</p>` : ''}
            <div class="modal-actions"><button class="button button-primary" data-close>Tutup</button></div>`);
    };

    const showCancelForm = (saleId) => {
        openModal('Batalkan transaksi?', 'PEMBATALAN PENJUALAN', modalForm(`
            <p class="muted field full" style="font-size:11px;line-height:1.6">Transaksi tidak dihapus. Stok barang akan dikembalikan dan alasan pembatalan tersimpan di riwayat.</p>
            ${formField('Alasan pembatalan (opsional)', 'reason', 'textarea', { full: true, required: false, max: 255 })}`, 'Batalkan dan kembalikan stok'));
        modalBody.querySelector('form').addEventListener('submit', async (event) => {
            event.preventDefault();
            const data = Object.fromEntries(new FormData(event.currentTarget).entries());
            try {
                await send(`/sales/${saleId}/cancel`, 'PUT', data);
                closeModal();
                showToast('Transaksi dibatalkan. Stok kembali, jejak transaksi tetap tersimpan.');
                await changePage(activePage);
            } catch (error) { showToast(error.message, true); }
        });
    };

    document.addEventListener('click', async (event) => {
        const pageButton = event.target.closest('[data-page]');
        if (pageButton) return changePage(pageButton.dataset.page);
        if (event.target.closest('[data-close]') || event.target.closest('.modal-close')) return closeModal();
        if (event.target === modal) return closeModal();
        if (event.target.closest('[data-action="product"]')) return showProductForm();
        if (event.target.closest('[data-action="ai"]')) return showAiForm();
        if (event.target.closest('[data-action="checkout"]')) return checkout();
        if (event.target.closest('[data-clear-budget]')) {
            posBudget = null;
            return renderPointOfSale();
        }

        const addButton = event.target.closest('[data-add-product]');
        if (addButton) return addToCart(addButton.dataset.addProduct);

        const plus = event.target.closest('[data-cart-plus]');
        const minus = event.target.closest('[data-cart-minus]');
        const remove = event.target.closest('[data-cart-remove]');
        if (plus || minus || remove) {
            const id = Number((plus || minus || remove).dataset.cartPlus || (plus || minus || remove).dataset.cartMinus || (plus || minus || remove).dataset.cartRemove);
            const item = posCart.find((entry) => entry.id === id);
            if (item && plus) {
                if (item.quantity >= item.stock) return showToast('Jumlah melebihi stok tersedia.', true);
                item.quantity += 1;
            } else if (item && minus && item.quantity > 1) item.quantity -= 1;
            else posCart = posCart.filter((entry) => entry.id !== id);
            const total = posCart.reduce((sum, entry) => sum + entry.price * entry.quantity, 0);
            if (posBudget && total > posBudget && plus) {
                item.quantity -= 1;
                return showToast('Pilihan melebihi anggaran rekomendasi AI.', true);
            }
            return renderPointOfSale(document.getElementById('posSearch')?.value.trim() || '', document.getElementById('posCategory')?.value || '');
        }

        const detailProduct = event.target.closest('[data-product-detail]');
        if (detailProduct) {
            try { await showProductDetail(detailProduct.dataset.productDetail); }
            catch (error) { showToast(error.message, true); }
        }
        const editProduct = event.target.closest('[data-product-edit]');
        if (editProduct) {
            try {
                const { data } = await api(`/products/${editProduct.dataset.productEdit}`);
                showProductForm(data);
            } catch (error) { showToast(error.message, true); }
        }
        const restockButton = event.target.closest('[data-restock]');
        if (restockButton) {
            try {
                const { data } = await api(`/products/${restockButton.dataset.restock}`);
                showRestockForm(data);
            } catch (error) { showToast(error.message, true); }
        }

        const saleDetail = event.target.closest('[data-sale-detail]');
        if (saleDetail) {
            try { await showSaleDetail(saleDetail.dataset.saleDetail); }
            catch (error) { showToast(error.message, true); }
        }
        const cancelSaleButton = event.target.closest('[data-cancel-sale]');
        if (cancelSaleButton) showCancelForm(cancelSaleButton.dataset.cancelSale);
    });

    document.getElementById('mobileMenu').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeModal(); });
    changePage('dashboard').catch((error) => showToast(error.message, true));
})();
