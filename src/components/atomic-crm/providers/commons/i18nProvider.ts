import { mergeTranslations } from "ra-core";
import polyglotI18nProvider from "ra-i18n-polyglot";
import englishMessages from "ra-language-english";
import frenchMessages from "ra-language-french";
import { englishCrmMessages } from "./englishCrmMessages";
import { frenchCrmMessages } from "./frenchCrmMessages";

const supabaseCompatibilityEnglishMessages = {
  "ra-supabase": {
    auth: {
      password_reset: "Check your emails for a Reset Password message.",
      missing_tokens: "Missing password reset tokens.",
    },
    reset_password: {
      forgot_password: "Forgot password?",
      forgot_password_details: "Enter your email to receive a reset password link.",
    },
    set_password: {
      new_password: "Choose your password",
    },
    validation: {
      password_mismatch: "Passwords do not match",
    },
    oauth: {
      no_request: "No authorization request found",
      approved: "Authorization approved",
      close_tab: "You can now close this tab.",
      authorize: "Authorize application",
      authorize_details: "This application wants to access your account",
      permissions: "Requested permissions",
    },
  },
};

const supabaseCompatibilityFrenchMessages = {
  "ra-supabase": {
    auth: {
      password_reset:
        "Consultez vos emails pour trouver le message de reinitialisation du mot de passe.",
      missing_tokens: "Jetons de reinitialisation manquants.",
    },
    reset_password: {
      forgot_password: "Mot de passe oublie ?",
      forgot_password_details:
        "Entrez votre email pour recevoir un lien de reinitialisation.",
    },
    set_password: {
      new_password: "Choisissez votre mot de passe",
    },
    validation: {
      password_mismatch: "Les mots de passe ne correspondent pas",
    },
    oauth: {
      no_request: "Aucune demande d'autorisation trouvee",
      approved: "Autorisation approuvee",
      close_tab: "Vous pouvez fermer cet onglet.",
      authorize: "Autoriser l'application",
      authorize_details: "Cette application souhaite acceder a votre compte",
      permissions: "Permissions demandees",
    },
  },
};

const englishCatalog = mergeTranslations(
  englishMessages,
  supabaseCompatibilityEnglishMessages,
  englishCrmMessages,
);

const frenchCatalog = mergeTranslations(
  englishCatalog,
  frenchMessages,
  supabaseCompatibilityFrenchMessages,
  frenchCrmMessages,
);

export const getInitialLocale = (): "en" | "fr" => {
  if (typeof navigator === "undefined") {
    return "en";
  }

  const browserLocale = navigator.languages?.[0] ?? navigator.language;
  if (browserLocale?.toLowerCase().startsWith("fr")) {
    return "fr";
  }

  return "en";
};

export const i18nProvider = polyglotI18nProvider(
  (locale) => {
    if (locale === "fr") {
      return frenchCatalog;
    }
    return englishCatalog;
  },
  getInitialLocale(),
  [
    { locale: "en", name: "English" },
    { locale: "fr", name: "Français" },
  ],
  { allowMissing: true },
);
