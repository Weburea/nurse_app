"use client";

import { createAuthClient } from "better-auth/react";

// Same address as the page, so it works on localhost, on the Wi-Fi address and live.
export const authClient = createAuthClient();
