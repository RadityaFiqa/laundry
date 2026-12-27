import { TRPCClientError } from "@trpc/client";
import type { AppRouter } from "@/server/trpc/root";

const isApiError = (error: unknown): error is TRPCClientError<AppRouter> =>
  error instanceof TRPCClientError;

export const isSignedOut = (error: unknown) =>
  isApiError(error) && error.data?.appCode === "UNAUTHENTICATED";

/** The server answered and refused, so trying again gives the same result. */
export const isRefusal = (error: unknown) =>
  isApiError(error) && !!error.data && error.data.httpStatus < 500;

/** Without data the app's own code never answered: a server fault, or no connection. */
export function errorMessage(error: unknown) {
  if (!error) return undefined;
  if (isApiError(error)) {
    if (error.data) return error.message;
    if (error.meta?.response) return "Server sedang bermasalah. Coba lagi, atau beri tahu Pemilik.";
    return "Koneksi terputus. Coba lagi sebentar lagi.";
  }
  return "Terjadi gangguan. Coba lagi.";
}
