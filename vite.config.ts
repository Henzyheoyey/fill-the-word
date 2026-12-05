import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * `vite build --mode artifact`: claude.ai 링크(아티팩트)로 올리는 빌드
 * - 상대 경로(base './')로 어디에 올려도 파일을 찾도록
 * - 장(章)마다 하나씩이던 본문 파일을 책·언어별로 묶어 파일 수를 줄임 (550여 개 → 10개)
 */
export default defineConfig(({ command, mode }) => {
  const artifact = mode === 'artifact'
  return {
    plugins: [react(), tailwindcss()],
    server: { host: true, port: 5173 },
    // 빌드는 상대 경로: GitHub Pages(/fill-the-word/)·claude.ai 링크 어디에 올려도 파일을 찾음
    base: command === 'build' ? './' : '/',
    build: artifact
      ? {
          outDir: 'dist-artifact',
          rollupOptions: {
            output: {
              manualChunks(id: string) {
                const m = id.match(/content\/bible\/([^/]+)\/\d+\/([^/.]+)\.json/)
                return m ? `bible-${m[1]}-${m[2]}` : undefined
              },
            },
          },
        }
      : {},
  }
})
