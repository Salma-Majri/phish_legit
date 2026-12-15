# Phish or Legit : MLP, RNN et BiGRU avec attention (emails)

Détection de phishing dans des emails réels.
Comparaison de six réseaux de neurones, avec et sans mécanisme d'attention, face à une baseline TF-IDF + régression logistique.

Réalisé par Salma Majri · Encadré par Pr. Zakariae EN-NAIMANI · Module NLP, ENSET, 2026-2027

## Application en ligne

Démonstration : https://phish-or-legit-majrisalma.streamlit.app/

## Données

Dataset Hugging Face [jhonrayo99/phishing-email-balanced-6000](https://huggingface.co/datasets/jhonrayo99/phishing-email-balanced-6000) :
6 000 emails en anglais, 3 000 phishing (`label = 1`) et 3 000 légitimes (`label = 0`), colonnes `text` et `label`.
Dérivé de « Phishing Email Detection » (Kaggle), licence LGPL-3.0. Le fichier est dans `data/phishing_email_subset.csv`.

## Modèles

| Modèle | Résumé de l'email |
|---|---|
| TF-IDF + LR | baseline : un coefficient par mot ou paire de mots, sur l'email entier |
| MLP | moyenne des vecteurs de mots |
| MLP + Attention | moyenne pondérée (attention additive) |
| RNN | dernier état d'un RNN simple |
| RNN + Attention | RNN simple + attention |
| BiGRU | GRU bidirectionnel, états finaux |
| BiGRU + Attention | GRU bidirectionnel + attention |

Les réseaux partagent le même embedding (64) et la même tête de classification : seule la façon de résumer l'email change.
Ils lisent les 128 premiers mots de chaque email.

## Protocole

- Découpage stratifié : 4 500 emails d'entraînement, 1 500 de test (graine 42).
- L'entraînement est coupé en 3 600 pour apprendre et 900 pour la validation.
- Vocabulaire (13 154 mots, fréquence >= 5), arrêt anticipé et seuil de décision choisis sans jamais regarder le test.
- 5 initialisations aléatoires par modèle : moyenne et écart-type.
- Bootstrap apparié (1 000 tirages) pour tester l'effet de l'attention.

## Résultats (test, seuil 0,5, moyenne de 5 entraînements)

| Modèle | Précision | Rappel | F1 | PR-AUC |
|---|---|---|---|---|
| TF-IDF + LR | 0,975 | 0,969 | 0,972 | 0,996 |
| MLP | 0,961 | 0,970 | 0,966 | 0,987 |
| MLP + Attention | 0,949 | 0,958 | 0,953 | 0,983 |
| RNN | 0,832 | 0,847 | 0,838 | 0,893 |
| RNN + Attention | 0,945 | 0,938 | 0,941 | 0,982 |
| BiGRU | 0,931 | 0,936 | 0,933 | 0,979 |
| BiGRU + Attention | 0,939 | 0,947 | 0,943 | 0,983 |

## Conclusions

- La baseline TF-IDF + LR est la meilleure, suivie du MLP. Quand le phishing se reconnaît à son vocabulaire, un modèle simple suffit.
- Effet de l'attention sur le F1 (bootstrap, IC à 95 %) : MLP -0,002 [-0,009 ; +0,006], RNN +0,056 [+0,042 ; +0,071], BiGRU +0,011 [+0,002 ; +0,021].
  L'attention répare le RNN simple, dont le dernier état oublie le début de l'email, aide peu le BiGRU et ne change rien au MLP.
- Test de suppression d'un mot : retirer le mot le plus attendu fait baisser p(phishing) 6 à 12 fois plus qu'un mot au hasard, mais les baisses restent petites (moins de 0,02).
- La baseline voit l'email entier, les réseaux seulement 128 mots : un avantage pour la baseline.

## Installation

```bash
python -m venv venv
source venv/bin/activate        # Windows : venv\Scripts\activate
pip install -r requirements.txt
```

## Utilisation

```bash
python -m src.compare_dl        # entraînement et comparaison (environ 30 min sur CPU) -> results/dl_metrics.json
python -m src.analyze_dl        # figures, analyse de l'attention, exemples de l'application
streamlit run app.py            # interface web
```

L'interface permet de choisir le modèle, de régler le seuil de décision et de voir les mots surlignés par l'attention.

## Structure

- `src/dl_models.py` : modèles PyTorch, attention, entraînement
- `src/compare_dl.py` : protocole sans fuite de données, 5 graines, bootstrap
- `src/analyze_dl.py` : figures, cartes d'attention, test de suppression, exemples de l'application
- `src/pipeline.py`, `src/evaluate.py` : baseline TF-IDF et métriques du lab d'origine
- `app.py` : interface Streamlit (`app_lr.py` : version d'origine, régression logistique seule)
- `data/` : dataset Hugging Face
- `results/` : métriques, figures, exemples et poids des modèles (graine 0)
- `slides/` : présentation PPTX (`build_deck.js` la génère avec pptxgenjs)

## Limites

- Seuls les 128 premiers mots de chaque email sont lus par les réseaux.
- La classe phishing contient aussi du spam et des promotions ; la classe légitime semble venir en grande partie d'un seul corpus d'entreprise (mots « enron », « hpl »). Les modèles peuvent apprendre cette source. À tester sur d'autres jeux de données.
- Les poids d'attention indiquent les mots utilisés, pas leur direction.
- Cet outil aide une décision humaine et ne bloque aucun email seul.
