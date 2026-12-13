# WaqoFPS soru ve yanıt sistemi

Bu proje statik HTML olduğu için soruları ortak ve güvenli biçimde saklamak üzere Supabase veritabanı kullanır. Bağlantı bilgileri girilmeden gönderim aktif olmaz. Ziyaretçiler yalnızca soru gönderir; yeni yorum gönderimi kapalıdır.

## Kurulum

1. Supabase'te bir proje oluştur.
2. Supabase **SQL Editor** içinde [supabase-setup.sql](supabase-setup.sql) dosyasının tamamını çalıştır. Kurallar; herkese yalnızca onaylı soruları gösterir, yeni soruları `pending` olarak alır ve moderasyonu yalnızca yönetici hesabına açar. Dosyada daha önceki bir kurulum varsa da güncel gönderim kuralını uygulamak için SQL'i yeniden çalıştır.
3. Supabase **Authentication → Users** bölümünden kendin için bir e-posta/şifre hesabı oluştur. Herkese açık kullanıcı kaydını kapalı tut; ziyaretçiler soru göndermek için hesap açmaz.
4. Aynı SQL Editor'de aşağıdaki sorguyu kendi yönetici e-postanla çalıştır:

   ```sql
   insert into public.community_admins (user_id)
   select id from auth.users where email = 'SENIN_EPOSTAN'
   on conflict (user_id) do nothing;
   ```

5. Supabase proje URL'sini ve **publishable key** değerini [backend-config.js](backend-config.js) dosyasındaki örnek değerlerle değiştir.
6. `fps kodu.html`, `admin.html`, `admin.js`, `community-backend.js` ve `backend-config.js` dosyalarını sitenin aynı klasörüne yükle. SQL dosyası Supabase'e çalıştırılır; siteye yüklenmesi gerekmez. Sayfa HTTPS üzerinden açılmalı.
7. Yönetici olarak `https://waqofps.com.tr/admin.html` adresinden giriş yap. Soruları onayla veya reddet. Yanıt yazıp yayımladığında soru cevabıyla birlikte herkese görünür.

`publishable key` tarayıcıda kullanılmak üzere tasarlanmıştır; erişimi veritabanındaki RLS kuralları sınırlar. **Secret key veya service_role anahtarını hiçbir HTML/JS dosyasına koyma.** [Supabase anahtar belgeleri](https://supabase.com/docs/guides/getting-started/api-keys), tarayıcıda publishable key kullanılmasını ve secret key'in yalnızca güvenilir sunucu tarafında tutulmasını açıklar. [RLS belgeleri](https://supabase.com/docs/guides/database/postgres/row-level-security) tablo erişimini politikalarla kısıtlamayı açıklar.

Sorular anonim alınır; form ad, e-posta veya başka bir kişisel bilgi istemez. Daha önceki yerel tarayıcı kayıtları veritabanına otomatik aktarılmaz. Önceden veritabanında bulunan yorum kayıtları otomatik silinmez; yeni form ve yönetim panelinde kullanılmaz.
