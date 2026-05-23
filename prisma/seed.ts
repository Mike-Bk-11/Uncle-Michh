/**
 * Seed: creates one UNCLE admin and a sample capsule.
 *
 *   UNCLE_EMAIL / UNCLE_PASSWORD env vars override defaults.
 */
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.UNCLE_EMAIL ?? "uncle@example.com").toLowerCase();
  const password = process.env.UNCLE_PASSWORD ?? "change-me-now";
  const passwordHash = await bcrypt.hash(password, 10);

  const uncle = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role: "UNCLE" },
    create: { email, passwordHash, role: "UNCLE" },
  });

  const sample = await prisma.capsule.upsert({
    where: { slug: "sample" },
    update: {},
    create: {
      slug: "sample",
      childName: "Sample",
      dob: new Date(Date.UTC(2020, 0, 1)),
    },
  });

  console.log("Seeded uncle:", uncle.email);
  console.log("Seeded capsule:", sample.slug);
  console.log("\nLogin with:", email, "/", password);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
