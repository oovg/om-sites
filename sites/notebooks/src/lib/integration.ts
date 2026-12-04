/**
 * HTML notebooks' own files (stylesheets, scripts, images…): served beside their page in dev, and
 * copied into dist/notebooks/<notebook>/ after a build. The page itself is the site's route.
 */
import { fileURLToPath } from 'node:url'
import type { AstroIntegration } from 'astro'
import { copyNotebookFiles, loadOuterMind, notebookFilesMiddleware } from '@om/content'

export function notebookFilesIntegration(): AstroIntegration {
  return {
    name: 'om-notebook-files',
    hooks: {
      'astro:server:setup': ({ server }) => {
        server.middlewares.use(notebookFilesMiddleware(loadOuterMind))
      },
      'astro:build:done': ({ dir, logger }) => {
        const n = copyNotebookFiles(loadOuterMind(), fileURLToPath(dir))
        logger.info(`copied ${n} HTML notebook file(s)`)
      },
    },
  }
}
