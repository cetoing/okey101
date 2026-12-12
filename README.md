# 101 Okey

Arkadaşlarla tarayıcıdan oynanan çok oyunculu 101 Okey.

- Site: bu reponun kökündeki statik dosyalar (GitHub Pages ile yayınlanır).
- Sunucu: `server/` klasörü, Supabase Edge Function olarak çalışır (`okey` fonksiyonu, `engine.js` ile birlikte yüklenir). Eller yalnızca sunucuda tutulur.
- `config.js` içindeki anahtar Supabase'in herkese açık (anon) anahtarıdır.
