// src/Features/Auth/Hooks/useLoginForm.ts
import { useState, type FormEvent } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/Hooks/useAuth";
import { ROUTE_PATHS } from "@/Constants/RouteConstant";

export function useLoginForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberSession, setRememberSession] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<unknown>(null);

  const toggleShowPassword = () => {
    setShowPassword((prev) => !prev);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setLoginError(new Error("Username atau email F-1 wajib diisi."));
      return;
    }
    if (!password) {
      setLoginError(new Error("Password wajib diisi."));
      return;
    }

    setIsSubmitting(true);
    try {
      await login(trimmedUsername, password, rememberSession);
      const destination =
        (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
        ROUTE_PATHS.DASHBOARD;
      navigate(destination, { replace: true });
    } catch (err) {
      setLoginError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    username,
    setUsername,
    password,
    setPassword,
    showPassword,
    toggleShowPassword,
    rememberSession,
    setRememberSession,
    isSubmitting,
    loginError,
    handleLogin,
  };
}

export default useLoginForm;
