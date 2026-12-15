"""Lab 04 (extension) - MLP, RNN et BiGRU avec et sans mécanisme d'attention (PyTorch), sur des emails.

Six architectures, toutes avec la même couche d'embedding et la même tête MLP de classification ;
seule la façon d'agréger la séquence change :

    MLP        : embedding -> moyenne masquée          -> MLP        (sac de mots dense)
    MLP+Attn   : embedding -> attention additive       -> MLP
    RNN        : embedding -> RNN simple (tanh) -> dernier état -> MLP
    RNN+Attn   : embedding -> RNN simple -> attention add.      -> MLP
    BiGRU      : embedding -> BiGRU -> états finaux    -> MLP
    BiGRU+Attn : embedding -> BiGRU -> attention add.  -> MLP

Attention additive (Bahdanau) :  u_t = tanh(W h_t + b),  e_t = v . u_t,  a = softmax(e) (padding masqué),
contexte c = sum_t a_t h_t.  Les poids a_t sont directement interprétables (quels mots ont compté).
"""
import re

import numpy as np
import torch
import torch.nn as nn

from src.pipeline import preprocess

PAD, UNK = 0, 1
MAX_LEN = 128                                    # emails longs : on garde les 128 premiers mots


# ------------------------------------------------------------------ données
def tokenize(text: str):
    return re.findall(r"\w+", preprocess(text))


class Vocab:
    """Vocabulaire construit UNIQUEMENT sur le train (pas de fuite de données)."""

    def __init__(self, texts, min_freq=5, max_size=20000):
        from collections import Counter
        cnt = Counter(w for t in texts for w in tokenize(t))
        kept = [w for w, c in cnt.most_common(max_size) if c >= min_freq]
        self.itos = ["<pad>", "<unk>"] + sorted(kept)
        self.stoi = {w: i for i, w in enumerate(self.itos)}

    def __len__(self):
        return len(self.itos)

    def encode(self, texts, max_len=MAX_LEN):
        X = np.zeros((len(texts), max_len), dtype=np.int64)
        for i, t in enumerate(texts):
            ids = [self.stoi.get(w, UNK) for w in tokenize(t)][:max_len]
            X[i, :len(ids)] = ids
        return torch.from_numpy(X)


# ------------------------------------------------------------------ attention
class AdditiveAttention(nn.Module):
    def __init__(self, dim, att_dim=32):
        super().__init__()
        self.proj = nn.Linear(dim, att_dim)
        self.v = nn.Linear(att_dim, 1, bias=False)

    def forward(self, H, mask):                      # H: (B,T,D)  mask: (B,T) True = vrai token
        e = self.v(torch.tanh(self.proj(H))).squeeze(-1)
        e = e.masked_fill(~mask, float("-inf"))
        a = torch.softmax(e, dim=-1)                 # (B,T)
        return torch.bmm(a.unsqueeze(1), H).squeeze(1), a


# ------------------------------------------------------------------ modèles
class Classifier(nn.Module):
    """encoder in {'mlp','rnn','gru'} x attention in {False, True}."""

    def __init__(self, vocab_size, encoder="mlp", attention=False, emb=64, hid=64, drop=0.3):
        super().__init__()
        self.encoder, self.use_att = encoder, attention
        self.emb = nn.Embedding(vocab_size, emb, padding_idx=PAD)
        if encoder == "gru":
            self.rnn = nn.GRU(emb, hid, batch_first=True, bidirectional=True)
            dim = 2 * hid
        elif encoder == "rnn":                                   # RNN simple (Elman), unidirectionnel
            self.rnn = nn.RNN(emb, hid, batch_first=True, nonlinearity="tanh")
            dim = hid
        else:
            self.rnn, dim = None, emb
        self.att = AdditiveAttention(dim) if attention else None
        self.head = nn.Sequential(nn.Dropout(drop), nn.Linear(dim, hid), nn.ReLU(),
                                  nn.Dropout(drop), nn.Linear(hid, 1))

    def forward(self, x, return_att=False):
        mask = x != PAD
        E = self.emb(x)
        if self.rnn is not None:
            lengths = mask.sum(1).clamp(min=1).cpu()
            packed = nn.utils.rnn.pack_padded_sequence(E, lengths, batch_first=True, enforce_sorted=False)
            out, h = self.rnn(packed)
            H, _ = nn.utils.rnn.pad_packed_sequence(out, batch_first=True, total_length=x.size(1))
            h_final = torch.cat([h[0], h[1]], dim=-1) if self.encoder == "gru" else h[-1]  # derniers états
        else:
            H, h_final = E, None
        if self.att is not None:
            ctx, a = self.att(H, mask)
        else:
            a = None
            if h_final is not None:                              # RNN classique : état final
                ctx = h_final
            else:                                                # MLP classique : moyenne masquée
                m = mask.unsqueeze(-1).float()
                ctx = (H * m).sum(1) / m.sum(1).clamp(min=1)
        logit = self.head(ctx).squeeze(-1)
        return (logit, a) if return_att else logit


MODELS = {
    "MLP":        dict(encoder="mlp", attention=False),
    "MLP+Attn":   dict(encoder="mlp", attention=True),
    "RNN":        dict(encoder="rnn", attention=False),
    "RNN+Attn":   dict(encoder="rnn", attention=True),
    "BiGRU":      dict(encoder="gru", attention=False),
    "BiGRU+Attn": dict(encoder="gru", attention=True),
}


def n_params(m):
    return sum(p.numel() for p in m.parameters() if p.requires_grad)


# ------------------------------------------------------------------ entraînement
def fit(name, vocab, Xtr, ytr, Xva, yva, seed, epochs=40, patience=5, lr=3e-3, bs=64):
    """Entraîne avec arrêt anticipé sur la perte de VALIDATION (jamais sur le test)."""
    torch.manual_seed(seed); np.random.seed(seed)
    model = Classifier(len(vocab), **MODELS[name])
    opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-3)
    lossf = nn.BCEWithLogitsLoss()
    ytr_t, yva_t = torch.tensor(ytr, dtype=torch.float32), torch.tensor(yva, dtype=torch.float32)
    best, best_state, bad = 1e9, None, 0
    for ep in range(epochs):
        model.train()
        perm = torch.randperm(len(Xtr))
        for i in range(0, len(perm), bs):
            idx = perm[i:i + bs]
            opt.zero_grad()
            lossf(model(Xtr[idx]), ytr_t[idx]).backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
        model.eval()
        with torch.no_grad():
            vl = lossf(model(Xva), yva_t).item()
        if vl < best - 1e-4:
            best, bad = vl, 0
            best_state = {k: v.clone() for k, v in model.state_dict().items()}
        else:
            bad += 1
            if bad >= patience:
                break
    model.load_state_dict(best_state)
    model.eval()
    return model, ep + 1


@torch.no_grad()
def predict_proba(model, X):
    return torch.sigmoid(model(X)).numpy()
