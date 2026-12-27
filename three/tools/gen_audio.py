"""Makes public/assets/audio/ from the Sonniss GameAudioGDC 2026 bundle (royalty free for use in
games, but not to be passed on as raw recordings, so the originals stay out of this repository).

    pip install numpy scipy soundfile        (and ffmpeg)
    python3 tools/gen_audio.py "<folder with the recordings>" [names...]

Every sound is cut, layered and levelled from the recordings named in SRC. Loops are written with
PAD seconds of themselves before and after: MP3 decoders shift the start by a few milliseconds, and
with the extra sound around it the loop points (PAD .. PAD + length) fit whatever the shift.
"""
import json
import subprocess
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfiltfilt

SR = 44100
PAD = 0.12
HERE = Path(__file__).resolve().parent.parent
OUT = HERE / 'public/assets/audio'
ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE

# short name -> the recording it comes from (a file name pattern, unique in the folder)
SRC = {
    # blows
    'swing': 'SWSH_*', 'cuts': 'WEAPSwrd_*', 'scrape': 'METLFric_*', 'clash': 'METLImpt_METAL SWING*', 'tap': 'METLImpt_Metal Old*', 'thud': 'DSGNImpt_Metal*', 'shield': 'WEAPArmr_*', 'stick': 'WEAPBlnt_*', 'punch': 'FGHTImpt_*',
    'gore': 'GORESplt_*', 'splat': 'WOODImpt_*', 'scratch': 'GOREMisc_*', 'meat': 'ANMLRept_Dinosaur Eating*', 'egg': 'ANMLRept_Dinosaur Egg*',
    # spells
    'fire': 'FIREBurn_*', 'firewhoosh': 'FIREWhsh_*', 'campfire': '42 Campfire*', 'blast': 'EXPLDsgn_*', 'debris': 'Woosh Debris*', 'thunder': 'THUN_*', 'arc': 'ELECArc_ArcDesign15*', 'arcup': 'ELECArc_ArcPower*', 'elec': 'ELECMisc_*',
    'freeze': 'ICEBrk_*', 'ice': 'ice, crack*', 'crush': 'ice, block*', 'glass': 'GLASMvmt_*', 'rush': 'WINDDsgn_*', 'holy': 'MAGAngl_*', 'spark': 'GAMEMisc_*', 'evil': 'magic, action*', 'drone': 'magic, drone*', 'astonish': 'magic, energy flow, aston*', 'astral': 'magic, energy flow, astral*', 'splash': 'WATRMisc_*',
    # throats
    'orc': 'CREAHmn_Designed Orc*', 'exhale': 'CREAHmn_Violent*', 'werewolf': 'CREABeast_*', 'seabeast': 'CREAMnstr_*', 'gurgle': 'CREAAqua_*', 'insect': 'CREAInsc_*', 'ghost': 'CREAEthr_Ethereal*', 'whistle': 'CREAEthr_Aztec Death Whistle Dist*', 'whistle2': 'CREAEthr_Aztec Death Whistle DryPitch*', 'whistledrone': 'CREAEthr_Aztec Death Whistle Drone*',
    'dogs': 'ANMLDog_*', 'frog': 'ANMLAmph_*', 'hatchling': 'ANMLRept_Hatchling*', 'herbivore': 'ANMLRept_Large*', 'raptor': 'ANMLRept_Raptor*', 'trex': 'ANMLRept_T Rex*', 'squeak': 'ICEFric_*', 'tentacle': 'DSGNMisc_*', 'whisper': 'DSGNEthr_*',
    'yell_m': 'VOXMale_Male*', 'aiyah': 'VOXMale_Warrior*', 'dying_m': 'VOXReac_Construction*', 'gasp_m': 'HMNBrth_Police*', 'squeal_m': 'HMNBrth_Construction*', 'breath_f': 'VOXFem_Anime, Adult*', 'exhale_f': 'VOXFem_Anime, Schoolgirl*', 'yell_f': 'VOXFem_Anime, Warrior Elf*', 'grunt_f': 'HMNBrth_British*', 'dying_f': 'VOXReac_British*',
    # things
    'coins': 'Ting Coins*', 'coin': 'Foley Coin*', 'bag': 'CLOTHFlp_*', 'cloth': 'FOLYClth_*', 'pages': 'PAPRMisc_*', 'case': 'OBJLug_*', 'lock': 'METLMvmt_*', 'latch': 'MECHLtch_*', 'click': 'UIClick_*', 'deny': 'Deny Muted*', 'door': 'DOORMetl_*', 'gravel': 'FFG002*', 'floor': 'FFW003*',
    # air and music
    'boom': 'EffectiveTrailer_Booms_Vol2_075*', 'boom2': 'EffectiveTrailer_Booms_Vol2_214*', 'drop': 'DSGNBass_*', 'horn': 'DSGNBram*', 'braam': 'Transition Braam*', 'chord': 'Impact Hit Rapid*', 'box_a': 'SBmb_Music Box A*', 'box_b': 'SBmb_Music Box B*', 'box_c': 'SBmb_Music Box C*', 'shimmer': 'MAGShim_*', 'mystic': 'DSGNSynth_*', 'bowed': 'DSGNTonl_*', 'erie': 'DSGNErie_NoiseBoxHit_10*', 'erie2': 'DSGNErie_NoiseBoxHit_36*',
    'bell': '04 Church Bells*', 'bells': '25 Church Bells*', 'crickets': 'AMBSubn_*', 'jungle': 'AMBTrop_*', 'ghosts': 'AMBDsgn_*', 'industrial': 'Dark Industrial*', 'wind': 'WINDInt_Loop*', 'chimney': 'WINDInt_Chimney*', 'lake': 'WATRLap_*',
}


def find(name):
    hit = sorted(ROOT.rglob(SRC[name]))
    if not hit:
        raise SystemExit(f'{SRC[name]} not found under {ROOT}')
    return hit[0]


def read(name, a=0.0, b=None, mono=True):
    """Seconds a..b of a recording at SR, shape (n,) or (n, 2)."""
    cut = ['-ss', str(a)] + ([] if b is None else ['-t', str(b - a)])
    with tempfile.NamedTemporaryFile(suffix='.wav') as t:      # by ffmpeg: it accepts every file of the bundle
        subprocess.run(['ffmpeg', '-v', 'error', '-y', *cut, '-i', find(name), '-c:a', 'pcm_f32le', t.name], check=True)
        x, rate = sf.read(t.name, always_2d=True)
    x = x.mean(1) if mono else (x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, 1))
    g = np.gcd(SR, rate)
    return resample_poly(x, SR // g, rate // g, axis=0)


def band(x, lo=None, hi=None, order=2):
    if lo: x = sosfiltfilt(butter(order, lo, 'high', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfiltfilt(butter(order, hi, 'low', fs=SR, output='sos'), x, axis=0)
    return x


def fade(x, a=0.003, b=0.06):
    x = x.copy()
    n, m = min(int(a * SR), len(x)), min(int(b * SR), len(x))
    r = (lambda v: v[:, None]) if x.ndim > 1 else (lambda v: v)
    if n: x[:n] *= r(np.linspace(0, 1, n))
    if m: x[-m:] *= r(np.cos(np.linspace(0, np.pi / 2, m)) ** 2)
    return x


def pitch(x, k):
    """Plays x k times faster (and higher)."""
    return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)


def unit(x): return x / (np.abs(x).max() + 1e-9)


def mix(*parts):
    """Adds (sound, start seconds, gain) together; every sound counts at full level first."""
    out = np.zeros(max(int(s * SR) + len(x) for x, s, _ in parts))
    for x, s, g in parts: out[int(s * SR):int(s * SR) + len(x)] += unit(x) * g
    return out


def hit(name, at, length=0.5, before=0.01, k=1.0, lo=None, hi=None, tail=None):
    """One blow out of a recording: starts just before the loudest moment near `at`."""
    x = read(name, max(0, at - 0.05), at + length * k + 0.3)
    e = np.abs(x)[:int(0.35 * SR)]
    s = int(np.argmax(e > e.max() * 0.35))
    x = x[max(0, s - int(before * SR)):][:int(length * k * SR)]
    if k != 1: x = pitch(x, k)
    return fade(band(x, lo, hi), 0.002, tail or min(0.12, length * 0.4))


def loop(x, cross):
    """Cuts x into a loop: its last `cross` seconds fade into its first."""
    n = int(cross * SR)
    t = np.linspace(0, np.pi / 2, n)
    a, b = np.sin(t), np.cos(t)
    if x.ndim > 1: a, b = a[:, None], b[:, None]
    out = x[:-n].copy()
    out[:n] = x[:n] * a + x[-n:] * b
    return out


def part(name, a, b, k=1.0, fa=0.01, fb=0.15, lo=None, hi=None):
    x = band(read(name, a, b), lo, hi)
    return fade(pitch(x, k) if k != 1 else x, fa, fb)


# name -> (level dB of the loudest 50 ms, function). Loops return stereo and are listed in LOOPS.
S = {}


def sound(name, db):
    def deco(f):
        S[name] = (db, f)
        return f
    return deco


def one(name, db, f): S[name] = (db, f)


@lru_cache(None)
def onsets(name, gap=.25):
    """Where the separate blows of a recording start: loud after a quieter moment."""
    x = band(read(name), 60); n = int(.01 * SR); e = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1)); out = []; floor = np.percentile(e, 97) * .3
    for i in range(3, len(e)):
        if e[i] > floor and e[max(0, i - 12):i - 2].max(initial=0) < e[i] * .45 and (not out or i - out[-1] > gap / .01): out.append(i)
    return [i * .01 for i in out]


def nth(name, k, length=.4, speed=1., **o):
    """The k-th blow of a recording that holds many."""
    at = onsets(name); return hit(name, at[k % len(at)] + .02, length, k=speed, **o)


def steps(name, k):
    """The k-th clean step of a walk: a short burst that stands alone."""
    x = band(read(name, 0, 30), 60); n = int(.01 * SR); e = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1)); found = []
    for i in range(12, len(e) - 30):
        if e[i] == e[i - 8:i + 18].max() and e[i] > np.percentile(e, 88) and e[i - 11:i - 6].max() < e[i] * .3: found.append((e[i + 12:i + 22].mean() / e[i], i))
    i = sorted(found)[k][1]
    return fade(x[max(0, i * n - int(.03 * SR)):i * n + int(.17 * SR)], .008, .09)


for i in range(4):
    one(f'step_earth{i + 1}', -25, lambda i=i: mix((band(steps('gravel', i), None, 3200), 0, .6), (nth('punch', i, .13, 1.0, hi=600), .01, .5), (part('cloth', .9 + .1 * i, 1.15 + .1 * i, 1.2, .01, .1), 0, .3)))
    one(f'step_stone{i + 1}', -25, lambda i=i: mix((steps('floor', i), 0, .8), (nth('punch', i, .12, 1.1, hi=700), .01, .35)))
    one(f'step_wet{i + 1}', -23, lambda i=i: mix((part('lake', 20 + i * 3.1, 20.4 + i * 3.1, 1.3, .02, .2), 0, .7), (band(steps('gravel', i), None, 2500), 0, .4)))


# --- blows ---
for i in range(3):
    one(f'swing{i + 1}', -19, lambda i=i: mix((nth('cuts', i * 2, .28, 1.25 - .12 * i, lo=700), 0, .35), (part('rush', .06, .5, 1.5 - .15 * i, .02, .2, lo=250), 0, .8), (part('cloth', 1.0, 1.4, 1.2, .01, .15), 0, .2)))
    one(f'hit{i + 1}', -13, lambda i=i: mix((nth('punch', i, .25, 1.1 - .08 * i), 0, .8), (hit('splat', 0, .2, k=1.1 - .1 * i), 0, .6), (nth('swing', 3 + i * 3, .3, 1.1, lo=300), 0, .35)))
    one(f'hit_bone{i + 1}', -14, lambda i=i: mix((nth('stick', i * 2, .22, 1.25 - .1 * i), 0, .8), (nth('punch', i, .2, 1.2), 0, .4), (part('egg', .55 + .2 * i, .85 + .2 * i, 1.0, .002, .12, lo=500), .02, .5)))
    one(f'hit_metal{i + 1}', -13, lambda i=i: mix((nth('swing', 6 + i * 4, .4, 1.0), 0, .5), (hit('tap', .13, .3, k=.8 + .12 * i), 0, .5), (part('clash', .1, .75, 1.3 + .1 * i, .003, .4, lo=350), 0, .4)))
    one(f'kill{i + 1}', -11, lambda i=i: mix((part('gore', 0, .9, 1.05 - .1 * i, .001, .4), 0, .8), (nth('punch', 3 - i, .3, .8), 0, .6), (part('meat', 1.0 + 2.1 * i, 1.6 + 2.1 * i, 1.1, .02, .25), .08, .3)))
one('kill_bone', -11, lambda: mix((part('egg', .4, 1.1, .85, .002, .3), 0, .8), (nth('stick', 1, .3, .8), 0, .7), (nth('stick', 3, .3, 1.2), .09, .5), (nth('stick', 5, .3, 1.0), .21, .35), (nth('punch', 1, .3, .8), 0, .4)))
one('block', -13, lambda: mix((hit('shield', .8, .4, k=1.2), 0, .6), (part('clash', .1, .7, 1.1, .002, .4, lo=250), 0, .7), (nth('stick', 0, .2, .7), 0, .5)))
one('gore', -10, lambda: mix((part('gore', 0, 1.5, .8, .001, .7), 0, .9), (part('blast', 0, .9, .8, .001, .5, hi=1800), 0, .5), (part('meat', 4.8, 5.8, 1, .02, .4), .1, .4)))
# --- the heroes' throats ---
one('hurt_ajani1', -15, lambda: mix((part('yell_m', .03, .34, .72, .004, .1), 0, .8), (part('werewolf', .3, .6, 1.0, .01, .12), 0, .35))); one('hurt_ajani2', -15, lambda: mix((part('dying_m', 0, .36, .78, .004, .14), 0, .8), (part('exhale', 0, .3, .8, .01, .1), 0, .4)))
one('hurt_chandra1', -15, lambda: part('grunt_f', .05, .45, 1.12, .004, .15)); one('hurt_chandra2', -15, lambda: part('dying_f', 0, .34, 1.12, .004, .12))
one('hurt_liliana1', -15, lambda: part('dying_f', 0, .36, .96, .004, .12)); one('hurt_liliana2', -15, lambda: part('exhale_f', .04, .4, .9, .005, .12))
one('die_ajani', -11, lambda: mix((part('dying_m', 0, 1.5, .72, .004, .6), 0, .8), (part('werewolf', 1.5, 3.5, .8, .1, 1.2), .15, .4))); one('die_chandra', -12, lambda: part('dying_f', 0, 1.4, 1.02, .004, .5)); one('die_liliana', -12, lambda: mix((part('dying_f', 0, 1.4, .88, .004, .5), 0, .9), (part('ghost', .1, 1.6, .9, .2, .7), .4, .3)))
one('try_ajani1', -16, lambda: part('yell_m', .03, .4, .8, .004, .12)); one('try_ajani2', -16, lambda: part('aiyah', 0, .8, .82, .005, .25)); one('try_chandra1', -17, lambda: part('exhale_f', .05, .4, 1.05, .005, .12)); one('try_chandra2', -17, lambda: part('breath_f', 0, .35, 1.02, .005, .12)); one('try_liliana1', -18, lambda: part('breath_f', 0, .35, .88, .005, .12)); one('try_liliana2', -18, lambda: part('exhale_f', .05, .4, .86, .005, .12))
one('shout', -9, lambda: mix((part('trex', 1.6, 4.4, 1.5, .02, .7, lo=80), 0, .7), (part('aiyah', 0, .8, .62, .01, .3), 0, .6), (part('werewolf', .1, 2.0, .9, .01, .8), 0, .5), (part('boom2', .2, 1.8, 1.4, .002, 1.0, hi=500), 0, .4)))
# --- creatures: noticing the hero, striking, dying ---
def throat(name, wake, attack, die, db=-14): one('wake_' + name, db, wake); one('attack_' + name, db - 2, attack); one('death_' + name, db, die)
throat('rat', lambda: mix((part('squeak', .15, .7, 1.0, .01, .15), 0, .8), (part('squeak', 1.75, 2.15, 1.1, .01, .1), .3, .5)), lambda: part('squeak', 1.7, 2.1, 1.15, .005, .1), lambda: mix((part('hatchling', .0, .7, 1.7, .005, .25), 0, .7), (part('squeak', .2, .7, .8, .01, .2), 0, .4)), -17)
throat('dog', lambda: mix((part('werewolf', .1, 1.5, 1.35, .02, .5), 0, .7), (nth('dogs', 0, .5, .85), .1, .5)), lambda: mix((nth('dogs', 2, .4, .9), 0, .8), (part('meat', 6.7, 7.0, 1.2, .01, .12), .1, .4)), lambda: mix((part('squeal_m', .05, .9, 1.25, .01, .35), 0, .7), (nth('dogs', 1, .4, 1.15), 0, .5)))
throat('corpse', lambda: mix((part('gurgle', .2, 1.7, .72, .05, .6), 0, .7), (part('dying_m', 2.5, 4.2, .6, .1, .6), 0, .5)), lambda: mix((part('exhale', 0, .4, .68, .01, .12), 0, .8), (part('orc', .1, .6, .85, .01, .2), 0, .35)), lambda: mix((part('dying_m', 3.2, 4.9, .64, .01, .7), 0, .8), (part('gurgle', 1.0, 2.2, .8, .02, .5), .1, .5)))
throat('bone', lambda: mix((part('egg', .1, 1.2, .7, .01, .3), 0, .8), (part('whistle2', .3, 1.2, .45, .1, .4, hi=1500), 0, .3)), lambda: mix((nth('stick', 2, .2, 1.3), .05, .5), (part('exhale', 0, .4, 1.35, .01, .12, lo=500), 0, .5)), lambda: mix((part('egg', .4, 1.2, .8, .002, .3), 0, .8), (nth('stick', 4, .3, .9), .1, .6), (nth('stick', 6, .3, 1.15), .24, .4)))
throat('insect', lambda: part('insect', .8, 2.3, 1.1, .03, .5), lambda: part('insect', 0, .75, 1.2, .005, .2), lambda: mix((part('insect', 0, 1.0, .8, .005, .4), 0, .7), (part('scratch', 0, .8, 1.2, .005, .3), 0, .5)))
throat('ghost', lambda: mix((part('ghost', .05, 1.6, .8, .1, .5), 0, .8), (part('whistle2', .1, 1.5, .6, .2, .5), 0, .25)), lambda: mix((part('whisper', .4, 1.2, 1.2, .05, .3), 0, .8), (part('rush', .1, .7, .8, .05, .3), 0, .4)), lambda: mix((part('whistle', .1, 1.5, .7, .02, .6), 0, .6), (part('ghost', .1, 1.6, 1.1, .02, .6), 0, .6)))
throat('witch', lambda: mix((part('whisper', .2, 2.2, 1.0, .1, .8), 0, .8), (part('ghost', .2, 1.4, 1.2, .1, .5), 0, .25)), lambda: part('whisper', .5, 1.2, 1.25, .02, .25), lambda: mix((part('yell_f', .3, 1.25, .8, .01, .35), 0, .7), (part('whisper', .5, 1.8, .9, .02, .6), .1, .4)), -15)
throat('knight', lambda: mix((part('orc', .1, 1.3, .82, .02, .5), 0, .7), (part('scrape', 0, .8, .9, .01, .3, lo=300), .15, .4)), lambda: mix((part('orc', .3, .9, .95, .01, .25), 0, .7), (nth('cuts', 1, .3, .95), 0, .35)), lambda: mix((part('orc', .1, 1.9, .7, .01, .8), 0, .7), (part('clash', .1, 1.2, .8, .005, .6), .3, .5), (hit('shield', 10.5, .8, k=1.0), .5, .4)))
throat('brute', lambda: mix((part('herbivore', 0, 2.0, 1.1, .03, .6), 0, .7), (part('tentacle', .4, 1.8, .8, .05, .5), 0, .35)), lambda: mix((part('raptor', 0, .7, .75, .01, .25), 0, .7), (part('exhale', 0, .4, .6, .01, .12), 0, .5)), lambda: mix((part('herbivore', 6.2, 9.0, 1.05, .02, 1.0), 0, .8), (part('gurgle', .5, 1.6, .7, .02, .5), .2, .4)), -13)
throat('frog', lambda: mix((part('frog', 0, 1.0, .75, .01, .4), 0, .8), (part('gurgle', 0, 1.1, 1.0, .02, .4), 0, .5)), lambda: mix((part('frog', 0, .5, .95, .005, .2), 0, .8), (part('splash', .02, .5, 1.2, .01, .2), .05, .4)), lambda: mix((part('frog', .1, 1.4, .55, .01, .6), 0, .7), (part('splash', .0, 1.0, .8, .01, .5), 0, .6)))
throat('deep', lambda: mix((part('seabeast', .2, 2.8, .85, .03, .9), 0, .8), (part('splash', 0, 1.1, .6, .02, .5), 0, .4)), lambda: mix((part('seabeast', .4, 1.1, 1.1, .01, .25), 0, .7), (part('meat', .6, 1.0, .9, .01, .15), .1, .5)), lambda: mix((part('seabeast', 2.4, 4.8, .78, .02, 1.2), 0, .8), (part('splash', 0, 1.1, .5, .02, .5), .2, .5)), -12)
throat('sheoldred', lambda: mix((part('trex', .3, 5.4, 1.0, .1, 1.4), 0, .7), (part('whistle', .1, 1.6, .5, .1, .8), .3, .45), (part('braam', .2, 4.2, .9, .1, 1), 0, .6)), lambda: mix((part('tentacle', .3, 1.3, .8, .02, .4), 0, .6), (part('scrape', 0, .8, .75, .005, .3), 0, .5), (part('trex', 3.6, 4.6, 1.4, .02, .3), 0, .5)), lambda: mix((part('trex', 2.4, 5.7, .75, .02, 1.6), 0, .7), (part('whistle', 0, 1.7, .55, .02, .9), 0, .6), (part('seabeast', .3, 4.8, .7, .1, 2), .4, .5), (part('boom2', .1, 5, .9, .002, 3), .1, .6)), -8)
# --- spells ---
one('shot_hex', -16, lambda: mix((part('whisper', .5, 1.1, 1.6, .01, .25), 0, .5), (part('spark', .5, 1.4, 1.2, .02, .4), 0, .7))); one('shot_arrow', -17, lambda: mix((hit('stick', .02, .12, k=1.8), 0, .6), (part('rush', .06, .5, 1.9, .01, .2, lo=600), 0, .7))); one('shot_quill', -18, lambda: mix((part('insect', 0, .3, 1.6, .005, .1), 0, .5), (part('rush', .06, .4, 2.1, .01, .15, lo=800), 0, .7)))
one('shot_bile', -16, lambda: mix((part('splash', .02, .6, 1.3, .005, .25), 0, .8), (part('frog', 0, .3, 1.2, .005, .1), 0, .4))); one('shot_fire', -14, lambda: mix((part('firewhoosh', .6, 1.4, 1.5, .01, .35), 0, .9), (part('fire', .3, .9, 1.3, .01, .3), 0, .3)))
one('cast_spark', -15, lambda: mix((hit('arc', .02, .4, k=1.25, lo=300), 0, .7), (hit('elec', .02, .35, k=1.4, lo=600), 0, .5))); one('cast_fire', -12, lambda: mix((part('firewhoosh', .5, 1.7, 1.3, .01, .5), 0, .9), (nth('punch', 1, .25, .7, hi=900), 0, .5), (part('fire', .2, 1.0, 1.2, .01, .4), 0, .3)))
one('cast_bone', -14, lambda: mix((part('ice', .7, 1.3, 1.25, .003, .25), 0, .5), (nth('stick', 1, .25, .85), 0, .6), (part('rush', .06, .6, 1.4, .01, .25), 0, .5))); one('cast_hex', -14, lambda: mix((part('evil', 20, 21.2, 1.4, .03, .5), 0, .6), (part('whisper', .4, 1.4, 1.1, .02, .5), 0, .6))); one('cast_arrow', -15, lambda: mix((nth('cuts', 4, .35, 1.1, lo=500), 0, .5), (part('rush', .06, .7, 1.2, .01, .3), 0, .7)))
one('cone_fire', -11, lambda: mix((part('firewhoosh', .4, 2.0, 1.1, .02, .7), 0, .9), (part('fire', .2, 1.4, .9, .02, .6), 0, .5))); one('cone', -12, lambda: mix((part('freeze', .1, 1.6, 1.0, .02, .7), 0, .8), (part('glass', 1.0, 2.0, 1.0, .05, .4), 0, .35), (part('whisper', .3, 1.4, .8, .05, .5), 0, .3)))
one('chain', -12, lambda: mix((part('arc', 0, 1.0, 1.1, .002, .3), 0, .8), (part('elec', 0, 1.0, 1.0, .002, .5), 0, .6), (part('thunder', 9.6, 11, 1.7, .01, .7, hi=900), 0, .5))); one('beam', -11, lambda: mix((part('blast', 0, .6, 1.5, .001, .3, lo=250), 0, .6), (part('arc', 0, 1.0, .9, .001, .3), 0, .8), (part('thunder', 9.4, 11.2, 1.5, .01, 1, hi=1200), .02, .6)))
one('nova_fire', -9, lambda: mix((part('blast', 0, 1.2, .8, .001, .5), 0, .7), (part('firewhoosh', .4, 2.3, .95, .01, .9), 0, .9), (part('boom', .2, 1.8, 1.3, .001, 1, hi=700), 0, .5))); one('nova_lit', -10, lambda: mix((part('elec', 0, 1.6, .85, .001, .8), 0, .8), (part('arc', 0, 1.0, .8, .001, .3), 0, .7), (part('thunder', 9.4, 11.5, 1.4, .01, 1.2, hi=1000), 0, .6))); one('nova_pois', -11, lambda: mix((part('gurgle', .8, 2.3, .8, .02, .7), 0, .6), (part('gore', 0, 1.0, .8, .002, .5), 0, .4), (part('evil', 22, 24, 1.1, .1, .9), 0, .6), (part('rush', .05, .9, .6, .02, .4), 0, .5)))
one('nova_phys', -9, lambda: mix((part('trex', 3.0, 5.2, 1.3, .01, .8), 0, .7), (part('boom2', .1, 2.0, 1.2, .001, 1.2, hi=800), 0, .7), (part('debris', .3, 1.8, .9, .02, .7), 0, .4))); one('cast_blast', -14, lambda: mix((part('spark', .3, 1.6, 1.1, .02, .5), 0, .7), (part('firewhoosh', .2, 1.0, 1.2, .1, .3), .1, .5))); one('boom', -8, lambda: mix((part('blast', 0, 1.4, .75, .001, .6), 0, .9), (part('boom', .22, 2.0, 1.2, .001, 1.2, hi=1000), 0, .7), (part('firewhoosh', .6, 1.9, .85, .01, .7), .02, .5)))
one('firewall', -11, lambda: mix((part('firewhoosh', .3, 2.3, .85, .02, .9), 0, .9), (part('fire', 1, 3.4, 1, .1, 1.2), .1, .5))); one('cloud', -13, lambda: mix((part('gurgle', .2, 2.0, .65, .05, .8), 0, .6), (part('rush', .05, .95, .5, .1, .5), 0, .7))); one('teleport', -12, lambda: mix((part('spark', .5, 1.8, 1.3, .01, .6), 0, .6), (part('firewhoosh', .6, 1.5, 1.6, .01, .4), 0, .6), (part('rush', .05, .9, .9, .02, .4), 0, .5)))
one('leap', -15, lambda: mix((part('rush', .05, .8, 1.0, .03, .3), 0, .8), (part('cloth', .8, 1.5, 1.0, .01, .2), 0, .4))); one('charge', -13, lambda: mix((part('rush', .05, .9, .85, .02, .35), 0, .8), (part('raptor', 0, .8, 1.0, .02, .3), 0, .4))); one('land', -11, lambda: mix((nth('punch', 0, .4, .6, hi=1500), 0, .9), (part('boom', .22, 1.2, 1.6, .001, .7, hi=500), 0, .6), (part('debris', .4, 1.4, 1.1, .02, .5), 0, .35)))
one('buff', -13, lambda: mix((part('holy', .1, 2.4, 1.1, .02, 1.0), 0, .8), (part('horn', .2, 2.0, 1.6, .05, 1.0, hi=1500), 0, .4))); one('curse', -12, lambda: mix((part('evil', 24, 26.4, .95, .03, 1.0), 0, .7), (part('whisper', .2, 2.0, .75, .03, .8), 0, .6), (part('erie2', 0, 1.8, 1.0, .002, 1.0), 0, .4))); one('summon', -11, lambda: mix((part('debris', .3, 1.9, .8, .02, .7), 0, .6), (part('egg', .1, 1.4, .65, .01, .4), .1, .5), (part('ghost', .05, 1.6, .7, .1, .6), .1, .5), (part('erie', 0, 1.6, .8, .002, .9), 0, .4)))
one('summon_fire', -10, lambda: mix((part('firewhoosh', .2, 2.4, .75, .02, .9), 0, .9), (part('herbivore', 6.0, 8.0, .9, .1, .8), .2, .5), (part('debris', .3, 1.6, .8, .02, .6), 0, .4))); one('bone_shield', -13, lambda: mix((part('egg', .4, 1.3, .9, .005, .3), 0, .6), (nth('stick', 0, .3, .9), 0, .5), (nth('stick', 2, .3, 1.1), .12, .5), (part('ghost', .1, 1.5, 1.1, .1, .6), 0, .35))); one('ward', -14, lambda: mix((part('holy', .4, 1.6, 1.4, .01, .6), 0, .6), (part('glass', 1.1, 1.9, 1.2, .02, .3), 0, .4)))
# --- things and places ---
one('drop_metal', -16, lambda: mix((hit('shield', .8, .5, k=1.1), 0, .6), (hit('tap', .13, .35, k=.9), 0, .6), (part('clash', .1, .8, 1.5, .003, .4, lo=600), 0, .25))); one('drop_cloth', -18, lambda: mix((part('bag', .03, .55, .95, .005, .2), 0, .8), (nth('punch', 2, .15, .8, hi=700), .05, .4))); one('drop_jewel', -17, lambda: mix((hit('coin', .0, .5, k=1.15), 0, .8), (part('box_b', .0, .8, 1.5, .002, .5), .02, .3)))
one('drop_gold', -16, lambda: mix((part('coins', .1, 1.0, 1.0, .003, .4), 0, .8), (hit('coin', .0, .4, k=.95), .05, .5))); one('drop_potion', -18, lambda: mix((hit('glass', 1.6, .3, k=1.3), 0, .5), (hit('tap', .29, .15, k=1.5), 0, .6))); one('coin', -15, lambda: part('coins', .1, 1.0, 1.05, .003, .4)); one('take_metal', -17, lambda: mix((nth('cuts', 3, .35, 1.0, lo=400), 0, .7), (hit('tap', .13, .2, k=1.1), 0, .4))); one('take_cloth', -18, lambda: part('bag', .03, .6, 1.1, .005, .2)); one('take_jewel', -18, lambda: hit('coin', .0, .4, k=1.3))
one('potion', -18, lambda: mix((hit('glass', 1.6, .3, k=1.5), 0, .5), (part('bag', .05, .4, 1.3, .005, .12), 0, .5))); one('drink', -15, lambda: mix((hit('latch', 0, .12, k=1.3), 0, .4), (part('gurgle', 1.0, 1.7, 1.5, .02, .2, hi=3000), .06, .7), (part('holy', .5, 1.6, 1.6, .1, .6), .2, .4))); one('heal', -14, lambda: part('holy', 0, 2.8, 1.0, .03, 1.2)); one('learn', -15, lambda: mix((part('box_a', 0, 1.6, 1.0, .002, .9), 0, .7), (part('spark', .5, 1.6, 1.3, .05, .5), 0, .4)))
one('level', -9, lambda: mix((part('chord', .3, 2.6, 1.0, .02, 1.2), 0, .6), (part('holy', 0, 3.0, .9, .05, 1.4), 0, .7), (part('horn', .2, 3.2, 1.5, .05, 1.6), 0, .6))); one('waypoint', -12, lambda: mix((part('shimmer', 3, 6, 1.0, .1, 1.6), 0, .6), (part('astral', 5, 8, 1.1, .3, 1.5), 0, .6), (part('box_c', 0, 2, .8, .005, 1.2), .1, .4))); one('portal', -11, lambda: mix((part('astral', 2, 5, .9, .1, 1.5), 0, .7), (part('spark', .3, 2.6, .8, .03, 1), 0, .6), (part('rush', .05, .95, .5, .1, .5), 0, .5)))
one('sealed', -11, lambda: mix((hit('thud', .02, 1.4, k=.8), 0, .8), (part('horn', .1, 1.8, 1.0, .02, 1, hi=900), 0, .5), (nth('lock', 0, .4, .8), .15, .4))); one('way_gate', -13, lambda: mix((nth('door', 0, .8, .8), 0, .5), (part('bowed', .1, 1.5, 1.8, .05, .6), 0, .5), (nth('stick', 0, .4, .6), .9, .5))); one('way_cave', -13, lambda: mix((part('chimney', 6, 8.4, 1.0, .3, 1.0), 0, .8), (steps('gravel', 0), .1, .5), (steps('gravel', 1), .55, .5), (steps('gravel', 2), 1.0, .4))); one('way_door', -12, lambda: mix((part('door', .1, 1.8, .7, .005, .8), 0, .8), (hit('thud', .02, 1.0, k=.9), .05, .5)))
one('way_stairs_down', -13, lambda: mix(*[(mix((steps('floor', i % 3), 0, .8), (nth('punch', 1, .15, .8, hi=500), 0, .5)), i * .34, .8 - .1 * i) for i in range(5)], (part('chimney', 8, 10.4, .8, .3, 1.0), 0, .4))); one('way_stairs_up', -13, lambda: mix(*[(mix((steps('floor', i % 3), 0, .8), (nth('punch', 1, .15, .9, hi=500), 0, .5)), i * .3, .4 + .1 * i) for i in range(5)], (part('chimney', 6, 8, 1.2, .3, .8), 0, .3)))
one('boss_wake', -9, lambda: mix((part('braam', .2, 4.4, 1.0, .05, 1.2), 0, .8), (part('boom', .22, 3.5, 1.0, .002, 2, hi=600), 1.2, .5))); one('boss_dead', -8, lambda: mix((part('boom2', .1, 5, .9, .001, 3), 0, .8), (part('bell', 1.2, 6.5, .8, .01, 3), .4, .6), (part('chord', .3, 3, .8, .02, 1.5), .1, .5), (part('drop', 0, 4, 1, .002, 2), 0, .5))); one('die', -9, lambda: mix((part('bell', 1.2, 7.5, .62, .01, 4), .5, .8), (part('horn', .2, 5, .8, .1, 2.5), 0, .6), (part('erie2', 0, 5, .8, .002, 3), 0, .4)))
one('no_mana', -19, lambda: mix((hit('deny', 0, .4, k=.85), 0, .6), (part('exhale', 0, .3, 1.0, .01, .1), 0, .3))); one('no', -19, lambda: hit('deny', 0, .4)); one('page', -20, lambda: part('pages', .3, 1.0, 1.1, .01, .3)); one('click', -22, lambda: hit('click', 0, .1)); one('buzz', -20, lambda: part('bowed', .1, 1.5, 1.5, .1, .5))


def seq(bpm, beats, parts):
    """A loop of `beats` beats: parts are (sound, [beats it falls on], gain, side -1..1); tails run over the end into the start."""
    n = int(beats * 60 / bpm * SR); out = np.zeros((n, 2))
    for x, at, g, pan in parts:
        x = unit(x) * g; lr = np.stack([x * np.sqrt((1 - pan) / 2), x * np.sqrt((1 + pan) / 2)], 1)
        for b in at:
            i = (int(b * 60 / bpm * SR) + np.arange(len(x))) % n
            np.add.at(out, i, lr)
    return out


def bed(name, a, seconds, cross=3, lo=None, hi=None):
    x = loop(band(read(name, a, a + seconds + cross, mono=False), lo, hi), cross)
    return x[:int(seconds * SR)] / (np.sqrt((x ** 2).mean()) * 4 + 1e-9)


def fit(*xs):
    n = min(map(len, xs)); return sum(x[:n] for x in xs)


def two(*parts):
    """Lays loops over each other, the longest gives the length."""
    n = max(len(x) for x, _ in parts); return sum(np.tile(x / (np.sqrt((x ** 2).mean()) + 1e-9), (n // len(x) + 1, 1))[:n] * g for x, g in parts)


def tune(name, notes, bpm, beats, g, ring=2.4, lo=None):
    """A melody on one music box: notes are (beat, semitones up or down, loudness, side)."""
    return seq(bpm, beats, [(part(name, 0, ring, 2 ** (s / 12), .002, ring * .5, lo=lo), [b], g * v, p) for b, s, v, p in notes])


def stereo(x, side=0): return np.stack([x * np.sqrt((1 - side) / 2), x * np.sqrt((1 + side) / 2)], 1)


def title():
    bpm, beats = 60, 64; low = part('boom2', .15, 4.0, .8, .002, 2.5, hi=240); swell = part('horn', .2, 8, .8, 2.0, 3.5, hi=600); toll = part('bell', 1.2, 9, .5, .01, 5, hi=1800); whisp = part('whistle2', .1, 1.6, .5, .4, .8, hi=1200)
    air = seq(bpm, beats, [(low, [0, 16, 32, 48], .5, 0), (low, [1.5, 33.5], .2, 0), (swell, [8, 40], .36, .1), (toll, [0, 32], .24, -.2), (whisp, [27, 59], .12, .6)])
    song = tune('box_a', [(4, 0, 1, -.2), (5, 3, .8, .1), (6, 7, .9, .2), (8, 8, 1, 0), (10, 7, .7, .2), (12, 3, .8, -.2), (14, 2, .8, 0), (20, 0, 1, -.2), (21, 3, .8, .1), (22, 7, .9, .2), (24, 12, 1, 0), (26, 11, .8, .2), (28, 8, .8, -.2), (30, 7, .7, 0),
                          (36, 0, 1, -.2), (37, 3, .8, .1), (38, 7, .9, .2), (40, 8, 1, 0), (42, 7, .7, .2), (44, 5, .8, -.2), (46, 3, .8, 0), (52, -1, .9, 0), (54, 2, .8, .2), (56, 0, 1, 0)], bpm, beats, .2, 2.6)
    return fit(air, song, bed('mystic', 3, 50, lo=45)[np.arange(beats * SR) % (50 * SR)] * .55)


def town():
    bpm, beats = 66, 66; low = part('boom2', .15, 3.0, .9, .01, 2, hi=200)
    song = tune('box_c', [(0, 0, 1, -.2), (1.5, 4, .7, .2), (3, 7, .8, .1), (6, 5, .8, -.1), (8, 4, .7, .2), (12, 0, .9, 0), (13.5, 4, .7, .2), (15, 9, .8, .1), (18, 7, .8, -.1), (24, 5, .9, 0), (25.5, 9, .7, .2), (27, 12, .8, .1), (30, 9, .7, 0), (32, 7, .7, .2), (36, 4, .8, 0), (39, 2, .8, 0), (42, 0, .9, 0),
                          (48, 0, .8, -.2), (49.5, 4, .6, .2), (51, 7, .7, .1), (54, 5, .7, 0), (57, 2, .7, .1), (60, 0, .8, 0)], bpm, beats, .2, 2.5)
    n = beats * 60 / bpm; return fit(seq(bpm, beats, [(low, [0, 24, 48], .2, 0)]), song, bed('mystic', 20, n / 2, lo=60, hi=1800).repeat(1, 0)[np.arange(int(n * SR)) % int(n / 2 * SR)] * .42)


def wild():
    bpm, beats = 60, 72; low = part('boom', .22, 4, .75, .002, 2.6, hi=260); moan = part('bowed', .3, 8, 1.0, .8, 4, hi=1500); howl = part('ghost', .05, 1.6, .5, .4, .9, hi=1200); hit_ = part('erie2', 0, 5, .8, .005, 3, hi=1600)
    song = tune('box_b', [(12, -5, .7, .5), (13, -2, .6, .5), (15, -6, .7, .4), (40, -5, .7, -.5), (41, -2, .6, -.5), (43, 1, .7, -.4), (45, -6, .6, -.4)], bpm, beats, .13, 2.5)
    n = beats; return fit(seq(bpm, beats, [(low, [0, 24, 48], .42, 0), (moan, [16, 52], .22, .4), (howl, [32, 66], .13, -.6), (hit_, [36], .16, .3)]), song, bed('drone', 12, 36, lo=50, hi=2600)[np.arange(n * SR) % (36 * SR)] * .6)


def dungeon():
    bpm, beats = 60, 68; low = part('boom2', .12, 4, .7, .002, 2.8, hi=220); moan = part('bowed', .2, 9, .72, 1.0, 5, hi=1200); hit_ = part('erie', 0, 6, .7, .005, 3.5, hi=2000); sigh = part('whistledrone', 1, 9, .8, 2, 4); clink = nth('lock', 2, .4, .7)
    return fit(seq(bpm, beats, [(low, [0, 1.2, 17, 34, 35.2, 51], .42, 0), (moan, [8, 44], .3, -.4), (hit_, [26, 60], .2, .5), (sigh, [16, 50], .45, 0), (clink, [13, 39.5, 57], .05, .7)]), bed('evil', 8, 22, 4, lo=50, hi=2200)[np.arange(beats * SR) % (22 * SR)] * .5)


def boss():
    bpm, beats = 96, 128; bars = range(0, beats, 4); drum = mix((part('boom', .22, .9, 1.3, .001, .5, hi=260), 0, 1), (nth('punch', 0, .2, .65, hi=900), 0, .5)); snap = mix((nth('stick', 0, .2, .75), 0, .8), (nth('punch', 1, .2, 1.0), 0, .6)); iron = part('thud', .01, 1.8, .9, .001, 1.2); braam = part('braam', .3, 4.4, .9, .1, 1.2); horn = part('horn', .1, 4.5, 1.0, .1, 2, hi=1200); cry = part('whistle', .1, 1.6, .6, .1, .8); tick = nth('tap', 0, .06, 1.6, lo=2500)
    half = lambda b: b >= 64
    d = [b + o for b in bars for o in ((0, 1.5, 3) if half(b) else (0, 2.5))]; s = [b + 2 for b in bars if b >= 16] + [b + 3.5 for b in bars if half(b)]
    return fit(seq(bpm, beats, [(drum, d, .6, 0), (drum, [b + 3.5 for b in bars if b % 16 == 12], .4, 0), (snap, s, .24, .15), (iron, [b for b in bars if b % 16 == 8], .3, -.4), (tick, [i / 2 for i in range(32, beats * 2)], .06, .4), (braam, [0, 32, 64, 96], .34, 0), (horn, [16, 48, 80, 112], .3, 0), (cry, [30, 94], .12, .5)]), bed('industrial', 3, 24, lo=40, hi=1800)[np.arange(int(beats * 60 / bpm * SR)) % (24 * SR)] * .42)


def air(name, a, b, cross=3, k=1., lo=40, hi=None): return loop(band(np.stack([pitch(c, k) for c in read(name, a, b, mono=False).T], 1), lo, hi), cross)


LOOPS = {
    'fire': (-20, lambda: loop(band(read('campfire', 0, 6.4, mono=True), 90)[:, None].repeat(2, 1) * .5 + unit(read('fire', 1, 7.4))[:, None].repeat(2, 1) * .5, 1)),
    'water': (-22, lambda: air('lake', 4, 20, 2)),
    'burning': (-17, lambda: loop(read('fire', .5, 6, mono=True)[:, None].repeat(2, 1), 1)),
    'amb_town': (-20, lambda: two((air('crickets', 2, 34), 1), (air('bells', 40, 88, 4, hi=2500), .4))),
    'amb_moor': (-19, lambda: two((air('jungle', 1, 39, k=.8, hi=5000), .7), (air('lake', 30, 60), .7), (air('wind', 0, 7.4, 1.2, .6, hi=900), .5))),
    'amb_fields': (-19, lambda: two((air('chimney', 2, 44, 4, 1.2), 1), (air('crickets', 10, 40), .5))),
    'amb_forest': (-20, lambda: two((air('jungle', 2, 40), .8), (air('ghosts', 60, 100, 4), .45))),
    'amb_ruins': (-24, lambda: two((air('bells', 6, 50, 4, .8, hi=1800), .7), (air('wind', 0, 7.4, 1.2, .75, hi=1500), .8))),
    'amb_cave': (-23, lambda: two((air('chimney', 6, 46, 4, .75), 1), (air('lake', 60, 90, 3, .7, hi=1500), .35))),
    'amb_crypt': (-24, lambda: two((air('ghosts', 5, 45, 4, .85), 1), (air('chimney', 50, 90, 4, .7), .5))),
    'amb_abbey': (-24, lambda: two((air('drone', 14, 50, 4, .7), .8), (air('ghosts', 110, 150, 4), .6))),
    'amb_deep': (-22, lambda: two((air('industrial', 3, 29, 3, .8), 1), (air('ghosts', 20, 60, 4, .6), .5))),
    'music_title': (-16, title), 'music_town': (-18, town), 'music_wild': (-18, wild), 'music_dungeon': (-18, dungeon), 'music_boss': (-14, boss),
}


def level(x, db):
    m = x if x.ndim == 1 else x.mean(1)
    w = int(0.05 * SR)
    r = np.sqrt(np.convolve(m ** 2, np.ones(w) / w, 'valid').max() if len(m) > w else (m ** 2).mean())
    x = x * 10 ** (db / 20) / (r + 1e-9)
    return np.where(np.abs(x) < 0.8, x, np.sign(x) * (0.8 + 0.18 * np.tanh((np.abs(x) - 0.8) / 0.18)))


def write(name, x, rate):
    with tempfile.NamedTemporaryFile(suffix='.wav') as t:
        sf.write(t.name, x, SR, subtype='FLOAT')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t.name, '-b:a', rate, OUT / f'{name}.mp3'], check=True)


def make(n):
    if n in S:
        db, f = S[n]; x = level(f(), db); write(n, x, '80k'); return n, {'len': round(len(x) / SR, 3)}, np.abs(x).max()
    db, f = LOOPS[n]; x = level(f(), db); p = int(PAD * SR); write(n, np.concatenate([x[-p:], x, x[:p]]), '112k' if n.startswith('music') else '72k'); return n, {'loop': round(len(x) / SR, 5)}, np.abs(x).max()


if __name__ == '__main__':
    only = sys.argv[2:]; OUT.mkdir(parents=True, exist_ok=True); j = HERE / 'src/sounds.json'; meta = json.loads(j.read_text()) if j.exists() else {}
    with ProcessPoolExecutor(4) as pool:
        for n, m, peak in pool.map(make, [n for n in [*S, *LOOPS] if not only or n in only]): meta[n] = m; print(n, m, 'peak %.2f' % peak, flush=True)
    j.write_text(json.dumps({n: meta[n] for n in [*S, *LOOPS] if n in meta}, indent=1) + '\n')
