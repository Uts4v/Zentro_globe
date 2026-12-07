export function getPasswordResetError(password: string, confirmation: string): string | null {
  if (password !== confirmation) return "Passwords don't match.";
  if (password.length < 8) return "Password must be at least 8 characters.";
  return null;
}
