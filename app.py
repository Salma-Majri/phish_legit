"""Lab 04 (extension) - Phish or Legit ? MLP / BiGRU avec et sans attention.  Lancer :  streamlit run app.py"""
import html
import re

import numpy as np
import streamlit as st
import torch
from sklearn.metrics import precision_recall_fscore_support
from sklearn.model_selection import train_test_split

from src.dl_models import MODELS, Classifier, Vocab, tokenize
from src.pipeline import SEED, contributions, load_data, make_pipeline, split

st.set_page_config(page_title="Phish or Legit ?", page_icon="🎣", layout="wide")
st.title("🎣 Phish or Legit ?")
st.caption("Modèles entraînés sur 4 500 emails du dataset Hugging Face « phishing-email-balanced-6000 » (50 % de phishing). "
           "Seuls les 128 premiers mots de chaque email sont analysés.")
st.warning("Cet outil aide une décision humaine et ne bloque aucun message seul.")

import json
import os

try:
    _ex = json.load(open("results/examples.json", encoding="utf-8"))
except Exception:
    _ex = []
EXAMPLES = {f"{e['title']} ({k + 1})": e["text"] for k, e in enumerate(_ex)}


@st.cache_resource(show_spinner="Chargement des modèles...")
def load_all():
    df = load_data()
    Xtr, Xte, ytr, yte = split(df)
    Xtr, Xte, ytr, yte = list(Xtr), list(Xte), np.asarray(ytr), np.asarray(yte)
    Xfit, Xva, yfit, yva = train_test_split(Xtr, ytr, test_size=0.2, stratify=ytr, random_state=SEED)
    vocab = Vocab(Xfit)
    nets = {}
    for n in MODELS:
        m = Classifier(len(vocab), **MODELS[n])
        m.load_state_dict(torch.load(f"results/dl_{n.replace('+', '_')}.pt", map_location="cpu"))
        nets[n] = m.eval()
    lr = make_pipeline("lr").fit(Xfit, yfit)
    Tte = vocab.encode(Xte)
    with torch.no_grad():
        test_p = {n: torch.sigmoid(m(Tte)).numpy() for n, m in nets.items()}
    test_p["TF-IDF + LR"] = lr.predict_proba(Xte)[:, 1]
    return vocab, nets, lr, test_p, yte


vocab, nets, lr, test_p, yte = load_all()
ALL = ["TF-IDF + LR"] + list(MODELS)

side = st.sidebar
model_name = side.selectbox("Modèle", ALL, index=2)
th = side.slider("Seuil de décision", 0.05, 0.95, 0.50, 0.05,
                 help="Au-dessus du seuil, le message est classé phishing. Seuil haut : plus de précision, moins de rappel.")
side.caption("Le score est une sortie de modèle, pas forcément une probabilité calibrée.")

choice = st.selectbox("Exemples", ["(saisie libre)"] + list(EXAMPLES))
default = EXAMPLES.get(choice, "Dear customer, your account has been locked. Verify your details now: http://bit.ly/ab12cd")
text = st.text_area("Message :", default, height=220, key=f"t_{choice}")

if st.button("Classifier", type="primary"):
    if not text.strip():
        st.error("Message vide : collez un texte à classifier.")
        st.stop()
    att = None
    if model_name == "TF-IDF + LR":
        score = float(lr.predict_proba([text])[0][1])
    else:
        x = vocab.encode([text])
        with torch.no_grad():
            logit, a = nets[model_name](x, return_att=True)
        score = float(torch.sigmoid(logit))
        n_tok = len(tokenize(text))
        att = a[0][:min(n_tok, x.shape[1])].numpy() if a is not None else None
    label = "PHISHING" if score >= th else "LÉGITIME"
    (st.error if score >= th else st.success)(f"{'⚠️' if score >= th else '✅'} **{label}** · score phishing = {score:.2f} · seuil = {th:.2f}")

    st.subheader("Explication")
    if att is not None:
        toks = tokenize(text)[:min(len(att), 110)]
        att = att[:len(toks)]; rel = att / att.max()
        spans = "".join(f"<span style='background:rgba(196,87,26,{0.08 + 0.85 * r:.2f});padding:3px 5px;margin:2px;"
                        f"border-radius:4px;display:inline-block'>{html.escape(t)}</span>" for t, r in zip(toks, rel))
        st.markdown(spans, unsafe_allow_html=True)
        st.caption("Intensité = poids d'attention (110 premiers mots affichés). Il indique les mots utilisés par le modèle, pas leur direction (phishing ou légitime).")
    elif model_name == "TF-IDF + LR":
        top = list(contributions(lr, text).items())[:8]
        st.table({"terme": [t for t, _ in top], "contribution au log-odds": [round(v, 2) for _, v in top]})
        st.caption("Positif = pousse vers phishing, négatif = vers légitime.")
    else:
        st.info("Ce modèle sans attention n'expose pas de poids par mot. Choisissez un modèle « +Attn » ou la régression logistique.")

st.divider()
st.subheader("Précision et rappel selon le seuil (jeu de test)")
grid = np.arange(0.05, 0.96, 0.05)
p = test_p[model_name]
pr = [precision_recall_fscore_support(yte, (p >= t).astype(int), average="binary", zero_division=0)[:3] for t in grid]
import pandas as pd
chart = pd.DataFrame({"seuil": grid, "précision": [r[0] for r in pr], "rappel": [r[1] for r in pr], "F1": [r[2] for r in pr]}).set_index("seuil")
st.line_chart(chart)
i = int(np.argmin(np.abs(grid - th)))
c1, c2, c3 = st.columns(3)
c1.metric("Précision", f"{pr[i][0]:.2f}"); c2.metric("Rappel", f"{pr[i][1]:.2f}"); c3.metric("F1", f"{pr[i][2]:.2f}")
st.caption(f"{model_name} · seuil {grid[i]:.2f} · 1 500 emails de test, 50 % de phishing. Modèles issus d'une seule initialisation (seed 0).")
