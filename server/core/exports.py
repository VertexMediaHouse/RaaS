import csv
import io


def _safe(value):
    """Spreadsheets run cells starting with = + - @ as formulas, and names can come from public forms: quote them."""
    if isinstance(value, str) and value[:1] in ("=", "+", "-", "@", "\t", "\r"):
        try:
            float(value)
        except ValueError:
            return "'" + value
    return value


def csv_text(header, rows):
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow([_safe(h) for h in header])
    w.writerows([_safe(v) for v in row] for row in rows)
    return buf.getvalue()


def rupees(paise):
    return f"{'-' if paise < 0 else ''}{abs(paise) // 100}.{abs(paise) % 100:02d}"
