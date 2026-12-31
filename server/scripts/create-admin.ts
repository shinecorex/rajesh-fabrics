/**
 * Securely create an OWNER or STAFF account. There is intentionally no public
 * admin registration endpoint — this CLI is the only way to create admins.
 *
 * Usage:
 *   npm run admin:create -- --email=owner@example.com --password='Str0ngPass' --name='Owner Name'
 *   npm run admin:create -- --email=staff@example.com --role=STAFF --name='Staff Name'
 *
 * If --password is omitted you will be prompted (input is hidden).
 */
import 'dotenv/config';
import readline from 'readline';
import { prisma } from '../src/config/prisma';
import { hashPassword, isStrongPassword } from '../src/utils/password';
import { Role } from '@prisma/client';

function arg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const found = process.argv.slice(2).find((a) => a.startsWith(prefix));
  return found?.slice(prefix.length);
}

function promptHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const stdout = (rl as unknown as { _writeToOutput: (s: string) => void });
    const origWrite = stdout._writeToOutput.bind(stdout);
    stdout._writeToOutput = (s: string) => origWrite(s.includes(question) ? s : '');
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function main() {
  const email = (arg('email') ?? '').toLowerCase().trim();
  const name = arg('name');
  const roleArg = (arg('role') ?? 'OWNER').toUpperCase();
  let password = arg('password');

  if (!email || !name) {
    console.error('Usage: npm run admin:create -- --email=... --name=... [--role=OWNER|STAFF] [--password=...]');
    process.exit(1);
  }
  if (roleArg !== 'OWNER' && roleArg !== 'STAFF') {
    console.error('--role must be OWNER or STAFF');
    process.exit(1);
  }
  if (!password) password = await promptHidden('Password: ');
  if (!isStrongPassword(password)) {
    console.error('Password must be at least 8 characters with letters and numbers.');
    process.exit(1);
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const updated = await prisma.user.update({
      where: { email },
      data: {
        name,
        role: roleArg as Role,
        passwordHash: await hashPassword(password),
        emailVerified: true,
        isActive: true,
      },
    });
    console.log(`Updated existing account ${updated.email} -> role ${updated.role}`);
  } else {
    const user = await prisma.user.create({
      data: {
        email,
        name,
        role: roleArg as Role,
        passwordHash: await hashPassword(password),
        emailVerified: true,
      },
    });
    console.log(`Created ${user.role} account: ${user.email}`);
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
