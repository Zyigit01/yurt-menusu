"""
Aylık menü güncelleme betiği.

Kullanım:
    pip install openpyxl
    python guncelle.py Aralik_2026_Yurt_Menusu.xlsx

Excel'i okur ve menu-data.js dosyasını yeniden yazar. Siteye yalnızca bu
dosyayı (ya da tüm site klasörünü) yeniden yüklemek yeterlidir.

Beklenen Excel düzeni (Kasım 2026 dosyasıyla aynı):
  Sayfa "Kahvaltı":     4. satırdan itibaren her gün; A tarih, B gün, C..L ürün/gramaj çiftleri, N enerji
  Sayfa "Akşam Yemeği": 4. satırdan itibaren her gün; A tarih, B gün, C..Q yemek/gramaj/enerji üçlüleri
  Sayfa "Notlar":       3. satırdan itibaren A menü adı, B not metni
Renkli hücreler: kahvaltıda yeşil = yöresel sıcak ürün; akşamda turuncu = hamburger günü,
mavi = balık çıkabilir, pembe = köfte değişebilir.
"""
import datetime, json, os, re, sys
import openpyxl

EXP = [('Şeh. ', 'Şehriyeli '), ('Şehr. ', 'Şehriyeli '), ('Gar. ', 'Garnitürlü '), ('Yeş. ', 'Yeşil '),
       ('beyaz p.', 'beyaz peynir'), ('kaşar p.', 'kaşar peyniri')]
TAG_COLORS = {'00F8CBAD': 'hamburger', '00BDD7EE': 'balik', '00F4B6C2': 'kofte'}
YORESEL_COLOR = '00C6E0B4'
# Listede seçenek sayısıyla eşleşmeyen enerji hücreleri için elle eşleme: (yıl, ay, gün, kategori) -> değerler
FIX = {(2026, 11, 9, 'Pilav / Makarna'): [None, 280], (2026, 11, 22, 'Ana yemek'): [270, 260, None]}


def ex(s):
    if s is None:
        return None
    s = str(s).strip()
    for a, b in EXP:
        s = s.replace(a, b)
    return s


def fill(c):
    return c.fill.fgColor.rgb if c.fill and c.fill.fill_type else None


def day_rows(ws):
    r = 4
    while isinstance(ws.cell(r, 1).value, datetime.datetime):
        yield r
        r += 1


def split_grams(g, n):
    g = (g or '').strip()
    m = re.search(r'\s*(g|ml)$', g)
    unit = m.group(1) if m else 'g'
    core = g[:m.start()] if m else g
    out = []
    for p in (core.split('/') if core else []):
        nums = [int(x) for x in re.findall(r'\d+', p)]
        if len(nums) == 2:
            out.append({'g': f'{max(nums)} {unit}', 'meat': f'{min(nums)} {unit}'})
        elif len(nums) == 1:
            out.append({'g': f'{nums[0]} {unit}'})
        else:
            out.append({})
    if len(out) == 1 and n > 1:
        out = out * n
    return out if len(out) == n else None


def split_kcal(k, n):
    if k is None:
        return None
    try:
        vals = [int(p) for p in str(k).strip().split('/')]
    except ValueError:
        return None
    return vals if len(vals) == n else None


def main(src, dst):
    wb = openpyxl.load_workbook(src)
    kh, ak = wb['Kahvaltı'], wb['Akşam Yemeği']
    breakfast, year, month = {}, None, None
    for r in day_rows(kh):
        date = kh.cell(r, 1).value
        year, month = date.year, date.month
        items = []
        for cat, ci in [('Yumurta', 3), ('Ek ürün', 5), ('Hamur işi', 7), ('Peynir', 9), ('Zeytin', 11)]:
            name = 'Siyah ve yeşil zeytin' if cat == 'Zeytin' else ex(kh.cell(r, ci).value)
            it = {'cat': cat, 'name': name, 'g': ex(kh.cell(r, ci + 1).value)}
            if fill(kh.cell(r, ci)) == YORESEL_COLOR:
                it['yoresel'] = True
            items.append(it)
        breakfast[date.day] = {'wd': kh.cell(r, 2).value, 'items': items, 'kcal': kh.cell(r, 14).value}

    cats = [('Çorba', 3), ('Ana yemek', 6), ('Pilav / Makarna', 9), ('Yanında', 12), ('Ekstra', 15)]
    days = []
    for r in day_rows(ak):
        d = ak.cell(r, 1).value.day
        courses = []
        for cat, ci in cats:
            raw = ak.cell(r, ci).value
            if not raw:
                continue
            name = ex(raw)
            names = [x.strip() for x in name.split(' / ')] if ' / ' in name else [name]
            if len(names) == 1 and ' veya ' in name:
                names = [x.strip() for x in name.split(' veya ')]
            opts = []
            for nm in names:
                o = {}
                m = re.match(r'^(.*?)\s*\((.*)\)$', nm)
                if m:
                    nm, o['note'] = m.group(1), m.group(2)
                if ' + ' in nm:
                    head, *rest = nm.split(' + ')
                    if all(x[:1].islower() for x in rest):
                        nm, o['with'] = head, ', '.join(rest)
                o['name'] = nm
                opts.append(o)
            gs = split_grams(ak.cell(r, ci + 1).value, len(opts))
            if gs:
                for o, gg in zip(opts, gs):
                    o.update(gg)
            ks = FIX.get((year, month, d, cat)) or split_kcal(ak.cell(r, ci + 2).value, len(opts))
            if ks:
                for o, k in zip(opts, ks):
                    if k is not None:
                        o['kcal'] = k
            courses.append({'cat': cat, 'opts': opts})
        b = breakfast[d]
        days.append({'d': d, 'wd': b['wd'], 'k': {'items': b['items'], 'kcal': b['kcal']},
                     'a': {'courses': courses, 'tag': TAG_COLORS.get(fill(ak.cell(r, 6)))}})

    notes = []
    if 'Notlar' in wb.sheetnames:
        for m, t in wb['Notlar'].iter_rows(min_row=3, max_col=2, values_only=True):
            if m and t and not str(t).startswith('Kaynak'):
                notes.append({'m': m, 't': t})

    data = {'y': year, 'm': month, 'days': days, 'notes': notes}
    with open(dst, 'w', encoding='utf-8') as f:
        f.write('window.MENU = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';\n')
    print(f'{len(days)} gün yazıldı -> {dst} ({month:02d}/{year})')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit('Kullanım: python guncelle.py MENU.xlsx')
    here = os.path.dirname(os.path.abspath(__file__))
    main(sys.argv[1], os.path.join(here, 'menu-data.js'))
