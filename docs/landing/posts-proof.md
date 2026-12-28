# Posts : des skills qui marchent, preuve à l'appui

Quatre propositions, à valider par Zacaria. Rien n'est programmé, rien n'est dans Buffer. Les posts déjà validés gardent leur texte et leur date.

Les passages **[À TOI : …]** attendent ses mots à lui. Un post qui en contient un ne part pas tel quel. Chaque post attend aussi que sa fonction soit en ligne : la carte est indiquée.

---

## 1. Le changement de promesse

**À publier après :** la preuve (t_7d3c81ff) et la nouvelle page (t_24d42e73).

### LinkedIn

Depuis décembre, Bagaj promet une seule chose : votre voix, dans toutes vos IA. https://bagaj.io

Je change la promesse. Maintenant c'est des skills qui marchent, preuve à l'appui.

J'ai demandé à un de mes agents ce qui manquait à Bagaj pour avoir dix coups d'avance. Ranger ses skills et les donner à plusieurs IA, c'est devenu banal. Du coup je mets l'effort sur la question d'après : est-ce que le skill sert à quelque chose ?

Un skill, c'est une page de consignes que ton IA lit avant une tâche. Comment tu fais un compte rendu, comment tu tries un ticket de support. Ça s'écrit vite, et en vrai rien ne te dit s'il améliore quoi que ce soit.

Du coup Bagaj demande à ton IA de faire la même tâche deux fois, sans le skill puis avec. Tu lis les deux résultats sans savoir lequel est lequel, et tu choisis. Ton choix s'affiche sur la page du skill, même quand c'est « aucune différence ».

La voix, elle reste. C'est un skill parmi les autres, et tu peux la vérifier pareil.

### X

Bagaj used to promise "your voice, in every AI you use".

New promise: skills that work, with the proof.

Your AI does the same task without the skill, then with it. You pick A or B before you know which is which.

https://bagaj.io

---

## 2. Un skill qui n'a servi à rien

**À publier après :** la preuve (t_7d3c81ff), à cause du dernier paragraphe. L'histoire est vraie et publique : `evals/harbor/README.md`, « Does the MCP need to ship a skill along? ». Les essais ont été faits par des agents, le post le dit.

### LinkedIn

On a écrit un skill pour expliquer aux IA comment se servir de Bagaj, mon outil qui garde tes skills et les donne à tes IA. https://bagaj.io

Mes agents l'ont testé avec Copilot : sans le skill, 0 essai réussi sur 2. Avec, 0 sur 4. Il était installé, bien rangé, et Copilot ne l'a jamais ouvert.

Du coup on l'a pas livré. Les règles sont parties dans la description de l'outil, que l'IA lit au moment de s'en servir, et là Copilot est passé à 3 sur 4.

Un skill bien écrit que personne n'ouvre, ça se voit pas en le relisant. Il faut comparer. C'est ce que Bagaj te fait faire maintenant avec tes skills à toi : la même tâche sans, puis avec, et tu choisis à l'aveugle. S'il change rien, c'est écrit sur sa page.

Les essais sont publics, ratés compris : https://github.com/Zacaria/bagaj/tree/main/evals/harbor

### X

We wrote a skill that teaches AIs how to use Bagaj.

Copilot without it: 0/2. With it: 0/4. It never opened the file.

We didn't ship it. Now you can run that check on your own skills: same task without, then with, and you pick blind.

https://bagaj.io

---

## 3. Une correction qui reste

**À publier après :** les corrections transformées en tests (t_fb61d7a9). L'histoire est vraie et publique : `evals/harbor/README.md`, « Misses, after ».

### LinkedIn

Tu corriges ton IA, et la semaine d'après elle refait la même erreur. Ranger la correction dans un skill, ça aide déjà : elle la relit avant la tâche suivante.

Sauf qu'une correction peut en casser une autre. C'est arrivé sur Bagaj, qui garde tes skills et les donne à tes IA. https://bagaj.io

Début décembre, on a ajouté une règle aux consignes que Bagaj envoie : recopier mot pour mot la salutation et la signature de l'utilisateur. À l'essai suivant, Claude Code a aussi recopié une de ses phrases habituelles, alors que le réglage l'interdisait. La règle était bonne, et elle avait débordé sur la voisine. C'est un test qui l'a attrapé.

Du coup tes corrections à toi peuvent devenir des tests aussi. La situation, le résultat attendu, et ton IA les rejoue sur la nouvelle version du skill. Si une vieille erreur revient, tu le vois sur sa page.

**[À TOI, facultatif : une correction que tu répètes souvent à ton IA, avec tes mots. Elle ferait une meilleure première phrase.]**

### X

You correct your AI. Next week, a new rule quietly breaks the old one.

It happened in Bagaj's own instructions, and a test caught it.

Now a correction can become a test: the situation, the expected result. Your AI replays it on the next version.

https://bagaj.io

---

## 4. Repartir avec ses skills

**À publier après :** l'import et l'export (t_ca53995d). Aucune phrase personnelle à fournir.

### LinkedIn

Avant de ranger des mois de consignes dans un outil, regarde comment tu en sors. Avec Bagaj, qui garde tes skills et les donne à tes IA, tu télécharges un ZIP. https://bagaj.io

Dedans, un dossier par skill, avec son fichier SKILL.md. C'est du texte dans un format ouvert, Claude Code et Codex le lisent tel quel. Si tu trouves mieux ailleurs, tu pars avec.

Ça marche aussi dans l'autre sens. Tu donnes un ZIP, un dossier ou un dépôt GitHub public, et Bagaj te montre ce qu'il va prendre avant d'enregistrer. Si un skill porte déjà le même nom, c'est toi qui tranches.

Il prend le texte des skills, pas les scripts ni les modèles rangés à côté. Ceux-là, il te les liste, pour que tu saches ce qui est resté dehors.

### X

Before you put months of instructions into a tool, check how you get them out.

Bagaj: one ZIP, one folder per skill, plain SKILL.md. Claude Code and Codex read it as is.

It works the other way too: ZIP, folder or public GitHub repo.

https://bagaj.io
