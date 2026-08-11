import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Evita que el servidor de desarrollo genere AGENTS.md / CLAUDE.md en la raíz.
  agentRules: false,
};

export default nextConfig;
