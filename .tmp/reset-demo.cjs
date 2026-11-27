// Temporary: restores the demo student to a pre-test state.
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const student = await prisma.student.findFirst({
    where: { rollNumber: "DEMO2026" },
    select: { userId: true },
  });
  if (!student) throw new Error("demo student missing");

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const attempts = await prisma.testAttempt.deleteMany({
    where: { studentId: student.userId, testDate: { gte: startOfToday } },
  });
  const applications = await prisma.application.deleteMany({
    where: { studentId: student.userId, coverNote: { startsWith: "Security test" } },
  });

  const loans = await prisma.bookIssue.findMany({
    where: { studentId: student.userId, issuedAt: { gte: startOfToday }, returnedAt: null },
    select: { id: true, bookId: true },
  });
  for (const loan of loans) {
    await prisma.bookIssue.delete({ where: { id: loan.id } });
    const book = await prisma.book.findUnique({
      where: { id: loan.bookId },
      select: { availableCopies: true, totalCopies: true },
    });
    if (book) {
      await prisma.book.update({
        where: { id: loan.bookId },
        data: { availableCopies: Math.min(book.availableCopies + 1, book.totalCopies) },
      });
    }
  }

  await prisma.savedJob.deleteMany({ where: { studentId: student.userId } });
  await prisma.rateLimit.deleteMany({});

  console.log(
    `reset: ${attempts.count} attempts, ${applications.count} applications, ${loans.length} loans, counters cleared`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
