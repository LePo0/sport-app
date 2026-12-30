# Génère assets/sounds/tic-tac.wav : tic-tac de l'exercice au temps, synthétisé (aucun échantillon externe, libre de droits).
# Usage : python3 scripts/tic-tac.py brut.wav
#   puis : ffmpeg -i brut.wav -af "lowpass=f=7000:poles=2,volume=0.7dB" -c:a pcm_s16le assets/sounds/tic-tac.wav
#   (adoucit l'attaque ; ajuster le volume pour une crête à -5 dBFS)
# Tic-tac synthétique (aucun échantillon externe) : boucle de 2 s exactement, 48 kHz mono.
# Tic à 0 s (aigu), tac à 1 s (plus grave) ; chaque coup = transitoire bref + résonances amorties
# + petit rebond d'échappement, comme une horloge mécanique.
import numpy as np, wave, sys
SR = 48000
N = 2 * SR
rng = np.random.default_rng(7)

def strike(freqs, decays_ms, gains, length_ms=60):
    n = int(SR * length_ms / 1000)
    t = np.arange(n) / SR
    body = sum(g * np.sin(2 * np.pi * f * t + rng.uniform(0, np.pi)) * np.exp(-t / (d / 1000))
               for f, d, g in zip(freqs, decays_ms, gains))
    # Attaque bruitée de ~1,5 ms, filtrée (différence première = passe-haut doux)
    click = rng.standard_normal(n) * np.exp(-t / 0.0006)
    click = np.diff(click, prepend=0) * 0.35
    env = np.minimum(1, t / 0.0003)  # pas de clic numérique
    return (body + click) * env

def tick(base):
    main = strike([base, base * 1.62, base * 2.41], [7, 4, 2.5], [1.0, 0.55, 0.3])
    echo = strike([base * 0.98, base * 1.6], [4, 2.5], [0.35, 0.2], length_ms=30)  # rebond de l'échappement
    out = np.zeros(int(SR * 0.08))
    out[:len(main)] += main
    k = int(SR * 0.012)
    out[k:k + len(echo)] += echo
    return out

loop = np.zeros(N)
tic, tac = tick(2600), tick(1750)
loop[:len(tic)] += tic
s1 = SR
loop[s1:s1 + len(tac)] += tac * 0.95
# Niveau : crête à -5 dBFS, plus doux que l'ancien son
loop *= 10 ** (-5 / 20) / np.max(np.abs(loop))
pcm = (loop * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
