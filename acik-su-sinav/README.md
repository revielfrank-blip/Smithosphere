# Açık Su Yüzme Kuralları – Notlar ve Sınav

TYF *Açık Su Yüzme Kuralları* (Şubat 2026) için çalışma sitesi.

- **Notlar:** 13 bölüm halinde kısa özet, hızlı sayılar tablosu, arama, yazdır/PDF.
- **Test:** 228 soruluk banka. Bölüm seçimi, soru sayısı, çalışma modu (anında cevap + kural referansı) veya süreli sınav modu (soru başı 1 dk, net hesabı).
- **Yanlışlarım:** son cevabı yanlış olan sorular birikir, tekrar çözülebilir.
- İlerleme tarayıcıda (localStorage) saklanır; sunucu veya veritabanı gerekmez.

## Yayınlama

Tamamen statik. Bu klasördeki 4 dosyayı (`index.html`, `style.css`, `data.js`, `app.js`) herhangi bir hostingin `public_html` klasörüne yüklemen yeterli (Hostinger, Netlify, GitHub Pages, Vercel…).

## Soru ekleme

`data.js` içindeki `QUESTIONS` dizisine ekle. Doğru cevap her zaman `o` dizisinin **ilk** elemanıdır; site şıkları her testte karıştırır.

```js
{ c: "c4", q: "Soru metni?", o: ["Doğru", "Yanlış 1", "Yanlış 2", "Yanlış 3"], e: "Açıklama.", r: "OWS 4.5.1" }
```
