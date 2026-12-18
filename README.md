# Şarkı Yaz

Şarkı sözlerini yazarak hem şarkıyı öğrenir hem on parmak hızını geliştirirsin.

**Müzik** ve **on-parmak-klavye** klasörlerine dokunulmaz. Bu ayrı bir uygulama: şarkı arama / çalma + Türkçe Q yazma antrenörü.

## Kural

Müzik çalarken o anki satırı yazarsın.

- Yetişirsen şarkı akar.
- Satırın saniyesine yetişemezsen müzik **sen bitirene kadar durur**, sonra devam eder.
- Erken bitirirsen sıradaki söz gelene kadar beklersin.

Yanlış tuşta imleç ilerlemez (on parmak kuralı). WPM, isabet, seri ve “müzik kaç kez bekledi” canlı görünür.

## Çalıştırma

Müzik uygulaması `3000` portunda kalır. Bu uygulama `3001` kullanır.

```bash
cd sarki-yaz
npm install
npm run dev
```

Tarayıcı: [http://localhost:3001](http://localhost:3001)

## Kullanım

1. Soldan dil / seviye seç veya YouTube’da şarkı ara.
2. Şarkıyı seç; sözler LRCLIB’den (yoksa YouTube Music) gelir.
3. **Başla** — müzik açılır. Giriş bitsin, söyleyen satır gelsin.
4. Satırı yaz. `F2` duraklatır, `Esc` baştan alır.
5. Mac’te klavye düzeni **Türkçe - Q**, Caps Lock kapalı olsun.

İstersen oynatıcıdaki **MP3** ile kendi dosyanı bağla (şarkı indirilmez).

## Ne korundu

- Müzik: YouTube Music arama, dil filtresi, A1–C1, senkron söz, resmi YouTube oynatıcı, yerel MP3.
- On parmak: görsel klavye, parmak renkleri, el rehberi, WPM/CPM/isabet, tuş sesi, Caps Lock ve düzen uyarısı, yanlışta ilerlemez.

## Kısayollar

| Tuş | İş |
|---|---|
| `F2` | Duraklat / devam |
| `Esc` / `Tab` | Baştan |
| İlk tuş yanlışsa | İmleç beklemede kalır |
