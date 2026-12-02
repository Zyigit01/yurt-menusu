# Yurt Menüsü

Yurdun aylık kahvaltı ve akşam yemeği menüsü. Resmî bir site değildir.

Özellikler: günlük görünüm, ay takvimi, yemek arama, favori yemekler (☆, yalnızca cihazda tutulur),
günün menüsünü paylaşma/kopyalama, açık/koyu tema, internetsiz çalışma ve ana ekrana ekleme.

Her ay güncelleme: `python guncelle.py MENU.xlsx` → `menu-data.js` yeniden yazılır.
Ardından `sw.js` içindeki `CACHE` adını yeni aya göre değiştir, commit + push.
