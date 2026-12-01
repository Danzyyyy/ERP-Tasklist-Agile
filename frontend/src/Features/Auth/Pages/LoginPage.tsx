// src/Features/Auth/Pages/LoginPage.tsx
import React from "react";
import { useLoginForm } from "../Hooks/useLoginForm";
import { ApiErrorBanner } from "@/Components/Shared/ApiErrorBanner";
import { Button } from "@/Components/Elements/Button";
import { Checkbox } from "@/Components/Elements/Checkbox";
import { Input } from "@/Components/Elements/Input";
import { Label } from "@/Components/Elements/Label";
import { useDocumentTitle } from "@/Hooks/useDocumentTitle";
import { Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";

export const LoginPage: React.FC = () => {
  useDocumentTitle(
    "Masuk Sistem",
    "Halaman autentikasi akun F-1 Anaheim ERP PT. Anaheim Nimbus Universal.",
  );

  const {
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
  } = useLoginForm();

  return (
    <div className="w-full space-y-5">
      {/* Eyebrow, Heading & Subtitle */}
      <div>
        <span className="text-[10.5px] font-bold uppercase tracking-wider text-primary block">
          AKSES WORKSPACE · F-1 IDENTITY
        </span>
        <h2 className="text-2xl sm:text-[28px] font-extrabold text-foreground tracking-tight leading-tight mt-1">
          Masuk ke Anaheim ERP
        </h2>
        <p className="text-xs sm:text-[13px] text-muted-foreground mt-1.5 leading-relaxed">
          Masuk menggunakan kredensial akun perusahaan Anda yang terdaftar di F-1 Identity Service.
        </p>
      </div>

      {Boolean(loginError) && (
        <ApiErrorBanner error={loginError} title="Autentikasi Gagal" compact />
      )}

      {/* Sign In Form */}
      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <Label htmlFor="login-identifier" required>
            Username atau Email
          </Label>
          <Input
            id="login-identifier"
            type="text"
            autoComplete="username"
            placeholder="contoh: amaliyah.tl"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={isSubmitting}
          />
        </div>

        <div>
          <Label htmlFor="login-password" required>
            Password
          </Label>
          <Input
            id="login-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isSubmitting}
            rightElement={
              <Button
                type="button"
                variant="ghostMuted"
                size="iconXs"
                onClick={toggleShowPassword}
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </Button>
            }
          />
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer select-none pt-0.5">
          <Checkbox checked={rememberSession} onCheckedChange={setRememberSession} />
          <span className="text-xs text-muted-foreground">Ingat sesi perangkat ini</span>
        </label>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          loading={isSubmitting}
        >
          <Lock className="size-4" />
          <span>Masuk ke Workspace</span>
        </Button>
      </form>

      <div className="rounded-lg border border-border bg-muted/30 p-3 flex items-start gap-2.5 text-[11.5px] text-muted-foreground">
        <ShieldCheck className="size-4 text-primary shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Token akses JWT HS256 diverifikasi oleh backend E-4. Jika layanan F-1 sedang tidak aktif,
          sistem menolak autentikasi secara aman (<span className="font-mono">503</span>).
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
