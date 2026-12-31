"""Renders the game's pictures: `python3 make.py` for all, or name some, such as `python3 make.py cars:banger props:cone`.

Needs Python 3.13 with bpy, numpy, scipy, scikit-image and pillow. Only for drawing: none of it ships with the game.
A + after the script, such as cars+:banger, makes the large parts for the garage.
QUICK=1 gives rough drafts. JOBS sets how many render at once."""
import os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
def names(m): return subprocess.run([sys.executable, '-c', f'import sys; sys.argv = [""]; import {m}; print(*{m}.ALL)'], cwd=HERE, capture_output=True, text=True, check=True).stdout.split('\n')[-2].split()
def jobs():
    for t in ('country', 'snow', 'moon', 'desert', 'volcano'):
        for i in ('sky', 1, 2, 3, 4): yield f'scenery:{t}_{i}'
        yield f'ground:{t}-ground'; yield f'ground:{t}-bank'; yield f'ground:{t}-gully'
    yield 'scenery:clouds'
    for n in ('banger', 'trolley', 'bathtub', 'icecream', 'roadster', 'shark', 'evader'): yield f'pedals:{n}'; yield f'cars:{n}'; yield f'cars+:{n}'
    for n in ('hotrod', 'jet', 'monster', 'armoured', 'rocket', 'golden'): yield f'pedals:{n}'; yield f'dream:{n}'; yield f'dream+:{n}'
    for n in ('truck', 'van', 'frank', 'bubble', 'skipper'): yield f'remade:{n}'; yield f'remade+:{n}'; yield f'pedals:{n}'
    yield 'cars:cruiser'; yield 'fleet:mortgage'; yield 'fleet:flightrisk'
    for t in ('rooftops', 'seabed', 'kitchen', 'funfair'):
        for i in ('sky', 1, 2, 3, 4, 'ground', 'bank'): yield f'worlds:{t}_{i}'
    for n in names('menu'): yield f'menu:{n}'
    for n in names('loot'): yield f'loot:{n}'
    for n in names('gadgets'): yield f'gadgets:{n}'
    for n in ('torso', 'head', 'panic', 'helmet', 'limbs', 'girl', 'beanie', 'cowboy', 'cone', 'crown', 'duck'): yield f'driver:{n}'; yield f'driver+:{n}'
    for n in names('props'): yield f'props:{n}'
    for n in ('planks', 'seesaw', 'rollers', 'crates', 'rocks', 'chips', 'signs'): yield f'hazards:{n}'
    for n in ('fuel', 'coin', 'logo', 'dial', 'part_engine', 'part_suspension', 'part_tyres'): yield f'items:{n}'
def run(job):
    script, name = job.split(':'); env = {**os.environ, **({'BIG': '1'} if script.endswith('+') else {})}; r = subprocess.run([sys.executable, script.strip('+') + '.py', name], cwd=HERE, env=env, capture_output=True, text=True); ok = r.returncode == 0 and 'Traceback' not in r.stderr
    print('ok  ' if ok else 'FAIL', job, '' if ok else r.stderr[-600:], flush=True); return ok
if __name__ == '__main__':
    asked = [a for a in sys.argv[1:] if ':' in a]; todo = asked or ([] if sys.argv[1:] else list(jobs()))
    with ThreadPoolExecutor(int(os.environ.get('JOBS', 2))) as pool: good = all(list(pool.map(run, todo)))
    if good: good = subprocess.run([sys.executable, 'items.py', 'cards', 'postcards', 'bigs', 'icons', 'index'] if not sys.argv[1:] else [sys.executable, 'items.py', *([a for a in sys.argv[1:] if ':' not in a] or ['index'])], cwd=HERE).returncode == 0
    sys.exit(0 if good else 1)
