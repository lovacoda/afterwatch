# Afterwatch – Yapılacaklar

## Likes Sistemi
- [ ] `Like` modeli ekle (userId + commentId, unique)
- [ ] Migration çalıştır
- [ ] `POST /api/likes` — toggle (varsa sil, yoksa ekle)
- [ ] `GET /api/likes?commentId=` — kullanıcı bu yorumu beğendi mi?
- [ ] Yorum kartına like butonu + gerçek sayı
- [ ] Profilde "Total Likes" göstergesi (kullanıcının tüm yorumlarına gelen toplam)

## Profile Sayfası
- [ ] "Edit profile" butonu çalışsın (username/email güncelleme)
- [ ] "Change password" butonu çalışsın

## Nav Linkleri
- [ ] Movies sayfası
- [ ] Series sayfası
- [ ] Anime sayfası
- [ ] People sayfası

## Global Chat Room
Kullanıcıların yorum sisteminden bağımsız canlı sohbet edebildiği global bir chat odası.
- Gerçek zamanlı (WebSocket veya Pusher/Ably gibi bir servis)
- Mesaj geçmişi, spam koruması, moderasyon
- Aktif kullanıcı tabanı oluştuktan sonra önceliklendir
