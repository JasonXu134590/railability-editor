"""Convert GTFS zip, ordered station CSV or RMP reference JSON into AI network input."""
import argparse
import csv
import io
import json
import zipfile
from collections import defaultdict, Counter
from pathlib import Path


def routes(rows):
    lines = defaultdict(list)
    for row in rows:
        name = row['station'].strip()
        if not name:
            raise ValueError('Blank station')
        stop = {'name': name, 'geo': [float(row['longitude']), float(row['latitude'])]}
        if row.get('secondaryName'):
            stop['secondaryName'] = row['secondaryName']
        lines[row['line']].append((int(row['sequence']), stop))
    for name, items in lines.items():
        yield {'name': name, 'stations': [s for _, s in sorted(items, key=lambda t: t[0])]}


def gtfs(source):
    with zipfile.ZipFile(source) as archive:
        def read(table):
            with archive.open(table + '.txt') as file:
                yield from csv.DictReader(io.TextIOWrapper(file, encoding='utf-8-sig'))
        stops = {s['stop_id']: s for s in read('stops')}
        trips = {t['trip_id']: t['route_id'] for t in read('trips')}
        patterns = defaultdict(list)
        for t in read('stop_times'):
            patterns[t['trip_id']].append((int(t['stop_sequence']), t['stop_id']))
        by_route = defaultdict(Counter)
        for trip, items in patterns.items():
            by_route[trips[trip]][tuple(s for _, s in sorted(items))] += 1
        for r in read('routes'):
            variants = by_route[r['route_id']]
            if not variants:
                continue
            # One representative direction per route. Never splice incompatible branches.
            pattern = max(variants, key=lambda v: (len(v), variants[v]))
            name = r.get('route_short_name') or r.get('route_long_name') or r['route_id']
            for i, key in enumerate(pattern):
                stop = stops[key]
                parent = stops.get(stop.get('parent_station'))
                if parent and parent.get('stop_lon') and parent.get('stop_lat'):
                    stop = parent
                yield dict(line=name, sequence=i, station=stop['stop_name'],
                           longitude=stop['stop_lon'], latitude=stop['stop_lat'])


def rmp(source):
    graph = json.loads(source.read_text(encoding='utf-8'))['graph']
    nodes = {n['key']: n['attributes'] for n in graph['nodes']}
    groups = defaultdict(list)
    for edge in graph['edges']:
        a = edge['attributes']
        style = a.get(a.get('style'), {})
        color = style.get('color') or style.get('colorBackground')
        if isinstance(color, list) and len(color) >= 3 and a.get('visible', True):
            groups[tuple(color[1:3])].append((edge['source'], edge['target']))
    for (name, color), edges in groups.items():
        adj = defaultdict(set)
        for a, b in edges:
            adj[a].add(b)
            adj[b].add(a)
        part = 0
        while any(adj.values()):
            start = next((k for k, ns in adj.items() if len(ns) == 1),
                         next(k for k, ns in adj.items() if ns))
            key = start
            stations = []
            while True:
                data = nodes[key]
                names = data.get(data.get('type'), {}).get('names') or []
                if names and names[0].strip():
                    stations.append(dict(name=names[0].strip(), anchor=[data['x']*10, data['y']*10],
                                         secondaryName=names[1].strip() if len(names)>1 else ''))
                if not adj[key]:
                    break
                other = min(adj[key])
                adj[key].discard(other)
                adj[other].discard(key)
                key = other
            if len(stations)>1:
                part += 1
                yield dict(name=name if part==1 else f'{name}-{part}', color=color, stations=stations)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--line', action='append', help='Keep only these route names')
    args = parser.parse_args()
    path = args.source
    if path.suffix.lower() == '.zip':
        result = list(routes(gtfs(path)))
    elif path.suffix.lower() == '.json':
        result = list(rmp(path))
    else:
        with path.open(encoding='utf-8-sig', newline='') as file:
            result = list(routes(csv.DictReader(file)))
    selected = [l for l in result if not args.line or l['name'] in args.line]
    if not selected:
        parser.error('No matching lines')
    print(json.dumps({'lines': selected}, ensure_ascii=False))
