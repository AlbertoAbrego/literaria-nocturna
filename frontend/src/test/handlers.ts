import type { HttpHandler } from "msw";
import { bookHandlers } from "./handlers/books";
import { authHandlers } from "./handlers/auth";

export const handlers: HttpHandler[] = [...authHandlers, ...bookHandlers];
