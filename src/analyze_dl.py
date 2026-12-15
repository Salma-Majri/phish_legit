"""Lab 04 (extension) - figures + analyse de l'attention. Lancer après src.compare_dl :  python -m src.analyze_dl"""
import json

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import torch
from scipy.stats import spearmanr
from sklearn.metrics import precision_recall_curve
from sklearn.model_selection import train_test_split

from src.dl_models import MODELS, PAD, Classifier, Vocab, predict_proba, tokenize
from src.pipeline import SEED, load_data, make_pipeline, split

COL = {"TF-IDF + LR": "#8a8f98", "MLP": "#7fb2e5", "MLP+Attn": "#1f5fa8",
       "RNN": "#9bd3b5", "RNN+Attn": "#2e8b6a",
       "BiGRU": "#f2b277", "BiGRU+Attn": "#c4571a"}
CMAP = {"MLP+Attn": "Blues", "RNN+Attn": "Greens", "BiGRU+Attn": "Oranges"}
ATT = ("MLP+Attn", "RNN+Attn", "BiGRU+Attn")
plt.rcParams.update({"font.size": 11, "axes.spines.top": False, "axes.spines.right": False,
                     "axes.grid": True, "grid.alpha": .25, "figure.dpi": 100})
M = json.load(open("results/dl_metrics.json"))["models"]
NAMES = list(M)

# --------------------------------------------------------------- 1. barres de comparaison
fig, axes = plt.subplots(1, 3, figsize=(15, 4.0))
for ax, (key, title) in zip(axes, [("f1", "F1 (classe phishing)"), ("pr_auc", "PR-AUC"), ("brier", "Brier (plus bas = mieux)")]):
    v = [M[n]["at_0.5"][key][0] for n in NAMES]; s_ = [M[n]["at_0.5"][key][1] for n in NAMES]
    for i, n in enumerate(NAMES):
        ax.errorbar(i, v[i], yerr=s_[i], fmt="o", ms=9, color=COL[n], ecolor=COL[n], elinewidth=2.2, capsize=5)
        ax.text(i, v[i] + s_[i] + (max(v) - min(v)) * .06 + .001, f"{v[i]:.3f}", ha="center", fontsize=9)
    span = max(v) - min(v)
    lo = max(0.0, min(v) - span * .9 - max(s_)) if key == "brier" else min(v) - span * .9 - max(s_)
    hi = max(v) + span * .45 + max(s_)
    ax.set_ylim(lo, min(hi, 1.0) if key != "brier" else hi)
    ax.set_xlim(-.6, len(NAMES) - .4)
    ax.set_xticks(range(len(NAMES))); ax.set_xticklabels(NAMES, rotation=25, ha="right", fontsize=9)
    ax.set_title(title, fontsize=11); ax.grid(axis="x", visible=False)
fig.suptitle("Test (1 500 emails, seuil 0,5) - moyenne ± écart-type sur 5 initialisations", fontsize=11, y=1.02)
fig.tight_layout(); fig.savefig("results/fig_compare.png", dpi=170, bbox_inches="tight"); plt.close(fig)

# --------------------------------------------------------------- 2. courbes précision-rappel
S = np.load("results/dl_test_scores.npz"); y = S["y"]
fig, ax = plt.subplots(figsize=(5.6, 4.4))
for n in NAMES:
    p, r, _ = precision_recall_curve(y, S[n.replace("+", "_").replace(" ", "_")])
    ax.plot(r, p, color=COL[n], lw=2.2 if "Attn" in n else 1.6, ls="-" if "Attn" in n else "--", label=n)
ax.axhline(y.mean(), color="k", lw=.8, ls=":"); ax.text(.02, y.mean() + .015, "hasard = 0,50", fontsize=8)
ax.set_xlabel("Rappel"); ax.set_ylabel("Précision"); ax.set_title("Courbes précision-rappel (test)")
ax.legend(fontsize=8, loc="lower left"); fig.tight_layout(); fig.savefig("results/fig_pr.png", dpi=170); plt.close(fig)

# --------------------------------------------------------------- 3. modèles + attention
df = load_data()
Xtr_all, Xte, ytr_all, yte = split(df)
Xtr_all, Xte, ytr_all, yte = list(Xtr_all), list(Xte), np.asarray(ytr_all), np.asarray(yte)
Xfit, Xva, yfit, yva = train_test_split(Xtr_all, ytr_all, test_size=0.2, stratify=ytr_all, random_state=SEED)
vocab = Vocab(Xfit); Tte = vocab.encode(Xte)
mods = {}
for n in ATT:
    m = Classifier(len(vocab), **MODELS[n]); m.load_state_dict(torch.load(f"results/dl_{n.replace('+', '_')}.pt")); m.eval()
    mods[n] = m
with torch.no_grad():
    att = {n: m(Tte, return_att=True)[1].numpy() for n, m in mods.items()}
    prob = {n: torch.sigmoid(m(Tte)).numpy() for n, m in mods.items()}
lr = make_pipeline("lr").fit(Xfit, yfit)
coef = dict(zip(lr.named_steps["tfidf"].get_feature_names_out(), lr.named_steps["clf"].coef_[0]))

# choix de 4 emails COURTS (12 à 28 mots) bien classés par les trois modèles : 2 phishing, 2 légitimes
ok = lambda i, lab: all(((prob[n][i] > .5) == bool(lab)) and abs(prob[n][i] - .5) > .4 for n in ATT)
cand = lambda lab: [i for i in range(len(yte)) if yte[i] == lab and 12 <= len(tokenize(Xte[i])) <= 28 and ok(i, lab)]
sel = cand(1)[:2] + cand(0)[:2]
fig, axes = plt.subplots(len(sel), 3, figsize=(17, 1.5 * len(sel) + 1.0))
for r, i in enumerate(sel):
    toks = tokenize(Xte[i])[:28]
    for c, n in enumerate(ATT):
        ax = axes[r, c]; a = att[n][i][:len(toks)]
        ax.imshow(a[None, :], cmap=CMAP[n], vmin=0, vmax=max(a.max(), .25), aspect="auto")
        ax.set_xticks(range(len(toks))); ax.set_xticklabels(toks, rotation=60, ha="right", fontsize=8)
        ax.set_yticks([]); ax.grid(False)
        for s in ax.spines.values(): s.set_visible(False)
        ax.set_title(f"{n} · {'PHISHING' if yte[i] else 'légitime'} · p(phish)={prob[n][i]:.2f}", fontsize=9, loc="left")
fig.tight_layout(); fig.savefig("results/fig_attention.png", dpi=170); plt.close(fig)

# --------------------------------------------------------------- 4. attention vs coefficients LR + test de suppression
out = {}
for n in att:
    a, T = att[n], Tte.numpy()
    mask = T != PAD
    L = mask.sum(1, keepdims=True)
    rel = a * L                                          # >1 = plus d'attention que la moyenne uniforme
    tok_att = {}
    for w, i in vocab.stoi.items():
        sel_m = (T == i)
        if sel_m.sum() >= 20 and w not in ("<pad>", "<unk>"):
            tok_att[w] = float(rel[sel_m].mean())
    common = [w for w in tok_att if w in coef]
    rho = spearmanr([tok_att[w] for w in common], [abs(coef[w]) for w in common])
    top = sorted(tok_att.items(), key=lambda kv: -kv[1])[:8]
    # deletion test : sur les phishing détectés (p>0.5), on supprime le token le plus attendu vs un token au hasard
    rng = np.random.default_rng(0)
    drops_att, drops_rnd, drops_lr = [], [], []
    det = np.where((yte == 1) & (prob[n] > .5))[0]
    for i in rng.choice(det, size=min(250, len(det)), replace=False):
        ids = T[i][mask[i]].copy()
        def p_without(k):
            t = np.zeros_like(T[i]); kept = np.delete(ids, k); t[:len(kept)] = kept
            with torch.no_grad():
                return float(torch.sigmoid(mods[n](torch.from_numpy(t)[None])).item())
        base = prob[n][i]
        drops_att.append(base - p_without(int(np.argmax(a[i][:len(ids)]))))
        drops_rnd.append(np.mean([base - p_without(int(rng.integers(len(ids)))) for _ in range(5)]))
        lrs = [abs(coef.get(vocab.itos[t], 0)) for t in ids]
        drops_lr.append(base - p_without(int(np.argmax(lrs))))
    out[n] = {"spearman_vs_LR_coef": [float(rho.statistic), float(rho.pvalue)], "n_tokens": len(common),
              "top_attended": top, "deletion_drop_attention_top1": float(np.mean(drops_att)),
              "deletion_drop_random": float(np.mean(drops_rnd)), "deletion_drop_LR_top1": float(np.mean(drops_lr)),
              "n_phish_tested": len(drops_att)}
    print(n, json.dumps({k: v for k, v in out[n].items() if k != "top_attended"}, indent=1))
    print("  top tokens:", [(w, round(v, 2)) for w, v in top])
json.dump(out, open("results/attention_analysis.json", "w"), indent=2)

fig, ax = plt.subplots(figsize=(7, 4))
labels = ["Token au hasard", "Token le + attendu\n(attention)", "Token le + fort\n(coef. LR)"]
w = .26
for k, n in enumerate(out):
    v = [out[n]["deletion_drop_random"], out[n]["deletion_drop_attention_top1"], out[n]["deletion_drop_LR_top1"]]
    ax.bar(np.arange(3) + (k - 1) * w, v, w, color=COL[n], label=n)
    for j, x in enumerate(v): ax.text(j + (k - 1) * w, x + .0003, f"{x:.3f}".replace(".", ","), ha="center", fontsize=8)
ax.set_xticks(range(3)); ax.set_xticklabels(labels, fontsize=9)
ax.set_ylabel("Baisse moyenne de p(phishing)"); ax.set_title("Test de suppression d'un mot (phishing détectés)")
ax.legend(fontsize=8); ax.grid(axis="x", visible=False)
fig.tight_layout(); fig.savefig("results/fig_deletion.png", dpi=170); plt.close(fig)

# --------------------------------------------------------------- 5. cas d'échec communs (BiGRU+Attn)
p = prob["BiGRU+Attn"]; fn = np.where((yte == 1) & (p < .5))[0]; fp = np.where((yte == 0) & (p >= .5))[0]
lines = [f"BiGRU+Attn (seed 0) - faux négatifs : {len(fn)} | faux positifs : {len(fp)}"]
for tag, idx in (("FN", fn[:3]), ("FP", fp[:3])):
    for i in idx:
        t = tokenize(Xte[i]); top = np.argsort(-att["BiGRU+Attn"][i][:len(t)])[:3]
        lines.append(f"{tag} p={p[i]:.2f} | attention -> {[t[j] for j in top]} | {Xte[i][:350]!r}")
open("results/dl_failures.txt", "w", encoding="utf-8").write("\n".join(lines)); print("\n".join(lines))

# --------------------------------------------------------------- 6. exemples pour l'application (emails courts du test)
def mk(i, titre):
    return {"title": titre, "text": Xte[i].strip(), "label": int(yte[i])}
pm = prob["MLP+Attn"]; short = lambda i: 15 <= len(tokenize(Xte[i])) <= 70
ex = []
ex += [mk(i, "Phishing détecté") for i in [j for j in range(len(yte)) if yte[j] == 1 and pm[j] > .9 and short(j)][:2]]
ex += [mk(i, "Légitime détecté") for i in [j for j in range(len(yte)) if yte[j] == 0 and pm[j] < .1 and short(j)][:2]]
ex += [mk(i, "Erreur : phishing manqué (faux négatif)") for i in [j for j in range(len(yte)) if yte[j] == 1 and pm[j] < .4 and short(j)][:1]]
ex += [mk(i, "Erreur : fausse alerte (faux positif)") for i in [j for j in range(len(yte)) if yte[j] == 0 and pm[j] > .6 and short(j)][:1]]
json.dump(ex, open("results/examples.json", "w"), indent=1, ensure_ascii=False)
print("exemples :", [(e["title"], e["text"][:60]) for e in ex])
