#!/usr/bin/env python3
"""Reproduire les trois originaux SF4.4, sans entrée tierce ni dépendance.

Outil mainteneur, jamais requis au build du Site Template. Les métadonnées et
checksums versionnés doivent être revus explicitement si les octets changent.
"""
from pathlib import Path
import struct
import zlib

DAM = Path(__file__).resolve().parents[1] / "reference-project/site/src/main/content/jcr_root/content/dam/reference-site"


def png_chunk(name, data):
    return struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))


def logo():
    # Motif géométrique neutre, sans texte, deux losanges et espace négatif.
    rows = []
    for y in range(512):
        row = bytearray([0])
        for x in range(512):
            d = abs(x - 256) + abs(y - 256)
            filled = 105 <= d <= 215 or abs(x - 256) + abs(y - 256) <= 55
            row.extend((50, 50, 50, 255) if filled else (0, 0, 0, 0))
        rows.append(row)
    return (b"\x89PNG\r\n\x1a\n" +
            png_chunk(b"IHDR", struct.pack(">IIBBBBB", 512, 512, 8, 6, 0, 0, 0)) +
            png_chunk(b"IDAT", zlib.compress(b"".join(rows), 9)) +
            png_chunk(b"IEND", b""))


def stream(data):
    return b"<< /Length " + str(len(data)).encode() + b" >>\nstream\n" + data + b"\nendstream"


def pdf(locale, title, paragraphs):
    # PDF 1.7 à une page, texte réel (WinAnsi + ToUnicode), ordre de lecture
    # explicite Document/H1/P/P, aucune image, aucun lien ou formulaire.
    texts = [title, *paragraphs]
    lines = []
    for i, text in enumerate(texts):
        role = "H1" if i == 0 else "P"
        size, y = (24, 720) if i == 0 else (13, 670 - 36 * (i - 1))
        lines.append(f"/{role} << /MCID {i} >> BDC\nBT /F1 {size} Tf 1 0 0 1 60 {y} Tm <{text.encode('cp1252').hex()}> Tj ET\nEMC")
    content = "\n".join(lines).encode()
    mapping = sorted({b for text in texts for b in text.encode("cp1252")})
    cmap = ("/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n"
            "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n"
            "/CMapName /ReferenceUnicode def\n/CMapType 2 def\n"
            "1 begincodespacerange\n<00> <FF>\nendcodespacerange\n"
            f"{len(mapping)} beginbfchar\n" +
            "\n".join(f"<{b:02X}> <{ord(bytes([b]).decode('cp1252')):04X}>" for b in mapping) +
            "\nendbfchar\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend").encode()
    title_hex = "FEFF" + title.encode("utf-16-be").hex().upper()
    objects = [
        f"<< /Type /Catalog /Pages 2 0 R /Lang ({locale}) /MarkInfo << /Marked true >> /StructTreeRoot 7 0 R /ViewerPreferences << /DisplayDocTitle true >> >>".encode(),
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R /StructParents 0 /Tabs /S >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding /ToUnicode 6 0 R >>",
        stream(content),
        stream(cmap),
        b"<< /Type /StructTreeRoot /K [8 0 R] /ParentTree 12 0 R /ParentTreeNextKey 1 >>",
        b"<< /Type /StructElem /S /Document /P 7 0 R /K [9 0 R 10 0 R 11 0 R] >>",
        b"<< /Type /StructElem /S /H1 /P 8 0 R /Pg 3 0 R /K 0 >>",
        b"<< /Type /StructElem /S /P /P 8 0 R /Pg 3 0 R /K 1 >>",
        b"<< /Type /StructElem /S /P /P 8 0 R /Pg 3 0 R /K 2 >>",
        b"<< /Nums [0 [9 0 R 10 0 R 11 0 R]] >>",
        f"<< /Title <{title_hex}> /Author (Reference Site project) >>".encode(),
    ]
    output = bytearray(b"%PDF-1.7\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for i, obj in enumerate(objects, 1):
        offsets.append(len(output))
        output.extend(f"{i} 0 obj\n".encode() + obj + b"\nendobj\n")
    xref = len(output)
    output.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode())
    for off in offsets[1:]:
        output.extend(f"{off:010d} 00000 n \n".encode())
    output.extend(f"trailer\n<< /Size {len(offsets)} /Root 1 0 R /Info 13 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
    return bytes(output)


def main():
    originals = {
        "brand/logo.png": logo(),
        "documents/en/sample.pdf": pdf("en-CA", "Sample document", [
            "This one-page document is an editable content example.",
            "Replace it with your own accessible editorial document.",
        ]),
        "documents/fr/sample.pdf": pdf("fr-CA", "Exemple de document", [
            "Ce document d’une page illustre un contenu éditorial.",
            "Remplacez-le par votre propre document accessible.",
        ]),
    }
    for relative, data in originals.items():
        path = DAM / relative / "_jcr_content/renditions/original"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)


if __name__ == "__main__":
    main()
