import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import LandingView from '../views/LandingView.vue'

const markdownFiles = import.meta.glob<string>('../../content/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

function readPageOption(source: string, name: string) {
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1]
  const value = frontmatter?.match(new RegExp(`^${name}:\\s*(.*?)\\s*$`, 'm'))?.[1]
  return value?.replace(/^['"]|['"]$/g, '')
}

const markdownRoutes: RouteRecordRaw[] = Object.entries(markdownFiles).flatMap(([file, source]) => {
  if (readPageOption(source, 'draft')?.toLowerCase() === 'true') return []

  const slug = file
    .replace('../../content/', '')
    .replace(/\.md$/, '')
    .split('/')
    .map(encodeURIComponent)
    .join('/')

  return [
    {
      path: `/${slug}`,
      name: `content-${slug.replaceAll('/', '-')}`,
      component: () => import('../views/MarkdownPageView.vue'),
      props: {
        slug,
        title: readPageOption(source, 'title'),
        useAnchors: readPageOption(source, 'useAnchors')?.toLowerCase() === 'true',
      },
    },
  ]
})

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: LandingView,
    },
    {
      path: '/live',
      name: 'live',
      component: () => import('../views/LiveView.vue'),
    },
    {
      path: '/taajuudet',
      name: 'taajuudet',
      component: () => import('../views/FrequencyView.vue'),
    },
    {
      path: '/about',
      name: 'about',
      component: () => import('../views/AboutView.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('../views/NotFoundView.vue'),
    },
    ...markdownRoutes,
  ],
})

export default router
