import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sharedDir = path.resolve(__dirname, "../shared");
const nodeModulesDir = path.resolve(__dirname, "node_modules");

function validateDeploymentUrl(name: string, value: string | undefined): void {
  if (!value?.trim()) {
    throw new Error(`${name} must be set before building for deployment.`);
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid absolute URL.`);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`${name} must use HTTP or HTTPS.`);
  }

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const isLoopback =
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "::1" ||
    /^127(?:\.\d{1,3}){3}$/.test(hostname);

  if (isLoopback) {
    throw new Error(`${name} cannot point to localhost in a deployment build.`);
  }
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");

  if (command === "build" && mode === "demo") {
    if (env.VITE_MOCK_API !== "true") {
      throw new Error(
        'Demo builds require VITE_MOCK_API="true" so simulated behavior is explicit.',
      );
    }
  } else if (command === "build") {
    if (env.VITE_MOCK_API !== "false") {
      throw new Error(
        'Refusing to build with simulated data. Set VITE_MOCK_API="false" and configure the deployment API URLs.',
      );
    }
    validateDeploymentUrl("VITE_API_URL", env.VITE_API_URL);
    validateDeploymentUrl("VITE_SOCKET_URL", env.VITE_SOCKET_URL);
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@shared": sharedDir,
        react: path.join(nodeModulesDir, "react"),
        "react-dom": path.join(nodeModulesDir, "react-dom"),
        "react-router-dom": path.join(nodeModulesDir, "react-router-dom"),
        "lucide-react": path.join(nodeModulesDir, "lucide-react"),
        motion: path.join(nodeModulesDir, "motion"),
        i18next: path.join(nodeModulesDir, "i18next"),
        "react-i18next": path.join(nodeModulesDir, "react-i18next"),
        "socket.io-client": path.join(nodeModulesDir, "socket.io-client"),
      },
    },
    server: {
      port: 5173,
      fs: {
        allow: [path.resolve(__dirname, "..")],
      },
    },
  };
});
