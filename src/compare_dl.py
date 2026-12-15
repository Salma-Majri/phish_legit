"""Lab 04 (extension) - comparaison MLP / RNN / BiGRU, avec et sans attention, + baseline TF-IDF + LR.

Lancer depuis le dossier du lab :  python -m src.compare_dl

Protocole (anti-fuite) :
  * split stratifié 75/25 (seed 42) -> 4500 train / 1500 test ;
  * le train est re-divisé 80/20 en train_fit (3600) / validation (900) ;
  * vocabulaire, early stopping ET seuil de décision sont choisis sans jamais voir le test ;
  * 5 initialisations aléatoires par modèle -> moyenne +- écart-type (une seule exécution pourrait être
    chanceuse ou malchanceuse).
"""
import json
import os
import time

import numpy as np
import torch
from sklearn.metrics import (average_precision_score, brier_score_loss, precision_recall_fscore_support,
                             roc_auc_score)
from sklearn.model_selection import train_test_split

from src.dl_models import MODELS, Vocab, fit, n_params, predict_proba, Classifier, tokenize
from src.evaluate import ece
from src.pipeline import SEED, load_data, make_pipeline, split

SEEDS = [0, 1, 2, 3, 4]
torch.set_num_threads(2)


def metrics(y, p, th):
    pred = (p >= th).astype(int)
    pr, rc, f1, _ = precision_recall_fscore_support(y, pred, average="binary", zero_division=0)
    return dict(precision=pr, recall=rc, f1=f1, accuracy=float((pred == y).mean()),
                pr_auc=average_precision_score(y, p), roc_auc=roc_auc_score(y, p),
                brier=brier_score_loss(y, p), ece=ece(y, p), threshold=float(th))


def best_f1_threshold(y, p):
    """Seuil maximisant F1 sur la VALIDATION (grille 0.05..0.95)."""
    grid = np.arange(0.05, 0.96, 0.05)
    f = [precision_recall_fscore_support(y, (p >= t).astype(int), average="binary", zero_division=0)[2]
         for t in grid]
    return float(grid[int(np.argmax(f))])


def agg(rows):
    keys = rows[0].keys()
    return {k: (float(np.mean([r[k] for r in rows])), float(np.std([r[k] for r in rows]))) for k in keys}


def main():
    df = load_data()
    Xtr_all, Xte, ytr_all, yte = split(df)
    Xtr_all, Xte = list(Xtr_all), list(Xte)
    ytr_all, yte = np.asarray(ytr_all), np.asarray(yte)
    Xfit, Xva, yfit, yva = train_test_split(Xtr_all, ytr_all, test_size=0.2, stratify=ytr_all, random_state=SEED)
    vocab = Vocab(Xfit)
    print(f"train_fit={len(Xfit)}  val={len(Xva)}  test={len(Xte)}  |V|={len(vocab)}")
    Tfit, Tva, Tte = vocab.encode(Xfit), vocab.encode(Xva), vocab.encode(Xte)

    out = {"config": {"seeds": SEEDS, "n_fit": len(Xfit), "n_val": len(Xva), "n_test": len(Xte),
                      "vocab": len(vocab)}, "models": {}}
    saved = {}

    # ---- baseline TF-IDF + LR (déterministe) : mêmes données train_fit / val / test
    lr = make_pipeline("lr").fit(Xfit, yfit)
    pva, pte = lr.predict_proba(Xva)[:, 1], lr.predict_proba(Xte)[:, 1]
    th = best_f1_threshold(yva, pva)
    out["models"]["TF-IDF + LR"] = {"params": int(lr.named_steps["clf"].coef_.size + 1), "epochs": None,
                                    "at_0.5": {k: (v, 0.0) for k, v in metrics(yte, pte, 0.5).items()},
                                    "at_val_th": {k: (v, 0.0) for k, v in metrics(yte, pte, th).items()}}
    saved["TF-IDF + LR"] = pte

    for name in MODELS:
        rows05, rowsth, eps, ps = [], [], [], []
        t0 = time.time()
        for s in SEEDS:
            model, ne = fit(name, vocab, Tfit, yfit, Tva, yva, seed=s)
            pva, pte = predict_proba(model, Tva), predict_proba(model, Tte)
            th = best_f1_threshold(yva, pva)
            rows05.append(metrics(yte, pte, 0.5)); rowsth.append(metrics(yte, pte, th))
            eps.append(ne); ps.append(pte)
            if s == SEEDS[0]:
                torch.save(model.state_dict(), f"results/dl_{name.replace('+', '_')}.pt")
        npar = n_params(Classifier(len(vocab), **MODELS[name]))
        out["models"][name] = {"params": npar, "epochs": float(np.mean(eps)),
                               "at_0.5": agg(rows05), "at_val_th": agg(rowsth)}
        saved[name] = np.mean(ps, axis=0)
        m, r = out["models"][name]["at_0.5"], out["models"][name]["at_val_th"]
        print(f"{name:<11} params={npar:>6} ep={np.mean(eps):4.1f} | th=0.5: P={m['precision'][0]:.3f} "
              f"R={m['recall'][0]:.3f} F1={m['f1'][0]:.3f}+-{m['f1'][1]:.3f} PR-AUC={m['pr_auc'][0]:.3f} "
              f"Brier={m['brier'][0]:.3f} | th*: F1={r['f1'][0]:.3f} ({time.time()-t0:.0f}s)")

    # ---- test de significativité simple : bootstrap apparié sur le test (F1 de la moyenne des seeds)
    rng = np.random.default_rng(0)
    base = (saved["BiGRU"] >= 0.5).astype(int)

    def f1_of(pred, idx):
        return precision_recall_fscore_support(yte[idx], pred[idx], average="binary", zero_division=0)[2]

    boot = {}
    for a, b in [("MLP", "MLP+Attn"), ("RNN", "RNN+Attn"), ("BiGRU", "BiGRU+Attn"), ("MLP+Attn", "BiGRU+Attn")]:
        pa, pb = (saved[a] >= 0.5).astype(int), (saved[b] >= 0.5).astype(int)
        d = []
        for _ in range(1000):
            idx = rng.integers(0, len(yte), len(yte))
            d.append(f1_of(pb, idx) - f1_of(pa, idx))
        boot[f"{b} - {a}"] = {"mean": float(np.mean(d)), "ci95": [float(np.percentile(d, 2.5)),
                                                                   float(np.percentile(d, 97.5))]}
    out["bootstrap_f1_diff"] = boot
    for k, v in boot.items():
        print(f"bootstrap dF1 {k}: {v['mean']:+.3f}  IC95% [{v['ci95'][0]:+.3f}, {v['ci95'][1]:+.3f}]")

    np.savez("results/dl_test_scores.npz", y=yte, **{k.replace("+", "_").replace(" ", "_"): v for k, v in saved.items()})
    json.dump(out, open("results/dl_metrics.json", "w"), indent=2)
    print("Saved results/dl_metrics.json")


if __name__ == "__main__":
    os.makedirs("results", exist_ok=True)
    main()
