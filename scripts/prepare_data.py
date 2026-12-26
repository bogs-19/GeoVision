"""Make a compact static experiment snapshot and extract plotted EuroSAT tiles."""
import csv
import json
from collections import Counter
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'artifacts'


def rows(name):
    with (ART / (name + '.csv')).open() as f:
        yield from csv.DictReader(f)


def numeric(row):
    return {key: float(value) for key, value in row.items() if key}


def main():
    meta = json.loads((ART / "model_metadata.json").read_text())
    classes = json.loads((ART / "class_names.json").read_text())
    assert classes == meta['class_names']
    splits = {k: Counter() for k in meta['dataset_split']}
    for row in rows('split_manifest'):
        assert classes[int(row['label'])] == row['class_name']
        splits[row['split']][row['class_name']] += 1
    for key, counts in splits.items():
        assert counts.total() == meta['dataset_split'][key]['count']
    comparison = {r['']: numeric(r) for r in rows('model_comparison')}
    for key, spec in meta['models'].items():
        spec['summary'] = comparison[spec['model_name']]
        spec['history'] = [numeric(r) for r in rows(key + '_history')]
        spec['report'] = {r['']: numeric(r) for r in rows('classification_report_' + key) if r[''] in classes}
    meta['counts'] = splits
    (ROOT / 'frontend/src/experiment.json').write_text(json.dumps(meta, indent=2) + '\n')
    with Image.open(ART / "sample_images.png") as plot:
        assert plot.size == (3000, 1200)
        for i, name in enumerate(classes):
            x = [76, 668, 1261, 1854, 2447][i % 5]
            y = [147, 686][i // 5]
            tile = plot.crop((x, y, x + 478, y + 478)).convert('RGB')
            tile.resize((256, 256), Image.Resampling.LANCZOS).save(ROOT / 'samples' / (name + '.png'))


if __name__ == '__main__':
    main()
