import { Navigate } from "react-router-dom";
import { BrandLogo } from "@/components/BrandLogo";
import { Feedback } from "@/components/ui/feedback";
import { getErrorMessage } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { FormField, SwitchField } from "@/components/ui/form-field";
import { useAuth } from "@/context/AuthContext";
import {
  forgotPasswordFields,
  type ForgotPasswordFormData,
  forgotPasswordSchema,
  signInFields,
  type SignInFormData,
  signInSchema,
  signUpFields,
  type SignUpFormData,
  signUpSchema,
  signUpSwitchFields,
} from "@/lib/auth-forms";
import { useLogin, useRegister, useForgotPassword } from "@/services/hooks";
import { setAccessToken, setRefreshToken } from "@/utils/token";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export default function AuthPage() {
  const [authMode, setAuthMode] = useState<"signin" | "signup" | "forgot">(
    "signin"
  );
  const navigate = useNavigate();
  const { login, logout, user, loading, error: restoreError, retry } = useAuth();
  const [submitError, setSubmitError] = useState("");
  const [recoverySent, setRecoverySent] = useState(false);

  // React Query hooks
  const loginMutation = useLogin();
  const registerMutation = useRegister();
  const forgotPasswordMutation = useForgotPassword();

  // Sign-in form
  const signInForm = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  // Sign-up form
  const signUpForm = useForm<SignUpFormData>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      agreed: false,
    },
  });

  // Forgot password form
  const forgotPasswordForm = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmitSignIn = async (data: SignInFormData) => {
    setSubmitError("");
    try {
      const res = await loginMutation.mutateAsync({
        email: data.email,
        password: data.password,
      });
      // Store both access and refresh tokens
      setAccessToken(res.accessToken);
      setRefreshToken(res.refreshToken);
      login(res.accessToken);
      navigate("/dashboard/home", { replace: true });
    } catch (error) { setSubmitError(getErrorMessage(error)); }
  };

  const onSubmitSignUp = async (data: SignUpFormData) => {
    setSubmitError("");
    try {
      const res = await registerMutation.mutateAsync({
        email: data.email,
        password: data.password,
        name: data.name,
      });
      // Store both access and refresh tokens
      setAccessToken(res.accessToken);
      setRefreshToken(res.refreshToken);
      login(res.accessToken);
      navigate("/dashboard/home", { replace: true });
    } catch (error) { setSubmitError(getErrorMessage(error)); }
  };

  const onSubmitForgotPassword = async (data: ForgotPasswordFormData) => {
    setSubmitError("");
    setRecoverySent(false);
    try {
      await forgotPasswordMutation.mutateAsync({ email: data.email });
      setRecoverySent(true);
    } catch (error) { setSubmitError(getErrorMessage(error)); }
  };

  const getCurrentForm = () => {
    switch (authMode) {
      case "signin":
        return {
          form: signInForm,
          onSubmit: onSubmitSignIn,
          fields: signInFields,
          switchFields: [],
          buttonText: signInForm.formState.isSubmitting
            ? "Signing in..."
            : "Sign in",
          title: "Good to see you.",
          subtitle: "Sign in to your account",
        };
      case "signup":
        return {
          form: signUpForm,
          onSubmit: onSubmitSignUp,
          fields: signUpFields,
          switchFields: signUpSwitchFields,
          buttonText: signUpForm.formState.isSubmitting
            ? "Signing up..."
            : "Create account",
          title: "Create an account",
          subtitle: "Create your account",
        };
      case "forgot":
        return {
          form: forgotPasswordForm,
          onSubmit: onSubmitForgotPassword,
          fields: forgotPasswordFields,
          switchFields: [],
          buttonText: forgotPasswordForm.formState.isSubmitting
            ? "Sending..."
            : "Request recovery",
          title: "Reset password",
          subtitle: "Enter your email to reset your password",
        };
    }
  };

  const currentForm = getCurrentForm();

  const renderFormFields = () => {
    if (authMode === "signin") {
      return (
        <>
          {signInFields.map((field) => (
            <FormField
              key={field.name}
              name={field.name}
              control={signInForm.control}
              label={field.label}
              placeholder={field.placeholder}
              type={field.type}
            />
          ))}
        </>
      );
    } else if (authMode === "signup") {
      return (
        <>
          {signUpFields.map((field) => (
            <FormField
              key={field.name}
              name={field.name}
              control={signUpForm.control}
              label={field.label}
              placeholder={field.placeholder}
              type={field.type}
            />
          ))}
          {signUpSwitchFields.map((field) => (
            <SwitchField
              key={field.name}
              name={field.name}
              control={signUpForm.control}
              label={field.label}
            />
          ))}
        </>
      );
    } else if (authMode === "forgot") {
      return (
        <>
          {forgotPasswordFields.map((field) => (
            <FormField
              key={field.name}
              name={field.name}
              control={forgotPasswordForm.control}
              label={field.label}
              placeholder={field.placeholder}
              type={field.type}
            />
          ))}
        </>
      );
    }
    return null;
  };

  const handleFormSubmit = () => {
    if (authMode === "signin") {
      return signInForm.handleSubmit(onSubmitSignIn);
    } else if (authMode === "signup") {
      return signUpForm.handleSubmit(onSubmitSignUp);
    } else if (authMode === "forgot") {
      return forgotPasswordForm.handleSubmit(onSubmitForgotPassword);
    }
    return () => {};
  };

  const getIsSubmitting = () => {
    if (authMode === "signin") {
      return loginMutation.isPending;
    } else if (authMode === "signup") {
      return registerMutation.isPending;
    } else if (authMode === "forgot") {
      return forgotPasswordMutation.isPending;
    }
    return false;
  };

  if (loading) return <Feedback title="Opening EV-LITE" busy branded />;
  if (restoreError) return <Feedback title="Couldn’t restore your session" onRetry={retry}>
    <span>The server could not verify your session. Retry, or sign in again.</span>{" "}
    <Button variant="outline" onClick={() => { void logout(); }}>Return to sign in</Button>
  </Feedback>;
  if (user) return <Navigate to={user.role === "admin" ? "/admin" : "/dashboard/home"} replace />;
  return <main className="auth-production">
    <section className="auth-production-form">
      <a href="/auth/sign-in" className="auth-brand" aria-label="EV-LITE"><BrandLogo decorative /></a>
      <div className="auth-fields"><h1>{currentForm.title}</h1><p>{authMode === "signin" ? "Sign in to your account." : authMode === "signup" ? "Set up your vehicle after signing up." : "Request account recovery."}</p>
        <form key={authMode} onSubmit={handleFormSubmit()} className="stack" aria-label={currentForm.title}>
          {renderFormFields()}
          {submitError && <p role="alert" className="action-error">{submitError}</p>}
          {recoverySent && authMode === "forgot" && <p role="status">Request received. Email delivery is currently unavailable. Contact support to recover access.</p>}
          <Button disabled={getIsSubmitting()} type="submit" className="w-full">{currentForm.buttonText}<ArrowRight aria-hidden="true" /></Button>
        </form>
        <div className="auth-links">
          {authMode === "signin" ? <><Button variant="ghost" onClick={() => { setSubmitError(""); setAuthMode("forgot"); }}>Forgot password?</Button><Button variant="secondary" onClick={() => { setSubmitError(""); setAuthMode("signup"); }}>Create account</Button></>
          : <Button variant="ghost" onClick={() => { setSubmitError(""); setAuthMode("signin"); }}>Back to sign in</Button>}
        </div>
      </div><small>© {new Date().getFullYear()} EV-LITE</small>
    </section>
    <aside className="auth-production-hero"><h2>Find a charge.<br />Keep moving.</h2><img src="/vehicles/tesla-model-3-2023-reference-cutout.png" alt="Representative electric vehicle" /></aside>
  </main>;
}
