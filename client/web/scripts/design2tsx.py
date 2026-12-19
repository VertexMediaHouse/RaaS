"""Turn the design exports in docs/designs/*.html into React pages under src/pages/.

The exports are self-unpacking bundles: one board per screen, each a nested bundle
holding static HTML with inline styles. This keeps those styles exactly, drops the
design's own sidebar and top bar (App.tsx draws them) and points links at hash routes.

OVERWRITES the generated files listed in SCREENS. Once a page is wired to the API,
take it out of SCREENS so a re-export does not clobber it.

Run from client/web:  python scripts/design2tsx.py
"""
import base64, gzip, html, json, re, sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
DESIGNS = ROOT / 'docs' / 'designs'
PAGES = Path(__file__).resolve().parents[1] / 'src' / 'pages'

# Design link name (X.dc.html) -> hash route.
ROUTE = {
    'Main': 'dashboard', 'Report': 'monthly-report', 'Modules': 'modules',
    'MktOverview': 'marketing', 'WAHome': 'whatsapp', 'WebHome': 'website', 'Social': 'social',
    'Google': 'google', 'Email': 'email', 'Calls': 'ai-calls', 'Inbox': 'inbox',
    'SalesOverview': 'sales', 'Leads': 'leads', 'Pipeline': 'pipeline', 'Contacts': 'contacts',
    'Meetings': 'meetings', 'Quotes': 'quotes', 'Orders': 'orders', 'Sources': 'lead-sources',
    'Targets': 'targets', 'Tasks': 'tasks', 'Employees': 'hr', 'Attendance': 'attendance',
    'Accounts': 'accounts', 'Invoices': 'invoices', 'Review': 'ca-review', 'Stock': 'inventory',
    'Purchase': 'purchase-orders', 'Events': 'events', 'Requirements': 'requirements',
    'Integrations': 'settings', 'Team': 'team', 'MobileHome': 'mobile', 'MobileAlerts': 'mobile',
}
# Phone frames link to each other; in the web preview they all sit on one page.
MOBILE_ROUTE = {**ROUTE, 'Inbox': 'mobile', 'Modules': 'mobile'}

# (design file, board title) -> (output file, kind). kind: page | bare (no app chrome) | mobile.
SCREENS = {
    ('Marketing', 'Lead journey'): ('marketing/LeadJourney', 'bare'),
    ('Marketing', 'Website · Create with AI'): ('marketing/WebsiteCreate', 'page'),
    ('Marketing', 'Website · Edit'): ('marketing/WebsiteEdit', 'page'),
    ('Marketing', 'Website · Domain'): ('marketing/WebsiteDomain', 'page'),
    ('Marketing', 'Mobile · WhatsApp'): ('mobile/WhatsApp', 'mobile'),
    ('Google marketing', 'Mobile · Google'): ('mobile/Google', 'mobile'),
    ('Mobile app', 'Mobile · Today'): ('mobile/Today', 'mobile'),
    ('Mobile app', 'Mobile · Alerts'): ('mobile/Alerts', 'mobile'),
    ('Sales', 'Sales overview'): ('sales/Overview', 'page'),
    ('Sales', 'Leads'): ('sales/Leads', 'page'),
    # ('Sales', 'Meetings') is hand-written: a working calendar.
    ('Sales', 'Quotes'): ('sales/Quotes', 'page'),
    ('Sales', 'Orders'): ('sales/Orders', 'page'),
    ('Sales', 'Lead sources'): ('sales/LeadSources', 'page'),
    ('Sales', 'Targets'): ('sales/Targets', 'page'),
    ('Accounts', 'Accounts overview'): ('accounts/Overview', 'page'),
    ('Accounts', 'Invoices'): ('accounts/Invoices', 'page'),
    ('Accounts', 'CA review'): ('accounts/CaReview', 'page'),
    ('HR', 'Employees'): ('hr/Employees', 'page'),
    ('HR', 'Attendance and leave'): ('hr/Attendance', 'page'),
    ('Inventory', 'Stock'): ('inventory/Stock', 'page'),
    ('Inventory', 'Purchase orders'): ('inventory/PurchaseOrders', 'page'),
    ('Settings', 'Integrations'): ('settings/Integrations', 'page'),
    ('Settings', 'Team and roles'): ('settings/Team', 'page'),
    ('Events', None): ('Events', 'page'),
    ('Requirements', None): ('Requirements', 'page'),
}
# Buttons the design leaves unlinked: (output file, button text) -> route.
CLICK = {
    ('marketing/Website', 'Forms'): 'website-forms',
    ('marketing/Website', 'Domain'): 'website-domain',
    ('marketing/Website', 'Edit website'): 'website-edit',
    ('marketing/WebsiteForms', 'Back to Website'): 'website',
    ('marketing/WebsiteEdit', 'Back to Website'): 'website',
    ('marketing/WebsiteDomain', 'Back to Website'): 'website',
    ('marketing/WebsiteCreate', 'Build my website'): 'website-edit',
}

VOID = {'input', 'br', 'img', 'hr', 'meta', 'link'}
SKIP = {'helmet', 'script', 'style', 'title', 'head'}
NO_TEXT = {'table', 'thead', 'tbody', 'tfoot', 'tr', 'ul', 'ol', 'dl', 'svg', 'select'}
ATTR = {'class': 'className', 'for': 'htmlFor', 'tabindex': 'tabIndex', 'colspan': 'colSpan',
        'rowspan': 'rowSpan', 'readonly': 'readOnly', 'maxlength': 'maxLength',
        'autocomplete': 'autoComplete', 'checked': 'defaultChecked', 'value': 'defaultValue'}
BOOL = {'defaultChecked', 'disabled', 'open', 'hidden', 'required', 'readOnly', 'multiple', 'autoFocus'}
ID_REFS = {'id', 'for', 'aria-labelledby', 'aria-describedby', 'aria-controls'}
camel = lambda s: re.sub(r'-([a-z])', lambda m: m.group(1).upper(), s)


def unbundle(text):
    """(template html, {uuid: (mime, bytes)}) of a bundle page, or (None, {})."""
    get = lambda t: re.search(r'<script type="__bundler/%s">(.*?)</script>' % t, text, re.S)
    if not get('template'):
        return None, {}
    res = {}
    for k, v in json.loads(get('manifest').group(1)).items():
        b = base64.b64decode(v['data'])
        res[k] = (v['mime'], gzip.decompress(b) if v.get('compressed') else b)
    return json.loads(get('template').group(1)), res


def boards(path):
    """[(board title or None, screen html)] of one design export."""
    tpl, res = unbundle(path.read_text(encoding='utf-8'))
    found = re.findall(r'<h2>(.*?)</h2><iframe src="about:blank#([0-9a-f-]{36})"', tpl)
    if not found:
        return [(None, tpl)]
    out = []
    for title, uid in found:
        inner = res[uid][1].decode('utf-8')
        out.append((html.unescape(title), unbundle(inner)[0] or inner))
    return out


class Node:
    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.parent, self.kids = tag, dict(attrs), parent, []


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = self.cur = Node('#root', {}, None)
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        tag = tag.removeprefix('sc-raw-')
        if self.skip or tag in SKIP:
            self.skip += tag not in VOID
            return
        n = Node(tag, attrs, self.cur)
        self.cur.kids.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_endtag(self, tag):
        tag = tag.removeprefix('sc-raw-')
        if self.skip:
            self.skip -= 1
            return
        n = self.cur
        while n.parent and n.tag != tag:
            n = n.parent
        if n.parent:
            self.cur = n.parent

    def handle_data(self, data):
        if not self.skip:
            self.cur.kids.append(data)


def find(n, pred):
    if isinstance(n, str):
        return None
    if pred(n):
        return n
    for k in n.kids:
        if (hit := find(k, pred)):
            return hit


def text_of(n):
    return n if isinstance(n, str) else ''.join(text_of(k) for k in n.kids if isinstance(k, str) or k.tag != 'svg')


def style_obj(css):
    out = []
    for decl in re.split(r';(?![^(]*\))', css):
        if ':' not in decl:
            continue
        prop, val = (x.strip() for x in decl.split(':', 1))
        if prop == 'font-family' and val != 'inherit':
            continue  # app font everywhere (tokens), not the mock-up's Inter/Bricolage
        key = json.dumps(prop) if prop.startswith('--') else camel(re.sub(r'^-webkit-', 'Webkit-', prop))
        out.append(f'{key}: {json.dumps(val, ensure_ascii=False)}')
    return '{{ ' + ', '.join(out) + ' }}'


class Emit:
    def __init__(self, name, routes):
        self.name, self.routes = name, routes
        self.prefix = re.sub(r'\W', '', name.split('/')[-1]).lower()

    def attrs(self, n):
        out = []
        for k, v in n.attrs.items():
            v = v or ''
            if k == 'style':
                out.append('style=' + style_obj(v))
                continue
            if k.startswith('data-dc') or k == 'data-props':
                continue
            if k in ID_REFS:
                v = ' '.join(f'{self.prefix}-{x}' for x in v.split())
            if k == 'href' and (m := re.fullmatch(r'(\w+)\.dc\.html', v)):
                v = '#/' + self.routes.get(m.group(1), 'dashboard')
            name = ATTR.get(k) or (camel(k[9:]) if k.startswith('sc-camel-') else
                                   k if k.startswith(('aria-', 'data-')) else camel(k))
            if name in BOOL and v in ('', k):
                out.append(name)
            else:
                out.append(f'{name}={json.dumps(v, ensure_ascii=False)}' if '"' in v or '\\' in v else f'{name}="{v}"')
        if n.tag == 'button' and (to := CLICK.get((self.name, text_of(n).strip()))):
            out.append(f'data-go="{to}"')
        return (' ' + ' '.join(out)) if out else ''

    def node(self, n, depth):
        pad = '  ' * depth
        if isinstance(n, str):
            return None
        kids = self.children(n, depth + 1)
        open_ = f'<{n.tag}{self.attrs(n)}'
        if n.tag in VOID or not kids:
            return f'{pad}{open_} />'
        if len(kids) == 1 and '\n' not in kids[0] and len(kids[0]) < 60 and not kids[0].startswith('  '):
            return f'{pad}{open_}>{kids[0]}</{n.tag}>'
        body = '\n'.join(k if k.startswith('  ') else '  ' * (depth + 1) + k for k in kids)
        return f'{pad}{open_}>\n{body}\n{pad}</{n.tag}>'

    def children(self, n, depth):
        out = []
        for k in n.kids:
            if isinstance(k, str):
                if n.tag in NO_TEXT and not k.strip():
                    continue
                t = re.sub(r'\s+', ' ', k)
                if not t.strip():
                    if '\n' in k:
                        continue
                    out.append('{" "}')
                elif t != t.strip() or re.search(r'[{}<>&]', t):
                    out.append('{' + json.dumps(t, ensure_ascii=False) + '}')
                else:
                    out.append(t)
            else:
                out.append(self.node(k, depth))
        return out


def convert(page_html, name, kind):
    tree = Tree()
    tree.feed(page_html)
    routes = MOBILE_ROUTE if kind == 'mobile' else ROUTE
    em = Emit(name, routes)
    if kind == 'page':
        main = find(tree.root, lambda n: n.tag == 'main')
        kids = [k for k in main.kids if not (not isinstance(k, str) and k.tag == 'header')]
        wrap = Node('div', {}, None)
        wrap.kids = kids
        inner = '\n'.join(c for c in em.children(wrap, 3) if c.startswith('  '))
        jsx = f'    <Mock className="dz min-h-0 flex-1 overflow-y-auto">\n{inner}\n    </Mock>'
    else:
        root = find(tree.root, lambda n: n.tag == 'div')
        root.attrs['style'] = re.sub(r'(min-height: 100vh|background: [^;]+|font-family: [^;]+);?\s*', '', root.attrs['style']) \
            if kind == 'bare' else root.attrs['style']
        jsx = f'    <Mock className="dz{" min-h-0 flex-1 overflow-y-auto" if kind == "bare" else ""}">\n{em.node(root, 3)}\n    </Mock>'
    comp = re.sub(r'\W', '', name.split('/')[-1])
    up = '../' * (name.count('/') + 1)
    return (f'// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes\n'
            f'// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.\n'
            f"import {{ Mock }} from '{up}mock';\n\n"
            f'export default function {comp}() {{\n  return (\n{jsx}\n  );\n}}\n')


def main():
    done = set()
    for path in sorted(DESIGNS.glob('*.html')):
        module = path.stem.removeprefix('RaaS dashboard designs - ')
        for title, page in boards(path):
            key = (module, title)
            if key not in SCREENS:
                continue
            name, kind = SCREENS[key]
            out = PAGES / f'{name}.tsx'
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(convert(page, name, kind), encoding='utf-8', newline='\n')
            done.add(key)
            print('wrote', out.relative_to(PAGES.parent.parent))
    missing = set(SCREENS) - done
    if missing:
        sys.exit(f'not found in docs/designs: {sorted(missing, key=str)}')


if __name__ == '__main__':
    main()
