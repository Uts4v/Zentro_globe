import { useMutation, type UseMutationOptions } from "@tanstack/react-query";
import { merchantApi } from "@/features/merchant-management/api/merchants";

import { regenerateStoreQr } from "../api/store-qr";

type ProfileInput = Parameters<typeof merchantApi.update>[0];
type Profile = Awaited<ReturnType<typeof merchantApi.update>>;
type RegeneratedQr = Awaited<ReturnType<typeof regenerateStoreQr>>;

export function useRegenerateStoreQr(
  options: Pick<UseMutationOptions<RegeneratedQr>, "onSuccess" | "onError">,
) {
  return useMutation({ mutationFn: regenerateStoreQr, ...options });
}

export function useUpdateBusinessProfile(
  options: Pick<UseMutationOptions<Profile, Error, ProfileInput>, "onSuccess" | "onError">,
) {
  return useMutation({ mutationFn: merchantApi.update, ...options });
}
