#!/usr/bin/env python3
"""Builds the translated copies of the Q-SHIELD Lab website.

    python3 _i18n/build.py

The English pages in the repository root are the originals: edit those by hand.
This script reads them, swaps in the translations from _i18n/lang/*.json and writes
bn/, zh/, ar/ ... It also refreshes the language menu in the English pages and sitemap.xml.
Never edit files inside the language folders: they are overwritten.

English text without a translation stays in English and is listed at the end of the run.
Requires: pip install beautifulsoup4
"""
import os, re, json, html, datetime, subprocess
from bs4 import BeautifulSoup, NavigableString, Comment
from segments import *

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
BASE = 'https://jobair-hossain.github.io/Q-Shield-Lab/'
PAGES = ['index', 'research', 'awards', 'publications', 'team', 'join', 'resources', 'events', 'teaching', 'contact']
# code: (name in its own language, short label, html lang, og locale, extra web font)
LANGS = {
    'en': ('English', 'EN', 'en', 'en_US', ''),
    'bn': ('বাংলা', 'বাং', 'bn', 'bn_BD', 'Noto+Sans+Bengali:wght@400;500;600;700'),
    'zh': ('中文', '中文', 'zh-Hans', 'zh_CN', ''),
    'ar': ('العربية', 'ع', 'ar', 'ar_AR', 'Noto+Sans+Arabic:wght@400;500;600;700'),
    'hi': ('हिन्दी', 'हिं', 'hi', 'hi_IN', 'Noto+Sans+Devanagari:wght@400;500;600;700'),
    'es': ('Español', 'ES', 'es', 'es_ES', ''),
    'fr': ('Français', 'FR', 'fr', 'fr_FR', ''),
    'pt': ('Português', 'PT', 'pt', 'pt_BR', ''),
    'ru': ('Русский', 'RU', 'ru', 'ru_RU', ''),
}
LANGS = {c: v for c, v in LANGS.items() if c == 'en' or os.path.exists(f'{ROOT}/_i18n/lang/{c}.json')}
AWARDS = {'Best Paper Award': '@x12', 'Special Paper Award': '@x13', 'Best Paper Award Nominee': '@x14', 'Best Poster Award': '@x15'}
JS_KEYS = {'pubs': '@x1', 'photo': '@x2', 'showPhoto': '@x3', 'play': '@x4', 'light': '@x5', 'dark': '@x6', 'toLight': '@x7',
           'menu': '@x8', 'closeMenu': '@x9', 'pages': '@x10', 'toDark': 'Switch to dark mode', 'pause': 'Pause slideshow'}
GLOBE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.7 3.9 5.7 3.9 9s-1.3 6.3-3.9 9c-2.6-2.7-3.9-5.7-3.9-9S9.4 5.7 12 3z"/></svg>'
KEEP = set(json.load(open(f'{ROOT}/_i18n/catalogue.json'))['keep'])
missing = {}

def url(code, page): return BASE + ('' if code == 'en' else code + '/') + ('' if page == 'index' else page + '.html')
def href(frm, to, page): return ('' if frm == 'en' else '../') + ('' if to == 'en' else to + '/') + page + '.html'

def menu(code, page, label):
    items = ''.join(
        f'<a href="{href(code, c, page)}" lang="{v[2]}" hreflang="{v[2]}"{" dir=rtl" if c == "ar" else ""}{" aria-current=true" if c == code else ""}>{v[0]}</a>'
        for c, v in LANGS.items())
    return (f'<details class="lang" translate="no"><summary aria-label="{label}: {LANGS[code][0]}" title="{label}">{GLOBE}<span>{LANGS[code][1]}</span></summary>'
            f'<div class="lang-menu">{items}</div></details>')

def alternates(page):
    out = [f'<link rel="alternate" hreflang="{v[2]}" href="{url(c, page)}">' for c, v in LANGS.items()]
    return '\n'.join(out + [f'<link rel="alternate" hreflang="x-default" href="{url("en", page)}">'])

def between(src, name, content, anchor, after):
    """Insert or refresh a generated block in a hand-written page."""
    block = f'<!-- i18n:{name} -->{content}<!-- /i18n:{name} -->'
    pat = re.compile(rf'(?s)<!-- i18n:{name} -->.*?<!-- /i18n:{name} -->')
    if pat.search(src): return pat.sub(lambda m: block, src)
    assert src.count(anchor) == 1, (name, anchor)
    return src.replace(anchor, anchor + block if after else block + '\n      ' + anchor)

def translate(code, tr, page, src):
    rtl = code == 'ar'
    soup = BeautifulSoup(src, 'html.parser')
    for c in soup.find_all(string=lambda s: isinstance(s, Comment)): c.extract()
    def t(s):
        """Translation of a segment, or None to keep the English."""
        s = norm(s)
        pre, core, suf = peel(s)
        if s in tr: return tr[s]
        if core in tr: core = tr[core]
        elif core in KEEP or not LETTER.search(re.sub(r'<[^>]+>', '', core)): return None
        else: missing.setdefault(code, set()).add(core); return None
        if suf == ' | Q-SHIELD Lab': return core + suf
        if rtl: suf = suf.replace('→', '←').replace('↗', '↖')
        # markers inside the core keep their own numbers; prefix/suffix markers were numbered with them
        return pre + core + suf
    title = t(soup.title.get_text()) or soup.title.get_text()
    soup.title.string = title
    desc = soup.find('meta', {'name': 'description'}); d = t(desc['content']) or desc['content']
    for sel, val in [({'name': 'description'}, d), ({'property': 'og:title'}, title), ({'property': 'og:description'}, d),
                     ({'property': 'og:url'}, url(code, page)), ({'name': 'twitter:title'}, title), ({'name': 'twitter:description'}, d)]:
        m = soup.find('meta', sel)
        if m: m['content'] = val
    soup.find('link', rel='canonical')['href'] = url(code, page)
    for s in soup.find_all('script', type='application/ld+json'): s.decompose()
    og = soup.new_tag('meta', attrs={'property': 'og:locale', 'content': LANGS[code][3]}); soup.head.append(og)
    if LANGS[code][4]:
        soup.head.append(soup.new_tag('link', rel='stylesheet', href=f'https://fonts.googleapis.com/css2?family={LANGS[code][4]}&display=swap'))
    js = soup.new_tag('script'); js.string = 'window.QS_I18N=' + json.dumps({k: tr[v] for k, v in JS_KEYS.items()}, ensure_ascii=False); soup.head.append(js)

    def english(el):
        """Kept in English: tag it, and isolate it inside right-to-left text."""
        if isinstance(el, NavigableString): return
        for n in el.find_all(string=True):
            if norm(str(n)) in AWARDS:
                a = soup.new_tag('span', lang=LANGS[code][2]); a.string = tr[AWARDS[norm(str(n))]]; n.replace_with(a)
        if not rtl: el['lang'] = 'en'; return
        w = soup.new_tag('bdi', lang='en', dir='ltr')
        for c in list(el.contents): w.append(c.extract())
        el.append(w)
    for b in blocks(soup.body):
        if isinstance(b, NavigableString):
            v = t(str(b))
            if v: b.replace_with(re.sub(r'^\s*', lambda m: m[0], str(b)[:len(str(b)) - len(str(b).lstrip())]) + v + ' ')
            continue
        s, tags = encode(b); v = t(s)
        if v is None:
            if LETTER.search(b.get_text()): english(b)
        else: decode(soup, b, v, tags)
    for el in soup.body.find_all(True):
        if el.find_parent('svg') or el.find_parent('details', class_='lang') or el.get('translate') == 'no': continue
        for a in ATTRS:
            if el.get(a):
                v = t(el[a])
                if v: el[a] = v
    # language menu, notice, and links that now start one folder deeper
    old = soup.find('details', class_='lang'); old.replace_with(BeautifulSoup(menu(code, page, tr['@x11']), 'html.parser'))
    note = tr['@x16'].replace('<1>', f'<a href="../{page}.html" hreflang="en">').replace('</1>', '</a>')
    soup.find('footer', class_='site-footer').append(BeautifulSoup(f'<span class="i18n-note">{note}</span>', 'html.parser'))
    for el in soup.find_all(True):
        for a in ('href', 'src', 'poster', 'data-src'):
            v = el.get(a)
            if v and re.match(r'(assets|Quantum-AI-Seminar-2026)/', v): el[a] = '../' + v
        if 'srcset' in el.attrs: el['srcset'] = re.sub(r'(^|,\s*)assets/', r'\1../assets/', el['srcset'])
        if 'style' in el.attrs: el['style'] = re.sub(r'url\(([\'"]?)assets/', r'url(\1../assets/', el['style'])
    soup.html['lang'] = LANGS[code][2]
    if rtl: soup.html['dir'] = 'rtl'
    out = str(soup)
    out = re.sub(r'(<h1.*?</h1>)', lambda m: re.sub(r'(?<![\w"])Q-SHIELD', '<span style="white-space:nowrap">Q-SHIELD</span>', m[1]), out, flags=re.S)
    return re.sub(r'\n\s*\n+', '\n', out)

def main():
    os.chdir(ROOT)
    sources = {}
    for p in PAGES:
        src = open(p + '.html', encoding='utf-8').read()
        new = between(src, 'menu', menu('en', p, 'Language'), '<button class="theme-toggle"', False)
        canon = re.search(r'<link rel="canonical"[^>]*>', new)[0]
        new = between(new, 'alternates', '\n' + alternates(p) + '\n', canon, True)
        if new != src: open(p + '.html', 'w', encoding='utf-8').write(new)
        sources[p] = new
    for code in LANGS:
        if code == 'en': continue
        tr = json.load(open(f'_i18n/lang/{code}.json', encoding='utf-8')); os.makedirs(code, exist_ok=True)
        for p in PAGES: open(f'{code}/{p}.html', 'w', encoding='utf-8').write(translate(code, tr, p, sources[p]))
    today = datetime.date.today().isoformat()
    rows = []
    for p in PAGES:
        alt = ''.join(f'<xhtml:link rel="alternate" hreflang="{v[2]}" href="{url(c, p)}"/>' for c, v in LANGS.items())
        rows += [f'<url><loc>{url(c, p)}</loc><lastmod>{today}</lastmod>{alt}</url>' for c in LANGS]
    rows.append(f'<url><loc>{BASE}Quantum-AI-Seminar-2026/</loc><lastmod>{today}</lastmod></url>')
    open('sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + '\n'.join(rows) + '\n</urlset>\n')
    print(len(LANGS), 'languages,', len(LANGS) * len(PAGES), 'pages')
    for c, m in missing.items():
        print(f'\n{c}: {len(m)} text(s) still in English')
        for s in sorted(m): print('   ', s[:110])
if __name__ == '__main__': main()
