// src/Types/auth.ts

export type UserRole =
  | "TECHNICAL_LEAD"
  | "PROJECT_MANAGER"
  | "ASSIGNEE"
  | "DEVELOPER"
  | "TESTER"
  | "COO"
  | "CTO"
  | "ADMIN";

export interface User {
  id: string;
  name: string;
  email?: string | null;
  role: UserRole;
  roleCode?: string;
  avatar?: string;
}

export interface DemoToken {
  role: UserRole;
  name: string;
  email: string;
  token: string;
  description: string;
}
