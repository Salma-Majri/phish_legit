const fs = require("fs");
const pptxgen = require("pptxgenjs");
const SK = fs.readdirSync("/root/.claude/skills/synced").map(d => `/root/.claude/skills/synced/${d}/pptx/scripts/apply_theme.js`).find(p => fs.existsSync(p));
const { applyTheme } = require(SK);

const THEME = {
  name: "PhishAttention", headFontFace: "Cambria", bodyFontFace: "Calibri",
  colors: { dk1: "1B2430", lt1: "FFFFFF", dk2: "10243A", lt2: "F2F5F8",
    accent1: "1F5FA8", accent2: "C4571A", accent3: "7FB2E5", accent4: "F2B277", accent5: "8A8F98", accent6: "2E8B6A",
    hlink: "1F5FA8", folHlink: "8A8F98" },
};
const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "Phish or Legit - MLP, RNN et BiGRU avec attention (emails)";
const C = pres.SchemeColor;
const R = "results/";
const png = (f) => { const d = fs.readFileSync(R + f).subarray(16, 24); return [d.readUInt32BE(0), d.readUInt32BE(4)]; };
const img = (s, f, x, y, w, alt) => { const [pw, ph] = png(f); s.addImage({ path: R + f, x, y, w, h: w * ph / pw, altText: alt }); return w * ph / pw; };

pres.defineSlideMaster({ title: "DARK", background: { color: C.text2 }, objects: [],
  slideNumber: { x: 12.4, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: "9FB3C8" } });
pres.defineSlideMaster({ title: "CONTENT", background: { color: C.background1 },
  objects: [{ placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.4, w: 12.1, h: 0.9, fontSize: 32, bold: true, color: C.text2, fontFace: "Cambria", valign: "middle", margin: 0 }, text: "" } }],
  slideNumber: { x: 12.4, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: C.accent5 } });

const txt = (s, t, o) => s.addText(t, Object.assign({ isTextBox: true, fontFace: "Calibri", color: C.text1, margin: 0 }, o));
function content(title, section) {
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: section });
  s.addText(title, { placeholder: "title" });
  return s;
}
const card = (s, x, y, w, h, fill) => s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: fill || C.background2 }, line: { color: fill || C.background2 } });

// ---------------------------------------------------------------- 1. titre
pres.addSection({ title: "Introduction" });
let s = pres.addSlide({ masterName: "DARK", sectionTitle: "Introduction" });
txt(s, "LAB 04 · EXTENSION DEEP LEARNING", { x: 0.8, y: 1.3, w: 11, h: 0.4, fontSize: 14, bold: true, color: C.accent4, charSpacing: 4 });
txt(s, "Phish or Legit : détection de phishing dans des emails avec MLP, RNN et BiGRU, avec et sans attention", { x: 0.8, y: 1.9, w: 8.4, h: 2.4, fontSize: 38, bold: true, fontFace: "Cambria", color: C.background1, valign: "top" });
txt(s, "Six architectures comparées à la baseline TF-IDF + régression logistique, sur 6 000 emails réels", { x: 0.8, y: 4.5, w: 7.8, h: 0.95, fontSize: 18, color: "C9D6E3" });
const hm = [0.1, 0.9, 0.15, 0.2, 0.05, 0.3, 0.6, 0.1, 0.75, 0.2];
hm.forEach((v, i) => s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.6 + (i % 2) * 1.55, y: 1.6 + Math.floor(i / 2) * 0.95, w: 1.4, h: 0.8, rectRadius: 0.08, fill: { color: C.accent2 }, line: { color: C.accent2 }, transparency: Math.round(90 - v * 85), objectName: "Heat " + i }));
txt(s, [
  { text: "Réalisé par : ", options: { color: C.accent4 } }, { text: "Salma Majri", options: { bold: true, color: C.background1, breakLine: true } },
  { text: "Encadré par : ", options: { color: C.accent4 } }, { text: "Pr. Zakariae EN-NAIMANI", options: { bold: true, color: C.background1, breakLine: true } },
  { text: "Module : ", options: { color: C.accent4 } }, { text: "NLP  |  ENSET, 2026–2027", options: { bold: true, color: C.background1 } },
], { x: 0.8, y: 5.65, w: 8, h: 1.05, fontSize: 15, valign: "top", paraSpaceAfter: 3 });
txt(s, "Dataset Hugging Face : phishing-email-balanced-6000", { x: 0.8, y: 6.95, w: 9, h: 0.3, fontSize: 12, color: "9FB3C8" });

// ---------------------------------------------------------------- 2. données
s = content("Les données : 6 000 emails réels, classes équilibrées", "Introduction");
const stats = [["6 000", "emails en anglais :\n3 000 phishing, 3 000 légitimes"], ["50 %", "de phishing : l'accuracy\ndevient une métrique valable"], ["160", "mots en médiane ;\n95 % des emails < 1 247 mots"], ["88 441", "mots distincts :\nun vocabulaire très large"]];
stats.forEach((st, i) => {
  const x = 0.6 + i * 3.1; card(s, x, 1.6, 2.9, 2.4);
  txt(s, st[0], { x: x + 0.2, y: 1.8, w: 2.5, h: 0.9, fontSize: 44, bold: true, fontFace: "Cambria", color: i % 2 ? C.accent2 : C.accent1 });
  txt(s, st[1], { x: x + 0.2, y: 2.8, w: 2.5, h: 1.0, fontSize: 14, valign: "top" });
});
txt(s, [
  { text: "Source : ", options: { bold: true } }, { text: "jhonrayo99/phishing-email-balanced-6000 (Hugging Face), dérivé de « Phishing Email Detection » (Kaggle), licence LGPL-3.0. Doublons et textes vides retirés.", options: { breakLine: true } },
  { text: "Métriques : ", options: { bold: true } }, { text: "précision, rappel, F1 et PR-AUC de la classe phishing ; Brier et ECE pour la calibration.", options: { breakLine: true } },
  { text: "Question : ", options: { bold: true } }, { text: "l'attention améliore-t-elle la détection, ou seulement l'interprétabilité ?" },
], { x: 0.6, y: 4.4, w: 12.1, h: 2.4, fontSize: 17, valign: "top", paraSpaceAfter: 8 });

// ---------------------------------------------------------------- 3. architectures
pres.addSection({ title: "Méthode" });
s = content("Six architectures, une seule différence à la fois", "Méthode");
const arch = [
  ["MLP", "Embedding → moyenne masquée → MLP", "846 081 paramètres", C.accent3],
  ["MLP + Attention", "Embedding → attention additive → MLP", "848 193 paramètres", C.accent1],
  ["RNN", "Embedding → RNN simple (tanh) → dernier état → MLP", "854 401 paramètres", "9BD3B5"],
  ["RNN + Attention", "Embedding → RNN simple → attention additive → MLP", "856 513 paramètres", C.accent6],
  ["BiGRU", "Embedding → GRU bidirectionnel → états finaux → MLP", "900 097 paramètres", C.accent4],
  ["BiGRU + Attention", "Embedding → GRU bidirectionnel → attention additive → MLP", "904 257 paramètres", C.accent2],
];
arch.forEach((a, i) => {
  const x = 0.6 + (i % 2) * 6.15, y = 1.5 + Math.floor(i / 2) * 1.75;
  card(s, x, y, 5.95, 1.6);
  s.addShape(pres.shapes.OVAL, { x: x + 0.3, y: y + 0.2, w: 0.5, h: 0.5, fill: { color: a[3] }, line: { color: a[3] } });
  txt(s, a[0], { x: x + 1.0, y: y + 0.2, w: 2.9, h: 0.5, fontSize: 20, bold: true, fontFace: "Cambria", color: C.text2, valign: "middle" });
  txt(s, a[2], { x: x + 3.6, y: y + 0.2, w: 2.1, h: 0.5, fontSize: 13, color: C.accent5, bold: true, align: "right", valign: "middle" });
  txt(s, a[1], { x: x + 0.3, y: y + 0.85, w: 5.4, h: 0.65, fontSize: 15, valign: "top" });
});
txt(s, "Même embedding (64) et même tête MLP. Les paramètres sont surtout dans l'embedding : 13 154 mots × 64 = 841 856.", { x: 0.6, y: 6.85, w: 12, h: 0.35, fontSize: 12, color: C.accent5 });

// ---------------------------------------------------------------- 4. attention
s = content("Attention additive : quels mots comptent pour la décision ?", "Méthode");
const steps = [["1", "Score", "e_t = vᵀ tanh(W h_t + b)"], ["2", "Poids", "a = softmax(e), padding masqué"], ["3", "Contexte", "c = Σ a_t · h_t"], ["4", "Décision", "p(phishing) = σ(MLP(c))"]];
steps.forEach((st, i) => {
  const x = 0.6 + i * 3.1; card(s, x, 1.7, 2.8, 2.2);
  s.addShape(pres.shapes.OVAL, { x: x + 0.25, y: 1.95, w: 0.55, h: 0.55, fill: { color: C.accent1 }, line: { color: C.accent1 } });
  txt(s, st[0], { x: x + 0.25, y: 1.95, w: 0.55, h: 0.55, fontSize: 18, bold: true, color: C.background1, align: "center", valign: "middle" });
  txt(s, st[1], { x: x + 0.95, y: 1.95, w: 1.7, h: 0.55, fontSize: 20, bold: true, fontFace: "Cambria", valign: "middle", color: C.text2 });
  txt(s, st[2], { x: x + 0.25, y: 2.8, w: 2.4, h: 0.9, fontSize: 15, valign: "top" });
});
txt(s, [
  { text: "Sans attention : ", options: { bold: true } }, { text: "moyenne uniforme des mots (MLP) ou dernier état caché (RNN, BiGRU).", options: { breakLine: true } },
  { text: "Avec attention : ", options: { bold: true } }, { text: "le modèle apprend une pondération des mots, affichable sous forme de carte de chaleur.", options: { breakLine: true } },
  { text: "Pour un email long, ", options: { bold: true } }, { text: "l'attention lit tous les états cachés, au lieu de compter sur le seul dernier état pour se souvenir de 128 mots." },
], { x: 0.6, y: 4.4, w: 12, h: 2.2, fontSize: 18, valign: "top", paraSpaceAfter: 10 });

// ---------------------------------------------------------------- 5. protocole
s = content("Protocole sans fuite de données", "Méthode");
const flow = [["Split stratifié", "4 500 train / 1 500 test\n(50 % de phishing partout)"], ["Train → fit + val", "3 600 fit / 900 validation"], ["Texte", "128 premiers mots ; vocabulaire de 13 154 mots (fréquence ≥ 5), appris sur fit seul"], ["Entraînement", "early stopping sur la validation, seuil choisi sur la validation, 5 graines"], ["Test", "évalué une seule fois, moyenne ± écart-type"]];
flow.forEach((f, i) => {
  const x = 0.6 + i * 2.5; card(s, x, 1.9, 2.3, 3.4, i === 4 ? C.accent1 : C.background2);
  const fg = i === 4 ? C.background1 : C.text2;
  txt(s, f[0], { x: x + 0.2, y: 2.1, w: 1.9, h: 0.8, fontSize: 18, bold: true, fontFace: "Cambria", color: fg, valign: "top" });
  txt(s, f[1], { x: x + 0.2, y: 3.0, w: 1.9, h: 2.1, fontSize: 14, color: i === 4 ? C.background1 : C.text1, valign: "top" });
});
txt(s, "La baseline TF-IDF + LR voit l'email complet (unigrammes et bigrammes, 100 000 variables max) ; les réseaux n'en voient que le début. Cette asymétrie est à garder en tête.", { x: 0.6, y: 5.75, w: 12, h: 1.0, fontSize: 16, color: C.text1, valign: "top" });

// ---------------------------------------------------------------- 6. tableau
pres.addSection({ title: "Résultats" });
s = content("Résultats : la baseline reste la meilleure", "Résultats");
const H = (t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text2 }, align: "center", fontSize: 14 } });
const row = (n, p, r, f, a, b, e, hl) => [n, p, r, f, a, b, e].map((v, i) => ({ text: v, options: { align: i ? "center" : "left", bold: hl && i === 3, fontSize: 14, fill: { color: hl ? "E4EDF7" : C.background1 } } }));
s.addTable([
  [H("Modèle"), H("Précision"), H("Rappel"), H("F1"), H("PR-AUC"), H("Brier"), H("ECE")],
  row("TF-IDF + LR (baseline)", "0,975", "0,969", "0,972", "0,996", "0,033", "0,095", true),
  row("MLP", "0,961", "0,970", "0,966 ± 0,003", "0,987", "0,028", "0,013", true),
  row("MLP + Attention", "0,949", "0,958", "0,953 ± 0,005", "0,983", "0,038", "0,026"),
  row("RNN", "0,832", "0,847", "0,838 ± 0,021", "0,893", "0,127", "0,056"),
  row("RNN + Attention", "0,945", "0,938", "0,941 ± 0,007", "0,982", "0,046", "0,029"),
  row("BiGRU", "0,931", "0,936", "0,933 ± 0,003", "0,979", "0,053", "0,032"),
  row("BiGRU + Attention", "0,939", "0,947", "0,943 ± 0,007", "0,983", "0,045", "0,022"),
], { x: 0.6, y: 1.45, w: 12.1, colW: [3.4, 1.3, 1.3, 2.0, 1.3, 1.4, 1.4], rowH: 0.5, border: { type: "solid", color: "D5DCE4", pt: 1 }, valign: "middle", fontFace: "Calibri", color: "1B2430" });
txt(s, "Test (1 500 emails), seuil 0,5, moyenne sur 5 initialisations. Avec le seuil choisi sur la validation, le F1 est quasi identique : LR 0,972 · MLP 0,962 · MLP+Attn 0,953 · RNN 0,838 · RNN+Attn 0,942 · BiGRU 0,934 · BiGRU+Attn 0,941.", { x: 0.6, y: 5.6, w: 12.1, h: 0.6, fontSize: 13, color: C.accent5, valign: "top" });
txt(s, "Parmi les réseaux, le MLP est le meilleur ; le RNN simple décroche, et l'attention le répare.", { x: 0.6, y: 6.3, w: 12.1, h: 0.7, fontSize: 18, bold: true, color: C.text2, valign: "top" });

// ---------------------------------------------------------------- 7. graphique
s = content("L'attention aide les RNN, pas le MLP", "Résultats");
const h7 = img(s, "fig_compare.png", 0.6, 1.4, 12.1, "Comparaison F1, PR-AUC et Brier des sept modèles avec écart-type sur 5 initialisations");
txt(s, [
  { text: "Effet de l'attention sur le F1 (bootstrap apparié, IC 95 %)", options: { bold: true, breakLine: true } },
  { text: "MLP : −0,002 [−0,009 ; +0,006]   ·   RNN : +0,056 [+0,042 ; +0,071]   ·   BiGRU : +0,011 [+0,002 ; +0,021]", options: { breakLine: true } },
  { text: "Seul l'effet sur le RNN est net ; il est faible mais positif pour le BiGRU, et nul pour le MLP." },
], { x: 0.6, y: 1.4 + h7 + 0.3, w: 12.1, h: 1.5, fontSize: 16, valign: "top", paraSpaceAfter: 6 });

// ---------------------------------------------------------------- 8. PR
s = content("Courbes précision-rappel : seul le RNN décroche", "Résultats");
img(s, "fig_pr.png", 0.6, 1.5, 6.4, "Courbes précision-rappel des sept modèles");
card(s, 7.4, 1.6, 5.3, 5.0);
txt(s, "Ce que ça nous apprend", { x: 7.7, y: 1.85, w: 4.7, h: 0.5, fontSize: 22, bold: true, fontFace: "Cambria", color: C.text2 });
txt(s, [
  { text: "Le phishing se reconnaît à son vocabulaire : un sac de mots (LR, MLP) suffit presque.", options: { bullet: true, breakLine: true } },
  { text: "Le RNN simple ne garde que son dernier état : sur 128 mots, la mémoire s'efface (F1 0,838).", options: { bullet: true, breakLine: true } },
  { text: "L'attention relit tous les états : elle comble l'écart (+0,056 de F1).", options: { bullet: true, breakLine: true } },
  { text: "La LR lit l'email entier, pas les réseaux : avantage à la baseline.", options: { bullet: true } },
], { x: 7.7, y: 2.5, w: 4.7, h: 4.0, fontSize: 15, valign: "top", paraSpaceAfter: 10 });

// ---------------------------------------------------------------- 9. attention visualisée
pres.addSection({ title: "Interprétabilité" });
s = content("Ce que l'attention met en évidence", "Interprétabilité");
const h9 = img(s, "fig_attention.png", 1.2, 1.3, 10.9, "Cartes de chaleur de l'attention pour deux phishing et deux emails légitimes");
txt(s, [
  { text: "Phishing : ", options: { bold: true } }, { text: "« fast », « offer », « money back », « visit » (le MLP+Attn est le plus tranché). ", options: {} },
  { text: "Légitime : ", options: { bold: true } }, { text: "« hpl », « attached », « actuals » et des nombres : un style de courrier d'entreprise. ", options: { breakLine: true } },
  { text: "Attention : le vocabulaire « enron / hpl » suggère un corpus d'entreprise unique pour la classe légitime. Les modèles peuvent apprendre cette source, pas seulement le phishing." },
], { x: 0.6, y: 1.3 + h9 + 0.15, w: 12.1, h: 1.1, fontSize: 14, valign: "top", paraSpaceAfter: 4 });

// ---------------------------------------------------------------- 10. fidélité
s = content("L'attention est-elle fidèle ? Test de suppression d'un mot", "Interprétabilité");
img(s, "fig_deletion.png", 0.6, 1.5, 7.0, "Baisse de probabilité après suppression d'un mot");
card(s, 7.9, 1.6, 4.8, 5.0);
txt(s, "Lecture", { x: 8.2, y: 1.8, w: 4.2, h: 0.5, fontSize: 22, bold: true, fontFace: "Cambria", color: C.text2 });
txt(s, [
  { text: "Retirer le mot le plus attendu baisse p(phishing) 6 à 12 fois plus qu'un mot au hasard (0,009 à 0,019 contre 0,001 à 0,003).", options: { bullet: true, breakLine: true } },
  { text: "RNN+Attn et BiGRU+Attn : au moins aussi fidèles que le meilleur mot de la LR.", options: { bullet: true, breakLine: true } },
  { text: "Les baisses restent petites : sur 128 mots, l'indice est réparti sur de nombreux mots.", options: { bullet: true, breakLine: true } },
  { text: "Spearman avec |coef. LR| : 0,23 · 0,03 · 0,09, faible.", options: { bullet: true } },
], { x: 8.2, y: 2.4, w: 4.2, h: 4.1, fontSize: 14, valign: "top", paraSpaceAfter: 8 });

// ---------------------------------------------------------------- 11. erreurs
s = content("Erreurs : spam et courrier légitime se confondent", "Interprétabilité");
const errs = [
  ["Faux négatif · p = 0,14", "the product they dont want you to have … we sell the same types of data for 1000's of records per penny !", "Spam commercial écrit comme une offre professionnelle. L'attention se fixe sur des nombres, peu informatifs. Sur 750 phishing, le BiGRU+Attn en manque 46."],
  ["Faux positif · p = 0,89", "we are happy to announce that vol. 2, no. 1 of language learning & technology is now available at http : / / …", "Newsletter légitime avec lien et formule d'annonce, proche d'une promotion. Sur 750 légitimes, le BiGRU+Attn en signale 58 à tort."],
];
errs.forEach((e, i) => {
  const x = 0.6 + i * 6.15; card(s, x, 1.6, 5.95, 5.0);
  txt(s, e[0], { x: x + 0.3, y: 1.8, w: 5.3, h: 0.5, fontSize: 20, bold: true, fontFace: "Cambria", color: i ? C.accent1 : C.accent2 });
  card(s, x + 0.3, 2.5, 5.35, 1.4, C.background1);
  txt(s, "« " + e[1] + " »", { x: x + 0.5, y: 2.55, w: 5.0, h: 1.3, fontSize: 14, italic: true, valign: "middle" });
  txt(s, e[2], { x: x + 0.3, y: 4.2, w: 5.35, h: 2.2, fontSize: 16, valign: "top" });
});

// ---------------------------------------------------------------- 12. conclusion
pres.addSection({ title: "Conclusion" });
s = pres.addSlide({ masterName: "DARK", sectionTitle: "Conclusion" });
txt(s, "Conclusions", { x: 0.8, y: 0.6, w: 11, h: 0.9, fontSize: 36, bold: true, fontFace: "Cambria", color: C.background1 });
const concl = [
  ["Performance", "TF-IDF + LR est la meilleure (F1 0,972, PR-AUC 0,996), suivie du MLP (0,966). Un vocabulaire discriminant favorise les modèles simples."],
  ["Attention", "Elle répare le RNN simple (+0,056 de F1), aide un peu le BiGRU (+0,011) et ne change rien au MLP."],
  ["Recommandation", "En production : TF-IDF + LR, rapide et explicable. Pour une explication par mot avec un réseau : MLP+Attention. Éviter le RNN simple."],
  ["Limites", "128 premiers mots seulement ; classe phishing mêlée de spam ; classe légitime d'un seul corpus probable. À tester sur d'autres sources."],
];
concl.forEach((c, i) => {
  const x = 0.8 + (i % 2) * 6.0, y = 1.9 + Math.floor(i / 2) * 2.4;
  txt(s, c[0], { x, y, w: 5.6, h: 0.5, fontSize: 22, bold: true, fontFace: "Cambria", color: C.accent4 });
  txt(s, c[1], { x, y: y + 0.6, w: 5.5, h: 1.6, fontSize: 16, color: "DCE6F0", valign: "top" });
});

// ---------------------------------------------------------------- notes du présentateur
const NOTES = [
// 1
`Bonjour à tous. Je m'appelle Salma Majri, et je présente ce travail réalisé dans le cadre du module NLP, à l'ENSET, sous l'encadrement du professeur Zakariae En-Naimani.

Le sujet s'appelle « Phish or Legit ». Le phishing, ou hameçonnage, est un message frauduleux qui cherche à tromper la personne pour qu'elle clique sur un lien ou donne des informations. Notre objectif est de construire un détecteur qui lit un email et décide s'il est du phishing ou s'il est légitime.

Le lab d'origine utilisait une méthode classique : TF-IDF avec une régression logistique, sur des messages courts synthétiques. J'ai étendu ce travail avec du deep learning, et j'ai changé les données : j'utilise maintenant un vrai jeu de données de 6 000 emails, publié sur Hugging Face.

J'ai comparé trois familles de réseaux de neurones, le MLP, le RNN et le BiGRU, chacune avec et sans mécanisme d'attention, à la baseline classique. La question centrale est : est-ce que l'attention améliore vraiment la détection, ou est-ce qu'elle sert surtout à expliquer la décision ? Vous verrez que la réponse dépend du modèle.`,
// 2
`Commençons par les données. Le dataset s'appelle phishing-email-balanced-6000. Il contient 6 000 emails en anglais, dont exactement 3 000 de phishing et 3 000 légitimes. Il est dérivé d'un jeu de données Kaggle, sous licence LGPL-3.0, et les doublons et les textes vides ont été retirés.

Comme les classes sont équilibrées, à 50 %, l'accuracy redevient une métrique valable : un modèle qui répond au hasard aurait 50 %. Je rapporte quand même la précision, le rappel, le F1 et la PR-AUC de la classe phishing. La précision dit, parmi les emails signalés, combien sont vraiment du phishing. Le rappel dit, parmi tous les phishing, combien j'en attrape. Le F1 combine les deux. Le Brier et l'ECE mesurent la calibration : un score de 0,8 correspond-il vraiment à 80 % de chances ?

Ce sont de vrais emails, donc longs : 160 mots en médiane, et 5 % dépassent 1 247 mots. Le vocabulaire est très large, 88 441 mots distincts.

La question de recherche est écrite en bas : l'attention améliore-t-elle la détection, ou seulement l'interprétabilité ?`,
// 3
`Voici les six architectures. Elles ont la même base : une couche d'embedding qui transforme chaque mot en un vecteur de 64 nombres, une étape qui résume tous les mots en un seul vecteur, puis une petite tête de classification.

La seule chose qui change est la manière de résumer l'email. C'est ce que j'appelle « une seule différence à la fois », et c'est ce qui rend la comparaison juste.

Le MLP fait la moyenne des vecteurs de mots et ignore l'ordre. Le RNN lit l'email de gauche à droite, mot par mot, en gardant une mémoire, et utilise la mémoire finale. Le BiGRU est plus puissant : le GRU a des portes pour décider quoi retenir et quoi oublier, et il lit dans les deux sens.

Pour chaque famille, la version avec attention remplace le résumé simple par une moyenne pondérée.

Un détail à noter en bas de la diapositive : le nombre de paramètres est d'environ 850 000 à 900 000 pour tous les réseaux, car l'essentiel se trouve dans l'embedding, avec 13 154 mots fois 64 dimensions, soit 841 856 paramètres. Les différences entre architectures ne représentent que quelques milliers à quelques dizaines de milliers de paramètres.`,
// 4
`Voyons comment fonctionne l'attention. L'idée est que tous les mots d'un email n'ont pas la même importance. Dans un email de spam, des mots comme « offer », « money back » ou « fast » en disent beaucoup plus que « the » ou « and ».

L'attention procède en quatre étapes. Un : un petit réseau calcule un score pour chaque mot, avec la formule e t égale v transposé fois tanh de W h t plus b, où h t est la représentation du mot, soit son embedding pour le MLP, soit l'état caché pour le RNN et le BiGRU.

Deux : une fonction softmax transforme ces scores en poids positifs qui s'additionnent à 1. Les cases de remplissage sont masquées pour ne pas compter.

Trois : le vecteur de contexte est la somme des représentations multipliées par leur poids, donc une moyenne pondérée.

Quatre : ce vecteur passe dans la tête de classification et donne la probabilité de phishing.

Sans attention, le MLP fait une moyenne uniforme, et le RNN ou le BiGRU ne gardent que leur dernier état. C'est important pour des emails longs : le dernier état doit résumer 128 mots à lui seul. Avec l'attention, le modèle relit tous les états. Vous verrez que cela change beaucoup pour le RNN simple.`,
// 5
`Un résultat n'a de valeur que si le protocole est propre. Je coupe d'abord les données en 4 500 emails d'entraînement et 1 500 de test, de façon stratifiée, avec 50 % de phishing dans chaque partie.

Ensuite, l'entraînement est encore coupé : 3 600 emails pour apprendre et 900 pour la validation. Le vocabulaire est construit uniquement sur les 3 600 emails d'apprentissage, avec les mots vus au moins 5 fois, ce qui donne 13 154 mots. Aucune information du test ne fuite dans le modèle.

Comme les emails sont longs et que les RNN sont lents, je ne garde que les 128 premiers mots de chaque email. L'entraînement s'arrête automatiquement quand la perte sur la validation ne s'améliore plus, c'est l'early stopping. Le seuil de décision est aussi choisi sur la validation. Chaque modèle est entraîné 5 fois avec des initialisations différentes, et je rapporte la moyenne et l'écart-type.

Un point à retenir pour la suite, en bas de la diapositive : la baseline TF-IDF voit l'email complet, avec des bigrammes, alors que les réseaux n'en voient que le début. Cette asymétrie favorise la baseline, et je la mentionne pour être honnête dans la comparaison.`,
// 6
`Voici le tableau principal, sur le test de 1 500 emails, avec un seuil de 0,5, moyenne de 5 entraînements.

Le résultat est peut-être surprenant : la baseline TF-IDF avec régression logistique est la meilleure, avec un F1 de 0,972 et une PR-AUC de 0,996. Le MLP la suit de près, avec 0,966. Les deux sont surlignés.

Parmi les réseaux, le MLP est donc le meilleur. L'attention ne l'améliore pas : le MLP avec attention est à 0,953.

Le RNN simple est le plus faible, avec un F1 de 0,838 et une PR-AUC de 0,893, et un Brier de 0,127, donc des scores mal calibrés. Avec attention, il passe à 0,941, soit un gain de plus de 10 points. Le BiGRU passe de 0,933 à 0,943.

Un mot sur la calibration : la régression logistique a le meilleur F1, mais son ECE est de 0,095, le plus mauvais. Ses scores sont donc moins fiables comme probabilités, alors que le MLP a un ECE de 0,013.

Quand on règle le seuil sur la validation au lieu de 0,5, les F1 changent très peu. Les conclusions ne dépendent donc pas du seuil.`,
// 7
`Ce graphique montre la même chose visuellement : chaque point est la moyenne d'un modèle, et la barre est l'écart-type sur les 5 entraînements. On voit trois groupes : la baseline et le MLP en haut, le RNN simple très en dessous, et les autres entre les deux.

Pour savoir si l'effet de l'attention est réel, j'ai fait un test de bootstrap apparié sur le jeu de test : on tire des emails au hasard avec remise, 1 000 fois, et on regarde la différence de F1 entre le modèle avec attention et celui sans.

Pour le MLP, la différence est de moins 0,002, avec un intervalle à 95 % de moins 0,009 à plus 0,006. L'intervalle contient zéro : pas d'effet. Pour le BiGRU, plus 0,011, de plus 0,002 à plus 0,021 : un petit gain, tout juste significatif. Pour le RNN, plus 0,056, de plus 0,042 à plus 0,071 : un gain net et sûr.

L'explication est logique. Le MLP regarde déjà tous les mots, donc l'attention n'a rien à ajouter. Le RNN simple oublie le début de l'email dans son état final : l'attention lui permet de relire tous ses états. C'est un résultat différent de ce que j'avais trouvé sur des messages courts, où l'attention ne changeait rien : la longueur des textes est le facteur clé.`,
// 8
`Voici les courbes précision-rappel des sept modèles sur le test. Chaque courbe montre le compromis : si on veut attraper plus de phishing, on accepte plus de fausses alertes.

La plupart des courbes se confondent dans le coin en haut à droite, ce qui est le signe de très bons modèles. Seule la courbe en pointillés verts, celle du RNN simple, est nettement en dessous.

À droite, ce que ces résultats nous apprennent. Premièrement, le phishing se reconnaît largement à son vocabulaire : des mots de vente agressive, comme « offer » ou « money back », sont des indices forts. Un modèle de type sac de mots, comme la régression logistique ou le MLP, suffit presque.

Deuxièmement, le RNN simple ne garde que son dernier état : sur 128 mots, sa mémoire s'efface, d'où son F1 de 0,838. Troisièmement, l'attention relit tous les états et comble cet écart, avec plus 0,056 de F1.

Enfin, la régression logistique lit l'email entier, alors que les réseaux ne voient que les 128 premiers mots : c'est un avantage pour la baseline qu'il faut garder en tête.`,
// 9
`Passons à l'interprétabilité, qui est le vrai intérêt de l'attention. Cette figure montre les poids d'attention pour quatre emails courts du test, deux phishing en haut et deux légitimes en bas, pour les trois modèles avec attention. Plus la case est foncée, plus le mot compte. Ces emails sont courts pour que la figure reste lisible, mais la plupart sont bien plus longs.

Sur le premier phishing, une publicité pour un médicament, le MLP avec attention met presque tout le poids sur « fast ». Sur le second, une offre commerciale, l'attention se porte sur « offer », « money back », « visit », « limited ». Ce sont des mots de vente agressive, typiques du spam.

Sur les emails légitimes, l'attention se porte sur « hpl », « attached », « actuals », et sur des nombres : c'est le style d'un courrier professionnel interne.

Cela amène une remarque importante. Des mots comme « enron » et « hpl » reviennent dans les emails légitimes. Cela suggère que la classe légitime vient en grande partie d'un seul corpus d'entreprise. Les modèles risquent donc d'apprendre la source des emails, pas seulement le phishing. C'est une limite du jeu de données, et il faudrait tester sur d'autres sources.

Dernière précision : le poids d'attention indique les mots utilisés, pas leur direction.`,
// 10
`La question suivante est : est-ce que ces poids sont fidèles, c'est-à-dire reflètent-ils vraiment ce qui décide le modèle ? Une belle carte de chaleur ne le prouve pas.

J'ai fait un test de suppression, sur 250 emails de phishing bien détectés. Je retire un seul mot et je mesure de combien baisse la probabilité de phishing. Je compare trois choix : un mot au hasard, le mot le plus attendu par l'attention, et le mot le plus important selon la régression logistique.

Retirer un mot au hasard fait baisser la probabilité de 0,001 à 0,003. Retirer le mot le plus attendu la fait baisser de 0,009 à 0,019, soit 6 à 12 fois plus. L'attention désigne donc bien des mots qui comptent. Pour le RNN et le BiGRU avec attention, la baisse est au moins aussi grande que pour le meilleur mot de la régression logistique.

Mais attention : les baisses restent petites, moins de deux points. Dans un email de 128 mots, l'indice est réparti sur beaucoup de mots, donc en retirer un seul change peu la décision. Enfin, la corrélation avec les coefficients de la régression logistique est faible, entre 0,03 et 0,23 : l'attention et la régression ne choisissent pas les mêmes mots.`,
// 11
`Regardons enfin deux erreurs du BiGRU avec attention, car elles montrent les limites. Sur 750 phishing, ce modèle en manque 46, et sur 750 emails légitimes, il en signale 58 à tort.

À gauche, un faux négatif : un email qui dit « the product they dont want you to have » et qui vend des données pour « 1000's of records per penny ». C'est du spam commercial, mais écrit comme une offre professionnelle. Le modèle donne seulement 0,14. L'attention se fixe sur des nombres, qui ne sont pas des indices utiles.

À droite, un faux positif : une newsletter annonçant la parution d'un numéro d'une revue scientifique, avec un lien. C'est légitime, mais la formule d'annonce et le lien ressemblent à une promotion. Le modèle donne 0,89.

Ces erreurs ne sont pas des bugs. Dans ce jeu de données, la frontière est floue entre spam, promotion et courrier légitime. C'est pourquoi l'outil doit aider un humain à décider, et non bloquer automatiquement. L'attention aide aussi à comprendre pourquoi le modèle se trompe : ici, elle montre qu'il regarde les mauvais indices.`,
// 12
`Pour conclure. Sur la performance : la baseline TF-IDF avec régression logistique est la meilleure, avec un F1 de 0,972 et une PR-AUC de 0,996. Le MLP la suit à 0,966. Quand le phishing se reconnaît à son vocabulaire, les modèles simples suffisent, et les réseaux plus complexes n'apportent pas de gain.

Sur l'attention : elle répare le RNN simple, avec plus 0,056 de F1, aide un peu le BiGRU, avec plus 0,011, et ne change rien au MLP. Son effet dépend donc de l'architecture : elle compense le défaut de mémoire des modèles récurrents sur des textes longs.

Ma recommandation : en production, la régression logistique, car elle est la meilleure, rapide et explicable. Si on veut une explication par mot avec un réseau, le MLP avec attention. Et on évite le RNN simple.

Parmi les limites : je n'utilise que les 128 premiers mots ; la classe phishing contient aussi du spam ; la classe légitime vient probablement d'un seul corpus ; les résultats doivent donc être testés sur d'autres sources.

J'ai aussi développé une application Streamlit en ligne, où l'on choisit le modèle, on règle le seuil et on voit les mots surlignés par l'attention. Je peux la montrer en démonstration. Comme perspectives : un LSTM, des embeddings pré-entraînés ou un Transformer comme DistilBERT, et lire l'email en entier. Merci de votre attention.`,
];
NOTES.forEach((n, i) => pres.slides[i].addNotes(n));

(async () => {
  await pres.writeFile({ fileName: "Phish_or_Legit_Emails_RNN_MLP_Attention.pptx" });
  await applyTheme("Phish_or_Legit_Emails_RNN_MLP_Attention.pptx", THEME);
  console.log("ok");
})();
