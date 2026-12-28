# ChatGPT plugin: text for the new promise

Not online, and nothing is submitted to the ChatGPT directory. Card t_24d42e73 copies these fields into `plugin/plugin.json`. The markers follow the table in [script.md](script.md#sentences-that-wait-for-a-feature). Remove them when copying.

The check in ChatGPT needs a plan that can save. The proof card must have run it there, or the marked sentences stay out of this package even if they are true in Claude.

## Fields

**description**
> Keep how you want each task done as a skill that ChatGPT reads before it starts and updates from your corrections.

**keywords**
> skills, agent skills, instructions, workflow, procedures, writing, voice, productivity

**shortDescription** (30 characters at most) **[NEEDS PROOF]**
> Skills you can check yourself

**shortDescription, without the proof**
> Your way of working, as skills

**longDescription**
> Bagaj keeps how you want each task done as a skill: a page of instructions that ChatGPT reads before it starts.
>
> Explain how you do a task, or give a few examples. ChatGPT writes the skill and saves it in Bagaj: a meeting report, a support procedure, a campaign brief, or the way you write. When you correct a result (« always put the decision first »), the lasting preference is added to the skill, and ChatGPT shows you exactly what changed.
>
> To know whether a skill helps, ChatGPT does a real task without it, then with it. You choose between A and B before you know which is which. Bagaj keeps your choice, the version of the skill, the AI and the date, never the two results. A skill that makes no difference is shown that way. **[NEEDS PROOF]**
>
> Every change is a new version. You can read, edit and compare every version at bagaj.io. Skills use the open Agent Skills format (SKILL.md), and the same skills work in Claude and other assistants connected to Bagaj.
>
> Limits: Bagaj stores and reads your skills; it does not post, send or delete anything for you. You can choose to be asked before each skill update. Skills are stored encrypted at rest on Bagaj's servers, and Bagaj does not use them to train models.

**capabilities**
> Save how you do a task
> Check a skill with and without it **[NEEDS PROOF]**
> Learn from your corrections
> Keep every version

**defaultPrompt** (128 characters at most each)
> Ask me how I do a task I often give you, then save it as a skill in Bagaj.
> Check one of my Bagaj skills with me, on a real task. **[NEEDS PROOF]**
> Here are 3 texts I wrote. Build my voice skill from them.
> What skills do I have in Bagaj?

Keep three: drop the last one when the check is live, the second one otherwise.

**release_notes**
> First release: save how you do a task as a skill, use it, update it from your corrections with a visible diff, and read earlier versions.

Add when live: `Check a skill on a real task, with and without it.` **[NEEDS PROOF]**

## Review cases

The five positive cases and the three negative ones stay valid. With the check live, replace « Read an earlier version » by this one, because the package needs exactly five. **[NEEDS PROOF]**

- description: `Check a skill on a real task`
- prompt: `Check my-voice with me. The task: a two-sentence email telling a client the delivery moves to Thursday.`
- tools_triggered: the names delivered by card t_7d3c81ff
- expected_behavior: `Writes the email without reading my-voice, then with it. Shows both as A and B without saying which used the skill, and waits for the user's choice. Saves the choice only, never the two emails.`

## fr-FR

**subtitle** (30 characters at most) **[NEEDS PROOF]**
> Des skills que vous vérifiez

**subtitle, without the proof**
> Vos façons de faire, en skills

**description**
> Bagaj garde votre façon de faire chaque tâche sous forme de skill : une page de consignes que ChatGPT lit avant de commencer.
>
> Expliquez comment vous faites une tâche, ou donnez quelques exemples. ChatGPT écrit le skill et l'enregistre dans Bagaj : un compte rendu de réunion, une procédure de support, un brief de campagne, ou votre façon d'écrire. Quand vous corrigez un résultat (« la décision toujours en premier »), la préférence durable s'ajoute au skill et ChatGPT vous montre exactement ce qui a changé.
>
> Pour savoir si un skill est utile, ChatGPT fait une vraie tâche sans lui, puis avec lui. Vous choisissez entre A et B avant de savoir lequel est lequel. Bagaj garde votre choix, la version du skill, l'IA et la date, jamais les deux résultats. Un skill qui ne change rien est affiché comme tel. **[NEEDS PROOF]**
>
> Chaque modification crée une version. Vous pouvez lire, modifier et comparer chaque version sur bagaj.io. Les skills suivent le format ouvert Agent Skills (SKILL.md) et fonctionnent aussi dans Claude et les autres assistants connectés à Bagaj.
>
> Limites : Bagaj enregistre et lit vos skills ; il ne publie, n'envoie et ne supprime rien à votre place. Vous pouvez demander à être consulté avant chaque mise à jour. Les skills sont chiffrés au repos sur les serveurs de Bagaj, et Bagaj ne s'en sert pas pour entraîner des modèles.
