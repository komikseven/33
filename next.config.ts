import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.komiku.org" },
      { protocol: "https", hostname: "**.komik7.my.id" },
      { protocol: "https", hostname: "komik7.my.id" },
      { protocol: "https", hostname: "flagcdn.com" },
      { protocol: "https", hostname: "i0.wp.com" },
      { protocol: "https", hostname: "i1.wp.com" },
      { protocol: "https", hostname: "i2.wp.com" },
      { protocol: "https", hostname: "i3.wp.com" },
    ],
  },
}

export default nextConfig
