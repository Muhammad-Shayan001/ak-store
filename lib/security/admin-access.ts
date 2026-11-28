export function isAllowedAdminEmail(email: string | null | undefined) {
  const allowedEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(allowedEmail && email?.trim().toLowerCase() === allowedEmail);
}

export function hasAdminAccess(
  email: string | null | undefined,
  profile: { role: string; is_blocked: boolean } | null | undefined
) {
  return Boolean(
    profile &&
      profile.role === "admin" &&
      !profile.is_blocked &&
      isAllowedAdminEmail(email)
  );
}
