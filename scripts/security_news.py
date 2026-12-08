"""Collect public RSS/Atom metadata for the static site."""
import json
import re
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html import unescape
from pathlib import Path
from zoneinfo import ZoneInfo
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

SOURCES = [
    ('Daily Launch', 'Lançamentos e tecnologia', 'https://dailylaunch.org/rss.xml'),
    ('PortSwigger', 'Pesquisa e exploração', 'https://portswigger.net/research/rss'),
    ('Project Zero', 'Pesquisa e exploração', 'https://googleprojectzero.blogspot.com/feeds/posts/default'),
    ('Trail of Bits', 'Segurança de software', 'https://blog.trailofbits.com/feed/'),
    ('Kali Linux', 'Ferramentas de pentest', 'https://www.kali.org/rss.xml'),
    ('watchTowr Labs', 'Pesquisa e exploração', 'https://labs.watchtowr.com/rss/'),
    ('Assetnote / Searchlight Cyber', 'Pesquisa e exploração', 'https://www.slcyber.io/research/feed/'),
]
DOMAINS = {"Daily Launch":["dailylaunch.org"],"PortSwigger":["portswigger.net"],"Project Zero":["projectzero.google","googleprojectzero.blogspot.com"],"Trail of Bits":["blog.trailofbits.com"],"Kali Linux":["www.kali.org"],"watchTowr Labs":["labs.watchtowr.com"],"Assetnote / Searchlight Cyber":["www.slcyber.io"]}
def allowed(url, hosts):
    try:
        u = urlsplit(url)
        return (not any(ord(c) < 33 or ord(c) == 127 or c == chr(92) for c in url)
                and u.scheme == 'https' and u.hostname in hosts
                and u.username is None and u.password is None and u.port in (None, 443))
    except (ValueError, TypeError, AttributeError):
        return False

class SafeRedirect(HTTPRedirectHandler):
    def __init__(self, hosts):
        self.hosts = hosts
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not allowed(newurl, self.hosts):
            raise ValueError('Blocked feed redirect')
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def clean(s):
    return ' '.join(unescape(re.sub(r'<[^>]*>', ' ', s or '')).split())
def date(s):
    try:
        try:
            d = datetime.fromisoformat(s.replace('Z', '+00:00'))
        except ValueError:
            d = parsedate_to_datetime(s)
        return d.replace(tzinfo=d.tzinfo or timezone.utc).astimezone(timezone.utc).isoformat()
    except (ValueError, TypeError, OverflowError):
        return ''
def collect(url, source):
    with build_opener(SafeRedirect(DOMAINS[source])).open(Request(url, headers={'User-Agent': 'MarcelLabs RSS reader/1.0'}), timeout=15) as r:
        data = r.read(2_000_001)
    if len(data)>2_000_000 or b'<!DOCTYPE' in data.upper() or b'<!ENTITY' in data.upper():
        raise ValueError('Invalid feed')
    root = ET.fromstring(data)
    for el in root.iter():
        el.tag = el.tag.rsplit('}', 1)[-1]
    for e in (root.findall('.//item') or root.findall('.//entry'))[:40]:
        link = next((l.get('href') or l.text for l in e.findall('link') if l.get('rel', 'alternate') == 'alternate'), '') or ''
        title = clean(e.findtext('title'))
        if not allowed(link, DOMAINS[source]) or not title:
            continue
        yield dict(title=title[:300], url=link, summary=clean(e.findtext('description') or e.findtext('summary'))[:350], date=date(e.findtext('pubDate') or e.findtext('published') or e.findtext('updated') or ''))
def main():
    root = Path(__file__).resolve().parent.parent
    archive = root / 'seguranca' / 'historico'
    items, failed = {}, []
    for file in sorted(archive.glob('*/*/*.json')):
        for item in json.loads(file.read_text(encoding='utf-8')):
            items[item['url']] = item
    if (archive / 'undated.json').exists():
        for item in json.loads((archive / 'undated.json').read_text(encoding='utf-8')):
            items[item['url']] = item
    for source, category, url in SOURCES:
        try:
            entries = list(collect(url, source))
            if not entries:
                raise ValueError('Empty feed')
            for item in entries:
                items.setdefault(item['url'], dict(item, source=source, category=category))
        except Exception as exc:
            print(f'Feed unavailable: {source}: {exc}')
            failed.append(source)
    blocked = [url for url, item in items.items() if not allowed(url, DOMAINS.get(item.get('source'), []))]
    for url in blocked:
        del items[url]
    if blocked:
        print(f'::warning::Blocked {len(blocked)} archived links outside allowlist')
    groups = {}
    for item in items.values():
        day = datetime.fromisoformat(item['date']).astimezone(ZoneInfo('America/Sao_Paulo')).date().isoformat() if item['date'] else 'sem-data'
        item['day'] = day
        if day != 'sem-data':
            groups.setdefault(day, []).append(item)
    for file in archive.glob('*/*/*.json'):
        if '-'.join(file.relative_to(archive).with_suffix('').parts) not in groups:
            file.unlink()
    for day, entries in groups.items():
        y, m, d = day.split('-')
        file = archive / y / m / (d + '.json')
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(json.dumps(sorted(entries, key=lambda x: x['date'], reverse=True), ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    undated = archive / 'undated.json'
    undated.parent.mkdir(parents=True, exist_ok=True)
    undated.write_text(json.dumps([x for x in items.values() if x['day']=='sem-data'], ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    out = root / 'seguranca' / 'news.json'
    out.write_text(json.dumps(dict(updated=datetime.now(timezone.utc).isoformat(), failed=failed, items=sorted(items.values(), key=lambda x:x['date'], reverse=True)), ensure_ascii=False), encoding='utf-8')
    print(f'Indexed {len(items)} publications across {len(groups)} dates')
    if not items:
        raise RuntimeError('Empty publication index; refusing to deploy')
if __name__ == '__main__':
    main()
