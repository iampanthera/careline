// Action names this UI understands. Grants come from GET /auth/session.
export const patientActions = ['patients.create', 'patients.edit', 'patients.delete'] as const;
export type Permission = (typeof patientActions)[number];
