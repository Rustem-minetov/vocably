import { PrismaClient } from "@prisma/client";
import { SEED_WORDS } from "../src/data/seed-words";

const prisma = new PrismaClient();

async function main() {
  console.log(`Seeding ${SEED_WORDS.length} words...`);

  const existing = await prisma.word.findMany({
    where: { isSeed: true },
    select: { id: true, english: true, partOfSpeech: true },
  });

  const existingMap = new Map(
    existing.map((w) => [`${w.english.toLowerCase()}::${w.partOfSpeech}`, w.id])
  );

  let created = 0;
  let updated = 0;

  for (const w of SEED_WORDS) {
    const key = `${w.english.toLowerCase()}::${w.partOfSpeech}`;
    const existingId = existingMap.get(key);

    if (existingId) {
      await prisma.word.update({
        where: { id: existingId },
        data: {
          definition: w.definition,
          russian: w.russian,
          example: w.example,
          ipa: w.ipa,
          isSeed: true,
        },
      });
      updated++;
    } else {
      await prisma.word.create({
        data: {
          english: w.english,
          partOfSpeech: w.partOfSpeech,
          definition: w.definition,
          russian: w.russian,
          example: w.example,
          ipa: w.ipa,
          isSeed: true,
        },
      });
      created++;
    }
  }

  console.log(`Seed complete: ${created} created, ${updated} updated.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
