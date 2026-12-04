import { z } from "zod";

/** Client-side rules mirror the backend's, so most mistakes are caught before a request. */
export const email = z.string().trim().min(1, "Enter your email").email("Enter a valid email address").max(254);