// Seed: one example form so a fresh install isn't empty.
// Run with: npm run db:seed
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const slug = "moderator-application";
  const exists = await db.form.findUnique({ where: { slug } });
  if (exists) {
    console.log("Seed form already present — skipping.");
    return;
  }

  const form = await db.form.create({
    data: {
      title: "Moderator Application",
      slug,
      description:
        "Join the team that keeps the community safe and welcoming. Tell us who you are, how you play, and how much time you can give.",
      isOpen: true,
      cooldownDays: 14,
      minAccountAgeDays: 30,
      fields: {
        create: [
          {
            type: "short_text",
            label: "What should we call you?",
            description: "The name you go by in-game and on Discord.",
            placeholder: "e.g. Alex",
            required: true,
            minLength: 2,
            maxLength: 32,
            order: 0,
          },
          {
            type: "minecraft_username",
            label: "Minecraft username",
            description: "Your exact in-game name — we'll check your playtime.",
            placeholder: "e.g. Herobrine",
            required: true,
            regex: "^[A-Za-z0-9_]{3,16}$",
            order: 1,
          },
          {
            type: "discord_username",
            label: "Discord username",
            placeholder: "e.g. alex.builds",
            required: true,
            maxLength: 32,
            order: 2,
          },
          {
            type: "number",
            label: "Hours per week you can commit",
            description: "Be honest — consistent availability beats big promises.",
            placeholder: "10",
            required: true,
            order: 3,
          },
          {
            type: "long_text",
            label: "Why do you want to moderate this server?",
            description: "A paragraph or two is plenty. We read every application.",
            placeholder: "I've been playing here for two years and…",
            required: true,
            minLength: 100,
            maxLength: 2000,
            order: 4,
          },
          {
            type: "multiselect",
            label: "Which situations have you handled before?",
            description: "Select everything that applies — experience helps but isn't required.",
            required: true,
            options: JSON.stringify([
              { value: "griefing", label: "Griefing / stealing" },
              { value: "chat_toxicity", label: "Toxic chat" },
              { value: "cheating", label: "Cheating or hacks" },
              { value: "scamming", label: "Scamming / trade disputes" },
              { value: "none", label: "None of these yet" },
            ]),
            order: 5,
          },
          {
            type: "yes_no",
            label: "Have you ever been banned from a server?",
            required: true,
            order: 6,
          },
          {
            // Conditional visibility: filled in only if the yes_no above is "yes".
            // Linked to the real field id right after creation.
            type: "long_text",
            label: "Tell us about that ban",
            description: "What happened, and what did you learn from it?",
            required: true,
            minLength: 30,
            maxLength: 1000,
            order: 7,
          },
        ],
      },
    },
  });

  // Link the conditional field to the actual yes_no field id.
  const fields = await db.formField.findMany({
    where: { formId: form.id },
    orderBy: { order: "asc" },
  });
  const banQuestion = fields.find((f) => f.type === "yes_no");
  const banStory = fields.find((f) => f.label === "Tell us about that ban");
  if (banQuestion && banStory) {
    await db.formField.update({
      where: { id: banStory.id },
      data: {
        visibleIf: JSON.stringify({
          fieldId: banQuestion.id,
          operator: "equals",
          value: "yes",
        }),
      },
    });
  }

  console.log(`Seeded "${form.title}" (${form.slug}) with ${fields.length} fields.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
