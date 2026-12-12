# Moyennes Auriga IPSA (Aéro 2 – S1)

Script Tampermonkey qui calcule automatiquement tes moyennes **par matière**, **par UE** et ta **moyenne générale** directement sur la page des notes d'[Auriga](https://auriga.ipsa.fr), avec les coefficients officiels de la maquette AERO 2 – Promo 2030 (2026-2027, semestre 1).

## Installation

1. Installe l'extension **[Tampermonkey](https://www.tampermonkey.net/)** (Chrome, Edge, Firefox…).
2. Sur Chrome récent : `chrome://extensions` → active le **mode développeur** → dans les détails de Tampermonkey, active **« Autoriser les scripts utilisateur »**.
3. Clique ici : **[Installer le script](https://raw.githubusercontent.com/Ketan-070707/moyennes-auriga-ipsa/main/moyennes-auriga-ipsa.user.js)** → *Installer*.
4. Ouvre la page de tes notes sur Auriga : un bouton **📊 Moyennes** apparaît en bas à droite.

Les mises à jour s'installent toutes seules via Tampermonkey.

## Calcul

| Niveau | Règle |
|---|---|
| Matière | Moyenne pondérée des épreuves : **Partiel ×3, DS ×2, TP ×1, CC ×1, Projet ×1** (modifiable dans le panneau) |
| UE | Moyenne des matières pondérée par le **Coeff. ECUE (%)** de la maquette |
| Générale | Moyenne des UE pondérée par les **ECTS** (PSF 21 : 7 · PSI 21 : 6 · PSI 22 : 7 · PAS 21 : 7 · PSHL 21 : 3) |

Tant que tout n'est pas noté, les moyennes sont calculées sur les matières déjà notées (affichées comme provisoires). Les notes du S2 sont listées à part.

## Confidentialité

Le script **n'envoie aucune donnée** : il lit seulement la page Auriga dans ton navigateur. Pas de mot de passe, pas de serveur.

## ⚠️ Avertissement

Calcul **indicatif**, non officiel. Les règles de compensation, notes éliminatoires, rattrapages et points bonus ne sont pas prises en compte. Seuls les relevés officiels de l'IPSA font foi. Coefficients valables uniquement pour **Aéro 2 – S1 – 2026-2027**.

Un problème ? Dans le panneau, clique sur **« Copier les données (debug) »** et ouvre une *issue*.
