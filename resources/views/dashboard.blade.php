<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#f5f7f4">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Koperasi Tumbuh Bersama</title>
    <link rel="stylesheet" href="{{ asset('css/app.css') }}">
    <script src="{{ asset('js/app.js') }}" defer></script>
</head>
<body class="app-page">
    <div class="app-shell">
        <aside class="sidebar" id="sidebar">
            <a class="brand" href="/">
                <span class="brand-mark">K</span>
                <span><strong>Tumbuh Bersama</strong><small>KOPERASI DIGITAL</small></span>
            </a>
            <div class="sidebar-caption">MENU UTAMA</div>
            <nav class="side-nav" aria-label="Navigasi utama">
                <button class="nav-link active" data-page="dashboard"><span class="nav-icon">⌂</span>Ringkasan</button>
                <button class="nav-link" data-page="products"><span class="nav-icon">▦</span>Barang</button>
                <button class="nav-link" data-page="sales"><span class="nav-icon">＋</span>Kasir</button>
                <button class="nav-link" data-page="history"><span class="nav-icon">◷</span>Riwayat transaksi</button>
                <button class="nav-link" data-page="stock"><span class="nav-icon">◉</span>Stok menipis <span class="nav-count" id="lowStockBadge">0</span></button>
            </nav>
            <div class="sidebar-bottom">
                <div class="help-card">
                    <span class="help-spark">✳</span>
                    <strong>Rapi stoknya, cepat layanannya</strong>
                    <p>Barang habis tetap tercatat, transaksi batal tetap punya jejak.</p>
                    <span class="help-student">PROJECT UAS <b>·</b> 25781062</span>
                </div>
                <div class="profile-row">
                    <div class="avatar avatar-dark">{{ mb_substr($user->name, 0, 1) }}</div>
                    <div class="profile-copy"><strong>{{ $user->name }}</strong><span>Pengurus / petugas</span></div>
                    <form method="POST" action="/logout">
                        @csrf
                        <button class="icon-button logout-button" type="submit" title="Keluar" aria-label="Keluar">⇥</button>
                    </form>
                </div>
            </div>
        </aside>

        <main class="main-panel">
            <header class="topbar">
                <button class="mobile-menu icon-button" id="mobileMenu" aria-label="Buka menu">☰</button>
                <div class="breadcrumb"><span>Workspace</span><b>/</b><strong id="crumbLabel">Ringkasan</strong></div>
                <div class="topbar-right">
                    <span class="live-status"><i></i> Semua data tersinkron</span>
                    <div class="topbar-date">{{ now()->locale('id')->translatedFormat('l, d F Y') }}</div>
                    <div class="avatar avatar-soft">{{ mb_substr($user->name, 0, 1) }}</div>
                </div>
            </header>
            <div class="page-content" id="appContent">
                <div class="loading-state"><span class="spinner"></span>Menyiapkan data koperasi...</div>
            </div>
            <footer class="app-footer"><span>Koperasi Tumbuh Bersama</span><span>Dashboard pengurus <b>·</b> NIM 25781062</span></footer>
        </main>
    </div>

    <div class="modal-backdrop" id="modalBackdrop" aria-hidden="true">
        <section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
            <div class="modal-head"><div><span class="eyebrow" id="modalEyebrow">KELOLA DATA</span><h2 id="modalTitle">Form</h2></div><button class="icon-button modal-close" type="button" aria-label="Tutup">×</button></div>
            <div id="modalBody"></div>
        </section>
    </div>
    <div class="toast-region" id="toastRegion" aria-live="polite"></div>
</body>
</html>
