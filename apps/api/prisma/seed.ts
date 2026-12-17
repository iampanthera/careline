import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import { hash } from 'bcrypt';

const db = new PrismaClient();
const records = [
  ['Olivia', 'Adams', '1988-03-12', '415'],
  ['James', 'Anderson', '1975-07-23', '212'],
  ['Sofia', 'Bennett', '1992-11-05', '206'],
  ['Ethan', 'Brooks', '1984-02-29', '312'],
  ['Isabella', 'Chen', '2001-06-18', '617'],
  ['Noah', 'Davis', '1967-09-30', '503'],
  ['Amelia', 'Foster', '1995-04-14', '415'],
  ['Lucas', 'Garcia', '1981-12-02', '305'],
  ['Avery', 'Harris', '1999-08-19', '702'],
  ['Daniel', 'Hughes', '1972-01-09', '404'],
  ['Zara', 'Iqbal', '1987-10-25', '646'],
  ['Maya', 'Johnson', '2003-05-07', '323'],
  ['Yuna', 'Kim', '1994-02-16', '718'],
  ['Felix', 'López', '1960-11-11', '310'],
  ['Camila', 'Martinez', '1982-04-22', '305'],
  ['Henry', 'Miller', '1955-12-31', '425'],
  ['Leila', 'Morgan', '2007-08-03', '617'],
  ['Oliver', 'Nguyen', '1998-06-21', '408'],
  ['Grace', 'O’Neill', '1976-03-17', '312'],
  ['Rohan', 'Patel', '1989-01-24', '512'],
  ['Elena', 'Rivera', '1993-09-28', '206'],
  ['Jordan', 'Smith', '1979-07-04', '917'],
  ['Nadia', 'Smith', '1990-10-16', '202'],
  ['Theo', 'Walker', '1986-05-15', '212'],
  ['Aisha', 'Wilson', '1963-02-20', '702'],
] as const;

async function seed() {
  for (const [email, password, role] of [
    ['admin@clinic.io', 'Admin123!', Role.ADMIN],
    ['user@clinic.io', 'User123!', Role.USER],
  ] as const) {
    await db.user.upsert({
      where: { email },
      update: {},
      create: { email, role, passwordHash: await hash(password, 12) },
    });
  }
  // Stable IDs prevent a renamed, edited or archived record from reappearing on restart.
  await db.patient.createMany({
    skipDuplicates: true,
    data: records.map(([firstName, lastName, dob, area], i) => {
      const createdAt = new Date(Date.now() - (i * 3 + 1) * 86400000);
      return {
        id: '00000000-0000-4000-8000-' + String(i + 1).padStart(12, '0'),
        firstName,
        lastName,
        email:
          (firstName + '.' + lastName)
            .toLowerCase()
            .normalize('NFD')
            .replace(/[^a-z.]/g, '') + '@example.com',
        phoneNumber: '+1' + area + '55501' + String(i).padStart(2, '0'),
        dob: new Date(dob),
        createdAt,
        updatedAt: createdAt,
      };
    }),
  });
}
seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
