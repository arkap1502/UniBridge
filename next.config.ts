import path from "node:path";

// A lockfile in the home folder makes Next.js infer C:\Users\<name> as the
// workspace root, so dev ends up watching/tracing the entire user profile
// (and this project lives inside OneDrive). Pin every root to the project.
const projectRoot = path.resolve(process.cwd());

const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Keep native/binary modules out of the bundler.
  serverExternalPackages: ["@node-rs/argon2", "@prisma/client"],
  outputFileTracingRoot: projectRoot,
  turbopack: { root: projectRoot },
};

export default nextConfig;
