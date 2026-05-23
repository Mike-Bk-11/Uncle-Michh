/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Allow large body sizes for streaming routes (still capped on Vercel).
    serverActions: { bodySizeLimit: "10mb" },
  },
  // sharp + @react-pdf must not be bundled for the client.
  serverExternalPackages: ["sharp", "@react-pdf/renderer", "archiver"],
};

export default nextConfig;
