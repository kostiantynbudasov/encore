/** One place for the ports and credentials of the e2e stack. */
export const E2E = {
  apiPort: 3100,
  webPort: 4173,
  adminPort: 4174,
  databaseUrl:
    process.env.E2E_DATABASE_URL ?? 'postgresql://encore:encore@localhost:5432/encore_e2e',
  moderator: 'moderator',
  accessCode: 'e2e-access-code',
};

export const webUrl = `http://localhost:${E2E.webPort}`;
export const adminUrl = `http://localhost:${E2E.adminPort}`;
