# 🍕 Delivery App

> ### 🛵 Plateforme de gestion de livraison
> **Ça arrive chaud !** Gestion des demandes, recrutement des livreurs et administration, au même endroit.

![Angular](https://img.shields.io/badge/Angular-D62828?style=for-the-badge&logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-D62828?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-D62828?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-D62828?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-D62828?style=for-the-badge&logo=mongodb&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-D62828?style=for-the-badge&logo=jsonwebtokens&logoColor=white)

### 🍔 [**Découvrir l'application en ligne**](https://dsi-groupe2-delivery-app.github.io/delivery_App/connexion?retour=%2Fmon-espace)

[Présentation](#-présentation) · [Fonctionnalités](#-fonctionnalités) · [Technologies](#-technologies-utilisées) · [Architecture](#-architecture) · [Installation](#-installation-et-configuration) · [Sécurité](#-sécurité) · [Équipe](#-équipe)

🍅 🌶️ 🍕 🍔 🍟 🌮 🍩 🌶️ 🍅

---

## 📌 Présentation

**Delivery App** est une application web de gestion de livraison, développée dans le cadre d'un projet académique. Elle facilite la gestion des demandes de livraison, l'inscription des livreurs et le suivi des opérations, grâce à une interface pour les utilisateurs et un espace d'administration.

🎯 **Objectif :** digitaliser et simplifier la gestion des livreurs, tout en assurant une communication efficace entre les utilisateurs et l'administration.

---

## ✨ Fonctionnalités

### 🍽️ Comptes et authentification

| | |
|---|---|
| 👤 | Création de compte et inscription |
| 🔑 | Connexion et déconnexion |
| 🕒 | Gestion des sessions utilisateur |
| 🛡️ | Accès sécurisé aux fonctionnalités selon le rôle |
| 📋 | Consultation des informations de l'utilisateur connecté |

### 🛵 Recrutement des livreurs

| | |
|---|---|
| 📝 | Soumission d'une demande pour devenir livreur |
| 👀 | Consultation des demandes depuis l'espace administrateur |
| ✅ | Acceptation ou refus des demandes |
| 🆕 | Création automatique d'un compte livreur à l'acceptation |
| 🔐 | Mot de passe temporaire attribué au nouveau livreur |
| 🔄 | Modification obligatoire du mot de passe à la première connexion |

### 📧 Notifications par e-mail

| | |
|---|---|
| 🎉 | E-mail envoyé lors de l'acceptation d'une demande |
| 📪 | E-mail envoyé lors du refus d'une demande |
| ℹ️ | Informations nécessaires communiquées aux candidats |

### 🛠️ Administration

| | |
|---|---|
| 🔒 | Espace administrateur sécurisé |
| 📂 | Consultation et gestion des demandes de recrutement |
| 👍 | Validation ou refus des candidatures |
| 🧑‍🍳 | Gestion des livreurs |

---

## 🧰 Technologies utilisées

| Couche | Technologies |
|---|---|
| 🎨 **Frontend** | Angular · TypeScript · HTML5 · CSS3 |
| ⚙️ **Backend** | Node.js · Express.js (API REST) |
| 🗄️ **Base de données** | MongoDB · Mongoose |
| 🔐 **Authentification** | JWT |
| 📧 **E-mails** | Nodemailer |
| 🖥️ **Administration** | EJS |
| 🤝 **Outils** | Git · GitHub · GitHub Pages (déploiement du frontend) |

---

## 🏗️ Architecture

L'application repose sur une architecture client-serveur.

```mermaid
flowchart LR
    A[🍕 Angular<br/>Frontend] -->|API REST| B[🛵 Node.js / Express<br/>Backend]
    B --> C[(🍅 MongoDB)]
    B --> D[📧 Nodemailer<br/>E-mails]
    style A fill:#D62828,color:#fff,stroke:#8B1A1A
    style B fill:#D62828,color:#fff,stroke:#8B1A1A
    style C fill:#FDE8E8,color:#8B1A1A,stroke:#D62828
    style D fill:#FDE8E8,color:#8B1A1A,stroke:#D62828
```

- **Frontend Angular :** permet aux utilisateurs d'interagir avec la plateforme.
- **Backend Node.js / Express :** gère les requêtes HTTP, les règles métier, l'authentification et les opérations CRUD.
- **Base de données MongoDB :** stocke les informations des utilisateurs et des demandes.
- **Service d'e-mail :** envoie les notifications aux utilisateurs.

---

## ⚙️ Installation et configuration

### 🥘 Prérequis

- Node.js et npm
- Angular CLI
- MongoDB

### 1️⃣ Cloner le projet

```bash
git clone https://github.com/dsi-groupe2-delivery-app/delivery_App.git
cd delivery_App
```

### 2️⃣ Installer les dépendances

Dans le dossier backend, puis dans le dossier frontend :

```bash
npm install
```

### 3️⃣ Configurer les variables d'environnement

Créer un fichier `.env` dans le dossier backend :

```env
PORT=3000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key

EMAIL_USER=your_email
EMAIL_PASS=your_email_app_password
```

> ⚠️ Remplacez les valeurs par les vôtres. Ne publiez jamais d'identifiants ou de secrets dans un dépôt public.

### 4️⃣ Lancer le backend

```bash
npm start
```

Le backend est accessible, par défaut, sur **http://localhost:3000**

### 5️⃣ Lancer le frontend

```bash
ng serve
```

L'application est accessible sur **http://localhost:4200**

---

## 🔐 Sécurité

- 🔑 Authentification des utilisateurs
- 🛡️ Protection des routes et des fonctionnalités administratives
- 🎫 Gestion des sessions et des tokens d'authentification
- 🔄 Mots de passe temporaires, à changer obligatoirement à la première connexion
- 🙈 Variables d'environnement pour protéger les informations sensibles

---

## 👥 Équipe

**Projet académique · DSI Groupe 2**

Développé dans le cadre de notre formation en Développement des Systèmes d'Information (DSI).

---

## 🎓 Contexte académique

Ce projet nous a permis de mettre en pratique le développement web full-stack, la conception d'API REST, la gestion de bases de données, l'authentification, la communication entre frontend et backend, et le travail collaboratif avec Git et GitHub.

---

🍅 🌶️ 🍕 🍔 🍟 🌮 🍩 🌶️ 🍅

*Ce projet est réalisé dans un cadre académique.*
