// src/Services/AuthService.ts
import { apiUtils } from "@/Services/Common/Base";
import type { ApiResponse } from "@/Types/api";
import type { LoginRequest, LoginResponseData, User } from "@/Types/auth";

const AuthService = {
  login: async (payload: LoginRequest): Promise<ApiResponse<LoginResponseData>> => {
    const response = await apiUtils.post<ApiResponse<LoginResponseData>>("/auth/login", payload);
    return response.data;
  },

  getMe: async (): Promise<ApiResponse<User>> => {
    const response = await apiUtils.get<ApiResponse<User>>("/auth/me");
    return response.data;
  },
};

export default AuthService;
