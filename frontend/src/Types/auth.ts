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

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginAccountSummary {
  accountId: string;
  name?: string;
  username?: string;
  email?: string;
  roleCode?: string;
}

export interface LoginResponseData {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  account?: LoginAccountSummary;
  accountId?: string;
  roleCode?: string;
}
