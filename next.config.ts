const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Keep native/binary modules out of the bundler.
  serverExternalPackages: ["@node-rs/argon2", "@prisma/client"],
};

export default nextConfig;
