<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#123e35">
    <title>Masuk · Koperasi Tumbuh Bersama</title>
    <link rel="stylesheet" href="{{ asset('css/app.css') }}">
</head>
<body class="login-page">
    <div class="login-layout">
        <section class="login-story">
            <a class="brand brand-light" href="/">
                <span class="brand-mark">K</span>
                <span><strong>Tumbuh Bersama</strong><small>KOPERASI DIGITAL</small></span>
            </a>
            <div class="story-copy">
                <span class="eyebrow eyebrow-light">LEBIH DEKAT, LEBIH BERMANFAAT</span>
                <h1>Stok tertata,<br><em>layanan lebih cepat.</em></h1>
                <p>Catat barang masuk dan keluar, layani transaksi kasir, dan pantau stok koperasi dalam satu tempat.</p>
            </div>
            <div class="story-orbit orbit-one"></div>
            <div class="story-orbit orbit-two"></div>
            <div class="story-footer"><span>25781062</span><span>Melangkah bersama sejak hari ini</span></div>
        </section>

        <section class="login-panel">
            <div class="login-mobile-brand brand">
                <span class="brand-mark">K</span>
                <span><strong>Tumbuh Bersama</strong><small>KOPERASI DIGITAL</small></span>
            </div>
            <div class="login-card">
                <span class="eyebrow">SELAMAT DATANG KEMBALI</span>
                <h2>Masuk ke akun</h2>
                <p class="muted">Gunakan akun petugas koperasi untuk melanjutkan.</p>

                @if ($errors->has('login'))
                    <div class="form-alert">{{ $errors->first('login') }}</div>
                @endif

                <form method="POST" action="/login" class="login-form">
                    @csrf
                    <label for="username">Nama pengguna</label>
                    <div class="input-with-icon">
                        <span class="input-icon">＠</span>
                        <input id="username" name="username" type="text" value="{{ old('username', 'admin') }}" autocomplete="username" required autofocus>
                    </div>
                    <label for="password">Kata sandi</label>
                    <div class="input-with-icon">
                        <span class="input-icon">⌑</span>
                        <input id="password" name="password" type="password" value="password" autocomplete="current-password" required>
                        <button class="password-toggle" type="button" aria-label="Tampilkan kata sandi" onclick="const field=document.getElementById('password');field.type=field.type==='password'?'text':'password'">◉</button>
                    </div>
                    <button class="button button-primary button-wide login-submit" type="submit">Masuk ke dashboard <span>→</span></button>
                </form>

                <div class="demo-hint">
                    <span class="hint-dot"></span>
                    <div><strong>Akun demo pengurus / kasir</strong><span>admin atau kasir <b>·</b> password</span></div>
                </div>
                <div class="login-note">Akses khusus pengurus koperasi <span>•</span> NIM 25781062</div>
            </div>
        </section>
    </div>
</body>
</html>
